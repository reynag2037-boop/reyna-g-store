import { CurrencyCode, Product } from '../types/store';

export const MEXICO_TZ = 'America/Mexico_City';

export function formatCurrency(amount: number, currency: CurrencyCode = 'MXN'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const symbol = currency === 'EUR' ? '€' : '$';
  const formatted = safe.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${symbol}${formatted}`;
}

export function formatCompactCurrency(amount: number, currency: CurrencyCode = 'MXN'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const symbol = currency === 'EUR' ? '€' : '$';
  return `${symbol}${safe.toLocaleString('es-MX', {
    maximumFractionDigits: 0,
  })}`;
}

export function formatMexicoDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return date.toLocaleDateString('es-MX', {
      timeZone: MEXICO_TZ,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return date.toLocaleDateString('es-MX');
  }
}

export function formatMexicoTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return date.toLocaleTimeString('es-MX', {
      timeZone: MEXICO_TZ,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  }
}

export function formatRelativeMexicoTime(iso?: string): string {
  if (!iso) return 'Reciente';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Reciente';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Hace unos seg';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `Hace ${diffHrs} h`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 30) return `Hace ${diffDays} días`;
  return formatMexicoDate(iso);
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeImageSrc(src?: string): boolean {
  if (!src || typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('./')) return true;
  if (trimmed.startsWith('data:image/')) return true;
  return isSafeHttpUrl(trimmed);
}

export function getProductImages(product: Pick<Product, 'images' | 'imagenes'>): string[] {
  const fromEs = Array.isArray(product.imagenes)
    ? product.imagenes.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    : [];
  if (fromEs.length > 0) return fromEs;
  return Array.isArray(product.images)
    ? product.images.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    : [];
}

export function isProductAvailable(product: Pick<Product, 'disponible' | 'inStock'>): boolean {
  if (typeof product.disponible === 'boolean') return product.disponible;
  return product.inStock !== false;
}

export function getAvailabilityLabel(
  product: Pick<Product, 'disponible' | 'inStock'>
): 'Disponible' | 'No disponible' {
  return isProductAvailable(product) ? 'Disponible' : 'No disponible';
}

export function compressImageToDataUrl(
  file: File,
  maxDimension = 900,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function getEstimatedCost(product: Product): number {
  if (typeof product.costPrice === 'number' && Number.isFinite(product.costPrice) && product.costPrice >= 0) {
    return product.costPrice;
  }
  return Math.round(product.price * 0.52);
}

export function getEstimatedSold(product: Product): number {
  if (typeof product.soldCount === 'number' && Number.isFinite(product.soldCount) && product.soldCount >= 0) {
    return product.soldCount;
  }
  const match = (product.soldLabel || '').match(/([\d.]+)\s*(k)?/i);
  if (match) {
    const num = parseFloat(match[1]);
    if (Number.isFinite(num)) {
      return match[2] ? Math.round(num * 1000) : Math.round(num);
    }
  }
  return Math.max(0, Math.round((product.reviewsCount || 0) * 1.6));
}

export function getInitials(name: string): string {
  const parts = (name || 'RG').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function generateSku(category: string): string {
  const prefix = (category || 'RG').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'PRD';
  const num = Math.floor(100 + Math.random() * 899);
  return `RG-${prefix}-${num}`;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  // Neutralize formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
