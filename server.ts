import crypto from 'crypto';
import dns from 'dns';
import express, { NextFunction, Request as ExpressRequest, Response as ExpressResponse } from 'express';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Session signing key (uses env var if provided, otherwise ephemeral in-memory random bytes)
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface ClaimedAdminRecord {
  username: string;
  salt: string;
  hash: string;
}

// In-memory claimed fallback credential (only used when ADMIN_PASSWORD env var is not configured)
let claimedAdmin: ClaimedAdminRecord | null = null;

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEnvAdminCreds(): { username: string; password: string } | null {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (!envPass) return null;
  const envUser = process.env.ADMIN_USERNAME?.trim() || 'admin';
  return { username: envUser, password: envPass };
}

function signSessionToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      role: 'admin',
      exp: Date.now() + TOKEN_TTL_MS,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');

  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  return `${payload}.${signature}`;
}

function verifySessionToken(token: string): { sub: string; role: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  if (!safeEqualStrings(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || parsed.role !== 'admin' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return { sub: String(parsed.sub || 'admin'), role: 'admin' };
  } catch {
    return null;
  }
}

function requireAdminAuth(req: ExpressRequest, res: ExpressResponse, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Acceso denegado. Inicia sesión como administrador.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Sesión expirada o inválida. Vuelve a iniciar sesión.' });
    return;
  }
  next();
}

