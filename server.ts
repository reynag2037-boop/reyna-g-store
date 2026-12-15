import express, { Request as ExpressRequest, Response as ExpressResponse, NextFunction } from 'express';
import crypto from 'crypto';
import dns from 'dns';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Session signing key: read from env or fall back to an in-memory CSPRNG secret
const SESSION_SIGNING_KEY = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

interface StoredAdminCredential {
  username: string;
  salt: string;
  hash: string;
}

// In-memory first-run claimed credential (only active when process.env.ADMIN_PASSWORD is unset)
let claimedAdminCredential: StoredAdminCredential | null = null;

// Revoked token IDs (jti) for explicit logout
const revokedTokenIds = new Set<string>();

// Simple in-memory login rate limiter
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(clientKey);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function resetRateLimit(clientKey: string): void {
  loginAttempts.delete(clientKey);
}

function getEnvAdminConfig(): { configured: boolean; username: string; password: string } {
  const envPass = process.env.ADMIN_PASSWORD?.trim() || '';
  const envUser = process.env.ADMIN_USERNAME?.trim() || 'admin';
  return {
    configured: envPass.length > 0,
    username: envUser,
    password: envPass,
  };
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPasswordScrypt(password: string, salt?: string): { salt: string; hash: string } {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { salt: useSalt, hash: derived };
}

function verifyScryptPassword(password: string, stored: StoredAdminCredential): boolean {
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface AdminTokenPayload {
  sub: string;
  role: 'admin';
  jti: string;
  exp: number;
}

function signAdminToken(username: string): string {
  const payload: AdminTokenPayload = {
    sub: username,
    role: 'admin',
    jti: crypto.randomBytes(16).toString('hex'),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifyAdminToken(token: string): AdminTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encodedPayload)
    .digest('base64url');

  const bufProvided = Buffer.from(providedSig, 'utf8');
  const bufExpected = Buffer.from(expectedSig, 'utf8');
  if (bufProvided.length !== bufExpected.length || !crypto.timingSafeEqual(bufProvided, bufExpected)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (!payload || payload.role !== 'admin' || !payload.sub || !payload.jti || !payload.exp) {
      return null;
    }
    if (Date.now() > payload.exp) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function extractBearerToken(req: ExpressRequest): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

function requireAdminAuth(req: ExpressRequest, res: ExpressResponse, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Acceso no autorizado. Inicia sesión en /admin.' });
    return;
  }
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesión expirada o inválida. Vuelve a iniciar sesión.' });
    return;
  }
  (req as ExpressRequest & { adminUser?: AdminTokenPayload }).adminUser = payload;
  next();
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.replace(/^::ffff:/i, '');
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }
  if (net.isIPv6(normalized)) {
    const lower = normalized.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // Unique local
    if (lower.startsWith('fe80')) return true; // Link-local
    return false;
  }
  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('UNSAFE_PROTOCOL');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('BLOCKED_HOST');
  }

  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('BLOCKED_IP');
    }
    return parsed;
  }

  const records = await dns.promises.lookup(host, { all: true });
  if (!records.length || records.some((r) => isPrivateOrBlockedIp(r.address))) {
    throw new Error('BLOCKED_IP');
  }
  return parsed;
}

interface ExtractedSupplierProduct {
  name: string;
  description: string;
  supplierPrice: number;
  currency: string;
  images: string[];
  sizes: string[];
  colors: Array<{ name: string; hex: string }>;
  inStock: boolean;
  platform: 'Shopify' | 'Mercado Libre' | 'Amazon' | 'Proveedor';
  sourceStatus: 'live' | 'partial' | 'fallback';
  sourceUrl: string;
  note?: string;
}

function detectPlatform(urlStr: string): ExtractedSupplierProduct['platform'] {
  const lower = urlStr.toLowerCase();
  if (lower.includes('mercadolibre') || lower.includes('mercadolivre')) return 'Mercado Libre';
  if (lower.includes('amazon.')) return 'Amazon';
  if (lower.includes('myshopify') || lower.includes('/products/')) return 'Shopify';
  return 'Proveedor';
}

