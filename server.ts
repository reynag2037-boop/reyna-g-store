import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
      },
      redirect: 'follow',
    });
  } finally {
    clearTimeout(timer);
  }
}

async function scrapeSupplierUrl(rawUrl: string): Promise<ExtractedSupplierProduct> {
  const parsedUrl = new URL(rawUrl);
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
    } catch {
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
  } catch {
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
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/import-supplier', async (req, res) => {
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

    const extracted = await scrapeSupplierUrl(normalizedUrl);
    res.json(extracted);
  });

  app.post('/api/sync-supplier-links', async (req, res) => {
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