// SSRF protection helpers
function isPrivateOrBlockedIp(ip: string): boolean {
  const cleanIp = ip.replace(/^::ffff:/i, '').toLowerCase();
  if (cleanIp === '::1' || cleanIp === '::' || cleanIp.startsWith('fe80:') || cleanIp.startsWith('fc') || cleanIp.startsWith('fd')) {
    return true;
  }
  if (net.isIPv4(cleanIp)) {
    const octets = cleanIp.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  }
  return false;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Solo se permiten URLs con protocolo http o https.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('El host ingresado no está permitido.');
  }

  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('Direcciones privadas o locales no están permitidas.');
    }
    return parsed;
  }

  try {
    const records = await dns.promises.lookup(host, { all: true });
    for (const rec of records) {
      if (isPrivateOrBlockedIp(rec.address)) {
        throw new Error('El dominio apunta a una dirección privada no permitida.');
      }
    }
  } catch (err: any) {
    if (err?.message?.includes('no permitida')) throw err;
    // If DNS cannot resolve in offline/demo cases, allow graceful slug fallback later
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

function sanitizeImageUrl(candidate: string): string | null {
  try {
    const u = new URL(candidate);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
    return null;
  } catch {
    return null;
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

async function fetchSafeExternal(url: string, timeoutMs = 6000): Promise<globalThis.Response> {
  let currentUrl = url;
  for (let hop = 0; hop < 4; hop++) {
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
        const loc = resp.headers.get('location');
        if (!loc) return resp;
        currentUrl = new URL(loc, currentUrl).toString();
        continue;
      }
      return resp;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Demasiadas redirecciones al consultar el enlace.');
}

async function scrapeSupplierUrl(rawUrl: string): Promise<ExtractedSupplierProduct> {
  const parsedUrl = await assertSafeExternalUrl(rawUrl);
  const platform = detectPlatform(rawUrl);

  // 1. Try Shopify JSON API directly if URL looks like a Shopify product path
  if (parsedUrl.pathname.includes('/products/')) {
    try {
      const handle = parsedUrl.pathname.split('/products/')[1]?.split('/')[0]?.split('?')[0];
      if (handle) {
        const jsonUrl = `${parsedUrl.origin}/products/${handle}.json`;
        const jsonResp = await fetchSafeExternal(jsonUrl, 5500);
        if (jsonResp.ok) {
          const data: any = await jsonResp.json();
          if (data?.product) {
            const p = data.product;
            const variants = Array.isArray(p.variants) ? p.variants : [];
            const firstPrice = parseFloat(variants[0]?.price || '450');
            const anyInStock = variants.length === 0 ? true : variants.some((v: any) => v.available !== false);
            const sizeOption = p.options?.find((o: any) => /size|talla/i.test(o.name));
            const sizes = sizeOption?.values?.length ? sizeOption.values.slice(0, 6) : ['XS', 'S', 'M', 'L', 'XL'];
            const images = Array.isArray(p.images)
              ? p.images
                  .map((img: any) => sanitizeImageUrl(String(img?.src || '')))
                  .filter((x: string | null): x is string => Boolean(x))
                  .slice(0, 5)
              : [];

            return {
              name: decodeHtmlEntities(String(p.title || '')) || slugToTitle(rawUrl),
              description:
                decodeHtmlEntities(String(p.body_html || '')) ||
                'Prenda importada directamente desde el catálogo del proveedor.',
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
    } catch {
      // Fall through to HTML scraping
    }
  }

  // 2. Try HTML extraction (JSON-LD + OpenGraph + DOM heuristics)
  try {
    const resp = await fetchSafeExternal(rawUrl, 6000);
    if (resp.ok) {
      const html = await resp.text();
      const jsonLds = extractJsonLdProducts(html);
      const ldProduct = jsonLds[0];

      const ogTitle = extractMetaTag(html, 'og:title') || extractMetaTag(html, 'twitter:title');
      const titleTagMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const rawTitle = ldProduct?.name || ogTitle || (titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1]) : '');
      const cleanName = String(rawTitle).replace(/\s*[|\-–]\s*(Amazon|Mercado Libre|MercadoLibre).*$/i, '').trim();

      const ogDesc = extractMetaTag(html, 'og:description') || extractMetaTag(html, 'description');
      const cleanDesc = decodeHtmlEntities(String(ldProduct?.description || ogDesc || '')).slice(0, 360);

      const ldImages = ldProduct?.image
        ? Array.isArray(ldProduct.image)
          ? ldProduct.image.map((x: any) => (typeof x === 'string' ? x : x?.url)).filter(Boolean)
          : [typeof ldProduct.image === 'string' ? ldProduct.image : ldProduct.image?.url].filter(Boolean)
        : [];
      const ogImage = extractMetaTag(html, 'og:image') || extractMetaTag(html, 'twitter:image');
      const images = Array.from(new Set([...ldImages, ...(ogImage ? [ogImage] : [])]))
        .map((x) => sanitizeImageUrl(String(x)))
        .filter((x): x is string => Boolean(x))
        .slice(0, 5);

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
  } catch {
    // Site blocked automated request or timed out
  }

  // 3. Smart URL-slug fallback if site blocks automated fetches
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
  app.use(express.json({ limit: '2mb' }));

  // --- Admin Auth Endpoints ---
  app.get('/api/admin/status', (req, res) => {
    const envCreds = getEnvAdminCreds();
    const isConfigured = Boolean(envCreds || claimedAdmin);
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = token ? verifySessionToken(token) : null;

    res.json({
      needsSetup: !isConfigured,
      authenticated: Boolean(session),
      username: session?.sub || null,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    const envCreds = getEnvAdminCreds();
    if (envCreds || claimedAdmin) {
      res.status(403).json({
        error: 'La cuenta de administrador ya está configurada. Inicia sesión con tus credenciales.',
      });
      return;
    }

    const { username, password } = req.body || {};
    const cleanUser = typeof username === 'string' ? username.trim() : '';
    const cleanPass = typeof password === 'string' ? password : '';

    if (cleanUser.length < 3 || cleanPass.length < 6) {
      res.status(400).json({
        error: 'El usuario debe tener al menos 3 caracteres y la contraseña mínimo 6 caracteres.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(cleanPass, salt);
    claimedAdmin = { username: cleanUser, salt, hash };

    const token = signSessionToken(cleanUser);
    res.json({ token, username: cleanUser });
  });

  app.post('/api/admin/login', (req, res) => {
    const { username, password } = req.body || {};
    const inputUser = typeof username === 'string' ? username.trim() : '';
    const inputPass = typeof password === 'string' ? password : '';

    const envCreds = getEnvAdminCreds();
    if (envCreds) {
      if (safeEqualStrings(inputUser, envCreds.username) && safeEqualStrings(inputPass, envCreds.password)) {
        const token = signSessionToken(envCreds.username);
        res.json({ token, username: envCreds.username });
        return;
      }
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    if (!claimedAdmin) {
      res.status(400).json({ error: 'Primero debes configurar tu usuario y contraseña de administrador.' });
      return;
    }

    const candidateHash = hashPassword(inputPass, claimedAdmin.salt);
    if (safeEqualStrings(inputUser, claimedAdmin.username) && safeEqualStrings(candidateHash, claimedAdmin.hash)) {
      const token = signSessionToken(claimedAdmin.username);
      res.json({ token, username: claimedAdmin.username });
      return;
    }

    res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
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
      res.status(400).json({
        error: err?.message || 'El formato del enlace no es válido o no está permitido.',
      });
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