function isSheinUrl(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    return u.hostname.toLowerCase().includes('shein.');
  } catch {
    return urlStr.toLowerCase().includes('shein.');
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaTag(html: string, key: string): string | null {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`, 'i'),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeHtmlEntities(m[1]);
  }
  return null;
}

function extractJsonLdProducts(html: string): any[] {
  const results: any[] = [];
  const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const items = Array.isArray(parsed) ? parsed : parsed['@graph'] ? parsed['@graph'] : [parsed];
      for (const item of items) {
        if (item && (item['@type'] === 'Product' || (Array.isArray(item['@type']) && item['@type'].includes('Product')))) {
          results.push(item);
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return results;
}

function extractPriceFromText(text: string): number | null {
  const matches = text.match(/(?:\$|MXN|USD)\s*([0-9]{2,5}(?:[.,][0-9]{1,2})?(?:,[0-9]{3})*)/gi);
  if (!matches) return null;
  for (const raw of matches) {
    const cleaned = raw.replace(/[^0-9.,]/g, '').replace(/,(?=\d{3})/g, '');
    const num = parseFloat(cleaned.replace(',', '.'));
    if (!Number.isNaN(num) && num >= 20 && num <= 50000) {
      return Math.round(num);
    }
  }
  return null;
}

function extractSizesFromHtml(html: string): string[] {
  const standard = ['XS', 'S', 'M', 'L', 'XL'];
  const found = standard.filter((size) => {
    const re = new RegExp(`(?:>|"|'|\\s)${size}(?:<|"|'|\\s)`, 'g');
    return re.test(html);
  });
  return found.length >= 2 ? found : ['XS', 'S', 'M', 'L', 'XL'];
}

function slugToTitle(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    const segments = u.pathname.split('/').filter(Boolean);
    const slug = segments[segments.length - 1] || segments[0] || 'producto-proveedor';
    const clean = slug
      .replace(/\.(html|php|aspx)$/i, '')
      .replace(/^MLM-?\d+-?/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b[A-Z0-9]{8,}\b/g, '')
      .trim();
    if (!clean) return 'Prenda Exclusiva de Proveedor';
    return clean.replace(/\b\w/g, (c) => c.toUpperCase());
  } catch {
    return 'Prenda Exclusiva de Proveedor';
  }
}

async function fetchWithTimeout(url: string, timeoutMs = 6500): Promise<Response> {
  let currentUrl = url;
  for (let hop = 0; hop < 3; hop += 1) {
    await assertSafeExternalUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(currentUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
          'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
        },
        redirect: 'manual',
      });
      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get('location');
        if (!location) return resp;
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }
      return resp;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('TOO_MANY_REDIRECTS');
}

async function scrapeSupplierUrl(rawUrl: string): Promise<ExtractedSupplierProduct> {
  const parsedUrl = new URL(rawUrl);
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('UNSAFE_PROTOCOL');
  }

  // Validate host upfront before any network attempt; reject blocked private/loopback targets
  try {
    await assertSafeExternalUrl(rawUrl);
  } catch (err: any) {
    if (err?.message === 'BLOCKED_HOST' || err?.message === 'BLOCKED_IP' || err?.message === 'UNSAFE_PROTOCOL') {
      throw err;
    }
    // DNS lookup failure for offline/sample domain falls through to slug fallback below
  }

  const platform = detectPlatform(rawUrl);

  // 1. Try Shopify JSON API directly if URL looks like a Shopify product path
  if (parsedUrl.pathname.includes('/products/')) {
    try {
      const handle = parsedUrl.pathname.split('/products/')[1]?.split('/')[0]?.split('?')[0];
      if (handle) {
        const jsonUrl = `${parsedUrl.origin}/products/${handle}.json`;
        const jsonResp = await fetchWithTimeout(jsonUrl, 5500);
        if (jsonResp.ok) {
          const data: any = await jsonResp.json();
          if (data?.product) {
            const p = data.product;
            const variants = Array.isArray(p.variants) ? p.variants : [];
            const firstPrice = parseFloat(variants[0]?.price || '450');
            const anyInStock = variants.length === 0 ? true : variants.some((v: any) => v.available !== false);
            const sizeOption = p.options?.find((o: any) => /size|talla/i.test(o.name));
            const sizes = sizeOption?.values?.length ? sizeOption.values.slice(0, 6) : ['XS', 'S', 'M', 'L', 'XL'];
            const images = Array.isArray(p.images) ? p.images.map((img: any) => img.src).filter(Boolean).slice(0, 5) : [];

            return {
              name: p.title || slugToTitle(rawUrl),
              description: decodeHtmlEntities(p.body_html || '') || 'Prenda importada directamente desde el catálogo del proveedor.',
              supplierPrice: Number.isNaN(firstPrice) ? 450 : Math.round(firstPrice),
              currency: 'MXN',
              images,
              sizes,
              colors: [
                { name: 'Negro', hex: '#18181B' },
                { name: 'Marfil', hex: '#F4F1EA' },
              ],
              inStock: anyInStock,
              platform: 'Shopify',
              sourceStatus: 'live',
              sourceUrl: rawUrl,
              note: 'Datos extraídos en vivo desde el feed JSON de Shopify.',
            };
          }
        }
      }
    } catch (err: any) {
      if (err?.message === 'BLOCKED_HOST' || err?.message === 'BLOCKED_IP') throw err;
      // Fall through to HTML scraping
    }
  }

  // 2. Try HTML extraction (JSON-LD + OpenGraph + DOM heuristics)
  try {
    const resp = await fetchWithTimeout(rawUrl, 6500);
    if (resp.ok) {
      const html = await resp.text();
      const jsonLds = extractJsonLdProducts(html);
      const ldProduct = jsonLds[0];

      const ogTitle = extractMetaTag(html, 'og:title') || extractMetaTag(html, 'twitter:title');
      const titleTagMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const rawTitle = ldProduct?.name || ogTitle || (titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1]) : '');
      const cleanName = rawTitle.replace(/\s*[|\-–]\s*(Amazon|Mercado Libre|MercadoLibre).*$/i, '').trim();

      const ogDesc = extractMetaTag(html, 'og:description') || extractMetaTag(html, 'description');
      const cleanDesc = decodeHtmlEntities(ldProduct?.description || ogDesc || '').slice(0, 360);

      const ldImages = ldProduct?.image
        ? Array.isArray(ldProduct.image)
          ? ldProduct.image.map((x: any) => (typeof x === 'string' ? x : x?.url)).filter(Boolean)
          : [typeof ldProduct.image === 'string' ? ldProduct.image : ldProduct.image?.url].filter(Boolean)
        : [];
      const ogImage = extractMetaTag(html, 'og:image') || extractMetaTag(html, 'twitter:image');
      const images = Array.from(new Set([...ldImages, ...(ogImage ? [ogImage] : [])])).slice(0, 5);

      const offer = Array.isArray(ldProduct?.offers) ? ldProduct.offers[0] : ldProduct?.offers;
      const metaPrice = extractMetaTag(html, 'product:price:amount') || extractMetaTag(html, 'og:price:amount');
      const parsedPrice =
        (offer?.price ? Math.round(parseFloat(String(offer.price).replace(/[^0-9.]/g, ''))) : null) ||
        (metaPrice ? Math.round(parseFloat(metaPrice.replace(/[^0-9.]/g, ''))) : null) ||
        extractPriceFromText(html);

      const outOfStock =
        String(offer?.availability || '').toLowerCase().includes('outofstock') ||
        /sin stock|agotado|currently unavailable|out of stock/i.test(html);

      const hasUsefulData = Boolean(cleanName || parsedPrice || images.length > 0);
      if (hasUsefulData) {
        return {
          name: cleanName || slugToTitle(rawUrl),
          description:
            cleanDesc ||
            `Artículo importado de ${platform}. Confección verificada y lista para publicar en el catálogo REYNA G.`,
          supplierPrice: parsedPrice && !Number.isNaN(parsedPrice) ? parsedPrice : 480,
          currency: offer?.priceCurrency || 'MXN',
          images,
          sizes: extractSizesFromHtml(html),
          colors: [
            { name: 'Negro', hex: '#18181B' },
            { name: 'Crema', hex: '#F5F2EB' },
            { name: 'Vino', hex: '#7F1D1D' },
          ],
          inStock: !outOfStock,
          platform,
          sourceStatus: parsedPrice && cleanName ? 'live' : 'partial',
          sourceUrl: rawUrl,
          note:
            parsedPrice && cleanName
              ? `Información extraída en vivo desde ${platform}.`
              : `Extracción parcial desde ${platform}; revisa precio y tallas antes de publicar.`,
        };
      }
    }
  } catch (err: any) {
    if (err?.message === 'BLOCKED_HOST' || err?.message === 'BLOCKED_IP') throw err;
    // Site blocked automated request or timed out
  }

  // 3. Smart URL-slug fallback if site blocks server requests (common with Amazon/ML anti-bot)
  const inferredName = slugToTitle(rawUrl);
  const baseSeed = inferredName.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const inferredPrice = 320 + (baseSeed % 45) * 15;

  return {
    name: inferredName,
    description: `Prenda seleccionada de tu proveedor (${platform}). Verifica los detalles, ajusta tu porcentaje de ganancia y publica directo en REYNA G.`,
    supplierPrice: inferredPrice,
    currency: 'MXN',
    images: [],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: [
      { name: 'Negro', hex: '#18181B' },
      { name: 'Beige', hex: '#D6C7B2' },
    ],
    inStock: true,
    platform,
    sourceStatus: 'fallback',
    sourceUrl: rawUrl,
    note: `El sitio de ${platform} restringió lectura directa; generamos la ficha base desde el enlace para que edites o confirmes los datos.`,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // --- Admin Auth Endpoints ---
  app.get('/api/admin/auth-status', (req, res) => {
    const envCfg = getEnvAdminConfig();
    const needsSetup = !envCfg.configured && claimedAdminCredential === null;
    const token = extractBearerToken(req);
    const session = token ? verifyAdminToken(token) : null;

    res.json({
      needsSetup,
      authenticated: Boolean(session),
      username: session?.sub || null,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    const envCfg = getEnvAdminConfig();
    if (envCfg.configured || claimedAdminCredential !== null) {
      res.status(409).json({
        error: 'El acceso de administrador ya está configurado. Inicia sesión con tus credenciales.',
      });
      return;
    }

    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Ingresa usuario y contraseña válidos.' });
      return;
    }

    const cleanUser = username.trim();
    if (cleanUser.length < 3 || cleanUser.length > 40) {
      res.status(400).json({ error: 'El usuario debe tener entre 3 y 40 caracteres.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
      return;
    }

    const { salt, hash } = hashPasswordScrypt(password);
    claimedAdminCredential = { username: cleanUser, salt, hash };
    const token = signAdminToken(cleanUser);

    res.status(201).json({
      token,
      username: cleanUser,
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Demasiados intentos fallidos. Espera unos minutos antes de volver a intentar.',
      });
      return;
    }

    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Usuario y contraseña requeridos.' });
      return;
    }

    const cleanUser = username.trim();
    const envCfg = getEnvAdminConfig();

    if (!envCfg.configured && claimedAdminCredential === null) {
      res.status(409).json({
        error: 'Aún no se ha configurado la cuenta de administrador.',
      });
      return;
    }

    let valid = false;
    let verifiedUsername = cleanUser;

    if (envCfg.configured) {
      // Configured environment credentials always override any fallback claim
      valid =
        safeEqualStrings(cleanUser, envCfg.username) &&
        safeEqualStrings(password, envCfg.password);
      verifiedUsername = envCfg.username;
    } else if (claimedAdminCredential) {
      valid =
        safeEqualStrings(cleanUser, claimedAdminCredential.username) &&
        verifyScryptPassword(password, claimedAdminCredential);
      verifiedUsername = claimedAdminCredential.username;
    }

    if (!valid) {
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    resetRateLimit(clientIp);
    const token = signAdminToken(verifiedUsername);
    res.json({ token, username: verifiedUsername });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const payload = verifyAdminToken(token);
      if (payload) {
        revokedTokenIds.add(payload.jti);
      }
    }
    res.json({ ok: true });
  });

  // --- Protected Supplier Importer & Sync Endpoints ---
  app.post('/api/import-supplier', requireAdminAuth, async (req, res) => {
    const { url } = req.body || {};
    if (!url || typeof url !== 'string') {
      res.status(400).json({ error: 'Ingresa una URL válida de tu proveedor.' });
      return;
    }

    let normalizedUrl = url.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    try {
      new URL(normalizedUrl);
    } catch {
      res.status(400).json({ error: 'El formato del enlace no es válido.' });
      return;
    }

    if (isSheinUrl(normalizedUrl)) {
      res.status(400).json({
        error: 'Este importador es exclusivo para TUS proveedores (Shopify, Mercado Libre, Amazon o tu sitio proveedor). No se admiten enlaces de SHEIN.',
      });
      return;
    }

    try {
      const extracted = await scrapeSupplierUrl(normalizedUrl);
      res.json(extracted);
    } catch (err: any) {
      if (err?.message === 'BLOCKED_HOST' || err?.message === 'BLOCKED_IP' || err?.message === 'UNSAFE_PROTOCOL') {
        res.status(400).json({ error: 'La URL ingresada no está permitida por seguridad.' });
        return;
      }
      res.status(502).json({ error: 'No se pudo consultar el enlace del proveedor.' });
    }
  });

  app.post('/api/sync-supplier-links', requireAdminAuth, async (req, res) => {
    const { items } = req.body || {};
    if (!Array.isArray(items)) {
      res.status(400).json({ error: 'Lista de productos inválida.' });
      return;
    }

    const updates = await Promise.all(
      items.slice(0, 20).map(async (item: { id: string; supplierUrl: string; supplierBasePrice: number; inStock: boolean }) => {
        try {
          if (!item.supplierUrl || isSheinUrl(item.supplierUrl)) {
            return { id: item.id, checked: false, changed: false };
          }
          const latest = await scrapeSupplierUrl(item.supplierUrl);
          if (latest.sourceStatus === 'live') {
            const priceChanged = latest.supplierPrice !== item.supplierBasePrice;
            const stockChanged = latest.inStock !== item.inStock;
            return {
              id: item.id,
              checked: true,
              changed: priceChanged || stockChanged,
              newSupplierPrice: latest.supplierPrice,
              newInStock: latest.inStock,
              sourceStatus: latest.sourceStatus,
            };
          }
          return {
            id: item.id,
            checked: true,
            changed: false,
            newSupplierPrice: item.supplierBasePrice,
            newInStock: item.inStock,
            sourceStatus: latest.sourceStatus,
          };
        } catch {
          return { id: item.id, checked: false, changed: false };
        }
      })
    );

    res.json({ checkedAt: new Date().toISOString(), updates });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('REYNA G server running on http://0.0.0.0:3000');
  });
}

startServer();
