import React, { useState } from 'react';
import {
  X,
  Link2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Plus,
  Download,
  Clock,
  ExternalLink,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { GarmentType, Product, StoreCategory, SyncAlert } from '../types/store';
import { downloadSingleHtmlStore } from '../utils/exportSingleHtml';

interface AdminImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onPublishProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onManualSyncNow: () => Promise<void>;
  onSimulateSupplierChange: (productId: string) => void;
  syncing: boolean;
  secondsToNextSync: number;
  syncAlerts: SyncAlert[];
}

interface DraftImported {
  sourceUrl: string;
  platform: 'Shopify' | 'Mercado Libre' | 'Amazon' | 'Proveedor';
  name: string;
  description: string;
  supplierPrice: number;
  profitMarginPct: number;
  discountBadgePct: number;
  category: StoreCategory;
  garmentType: GarmentType;
  sizes: string[];
  imagesText: string;
  inStock: boolean;
  note?: string;
}

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL'];

function formatCountdown(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AdminImporterModal: React.FC<AdminImporterModalProps> = ({
  isOpen,
  onClose,
  products,
  onPublishProduct,
  onDeleteProduct,
  onManualSyncNow,
  onSimulateSupplierChange,
  syncing,
  secondsToNextSync,
  syncAlerts,
}) => {
  const [activeTab, setActiveTab] = useState<'import' | 'sync' | 'export'>('import');
  const [urlInput, setUrlInput] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftImported | null>(null);
  const [publishedSuccess, setPublishedSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  const supplierProducts = products.filter((p) => Boolean(p.supplierMeta));

  const handleExtractUrl = async (customUrl?: string) => {
    const targetUrl = (customUrl ?? urlInput).trim();
    if (!targetUrl) {
      setExtractError('Pega el enlace de un producto de tu proveedor (Shopify, Mercado Libre, Amazon o tu tienda).');
      return;
    }

    setExtractError(null);
    setPublishedSuccess(null);
    setExtracting(true);

    try {
      const resp = await fetch('/api/import-supplier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        setExtractError(data.error || 'No se pudo leer el enlace del proveedor.');
        setExtracting(false);
        return;
      }

      setDraft({
        sourceUrl: data.sourceUrl,
        platform: data.platform,
        name: data.name,
        description: data.description,
        supplierPrice: data.supplierPrice || 450,
        profitMarginPct: 30,
        discountBadgePct: 25,
        category: 'Mujer',
        garmentType: 'dress',
        sizes: Array.isArray(data.sizes) && data.sizes.length ? data.sizes : ['XS', 'S', 'M', 'L', 'XL'],
        imagesText: Array.isArray(data.images) ? data.images.join('\n') : '',
        inStock: data.inStock !== false,
        note: data.note,
      });
    } catch {
      setExtractError('Error de conexión con el servidor extractor. Verifica tu enlace e intenta nuevamente.');
    } finally {
      setExtracting(false);
    }
  };

  const handleToggleSize = (size: string) => {
    if (!draft) return;
    const exists = draft.sizes.includes(size);
    const next = exists ? draft.sizes.filter((s) => s !== size) : [...draft.sizes, size];
    setDraft({ ...draft, sizes: next.length ? next : [size] });
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;

    const finalPrice = Math.round(draft.supplierPrice * (1 + draft.profitMarginPct / 100));
    const oldPrice =
      draft.discountBadgePct > 0
        ? Math.round(finalPrice / (1 - draft.discountBadgePct / 100))
        : finalPrice;

    const imageList = draft.imagesText
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => /^https?:\/\//i.test(s) || s.startsWith('/'));

    const newProduct: Product = {
      id: `imp-${Date.now()}`,
      sku: `RG-PROV-${Math.floor(100 + Math.random() * 899)}`,
      name: draft.name.trim(),
      brand: 'REYNA G',
      category: draft.category,
      subcategory:
        draft.category === 'Zapatos'
          ? 'Zapatos'
          : draft.category === 'Accesorios'
          ? 'Accesorios'
          : 'Conjuntos',
      description: draft.description.trim(),
      price: finalPrice,
      oldPrice,
      discount: draft.discountBadgePct,
      rating: 4.9,
      reviewsCount: 18,
      soldLabel: 'Nuevo ingreso',
      sizes: draft.sizes,
      colors: [
        { name: 'Negro', hex: '#18181B' },
        { name: 'Marfil', hex: '#F3EFE6' },
      ],
      inStock: draft.inStock,
      isNew: true,
      images: imageList,
      garmentType: draft.garmentType,
      supplierMeta: {
        sourceUrl: draft.sourceUrl,
        platform: draft.platform,
        supplierBasePrice: draft.supplierPrice,
        profitMarginPct: draft.profitMarginPct,
        lastCheckedAt: new Date().toISOString(),
        autoSyncEnabled: true,
      },
    };

    onPublishProduct(newProduct);
    setPublishedSuccess(`"${newProduct.name}" se publicó en REYNA G a $${finalPrice.toLocaleString('es-MX')} MXN (+${draft.profitMarginPct}% ganancia).`);
    setDraft(null);
    setUrlInput('');
  };

  const computedFinalPrice = draft
    ? Math.round(draft.supplierPrice * (1 + draft.profitMarginPct / 100))
    : 0;
  const computedProfitMxn = draft ? computedFinalPrice - draft.supplierPrice : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Panel Administrador REYNA G"
    >
      <div
        className="flex h-full w-full max-w-5xl flex-col overflow-hidden bg-white sm:h-auto sm:max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 bg-black px-5 py-4 text-white">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide">
              Panel Administrador REYNA G · Importador de Proveedores
            </h2>
            <p className="text-xs text-zinc-300">
              Importa tus propios proveedores (Shopify, Mercado Libre, Amazon o tienda propia — NO SHEIN)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel administrador"
            className="flex h-9 w-9 items-center justify-center text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-zinc-200 bg-zinc-50 px-5">
          <button
            type="button"
            onClick={() => setActiveTab('import')}
            className={`border-b-2 px-4 py-3 text-xs font-bold tracking-wide transition-colors whitespace-nowrap ${
              activeTab === 'import'
                ? 'border-black text-black'
                : 'border-transparent text-zinc-500 hover:text-black'
            }`}
          >
            1. Importar por Link
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sync')}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold tracking-wide transition-colors whitespace-nowrap ${
              activeTab === 'sync'
                ? 'border-black text-black'
                : 'border-transparent text-zinc-500 hover:text-black'
            }`}
          >
            <span>2. Sincronización 3h ({supplierProducts.length})</span>
            {syncAlerts.length > 0 && (
              <span className="bg-[#E60023] px-1.5 py-0.5 text-[10px] text-white tabular-nums">
                {syncAlerts.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('export')}
            className={`border-b-2 px-4 py-3 text-xs font-bold tracking-wide transition-colors whitespace-nowrap ${
              activeTab === 'export'
                ? 'border-black text-black'
                : 'border-transparent text-zinc-500 hover:text-black'
            }`}
          >
            3. Exportar HTML Único
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {activeTab === 'import' && (
            <div className="space-y-6">
              {/* URL Input Box */}
              <div className="border border-zinc-200 bg-zinc-50 p-4 sm:p-5">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-800">
                  Pega el link del producto de TU proveedor
                </label>
                <p className="mt-1 text-xs text-zinc-500">
                  Compatible con enlaces de Shopify, Mercado Libre, Amazon o páginas de proveedores propios. Los enlaces de SHEIN están bloqueados.
                </p>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Link2 className="absolute left-3 top-3 h-4 w-4 text-zinc-400" />
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://mitiendaproveedor.myshopify.com/products/vestido-lino"
                      className="h-11 w-full border border-zinc-300 bg-white pl-9 pr-3 text-sm focus:border-black focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={() => handleExtractUrl()}
                    className="flex h-11 items-center justify-center gap-2 bg-black px-6 text-xs font-bold tracking-wide text-white hover:bg-zinc-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    {extracting ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        Extrayendo datos...
                      </>
                    ) : (
                      'Extraer Producto'
                    )}
                  </button>
                </div>

                {/* Quick Sample Links */}
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-zinc-500">Pruebas rápidas:</span>
                  <button
                    type="button"
                    onClick={() => {
                      const u = 'https://proveedormoda.myshopify.com/products/vestido-midi-lino-oliva';
                      setUrlInput(u);
                      handleExtractUrl(u);
                    }}
                    className="border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 hover:border-black hover:text-black"
                  >
                    Ejemplo Shopify
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const u = 'https://articulo.mercadolibre.com.mx/MLM-2948102-blazer-sastre-premium';
                      setUrlInput(u);
                      handleExtractUrl(u);
                    }}
                    className="border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 hover:border-black hover:text-black"
                  >
                    Ejemplo Mercado Libre
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const u = 'https://www.amazon.com.mx/dp/B09CAMISA-LINO-HOMBRE';
                      setUrlInput(u);
                      handleExtractUrl(u);
                    }}
                    className="border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 hover:border-black hover:text-black"
                  >
                    Ejemplo Amazon
                  </button>
                </div>

                {extractError && (
                  <div className="mt-3 flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-xs text-[#E60023]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{extractError}</span>
                  </div>
                )}

                {publishedSuccess && (
                  <div className="mt-3 flex items-start gap-2 border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{publishedSuccess}</span>
                  </div>
                )}
              </div>

              {/* Extracted Draft Editor & Profit Calculator */}
              {draft && (
                <form onSubmit={handlePublish} className="space-y-5 border border-zinc-200 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        Vista Previa Extraída · {draft.platform}
                      </span>
                      {draft.note && <p className="mt-0.5 text-xs text-zinc-600">{draft.note}</p>}
                    </div>
                    <span
                      className={`px-2.5 py-1 text-xs font-bold ${
                        draft.inStock ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-[#E60023]'
                      }`}
                    >
                      {draft.inStock ? 'Stock Disponible' : 'Agotado en Proveedor'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700">Nombre del producto</label>
                        <input
                          required
                          type="text"
                          value={draft.name}
                          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                          className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-700">Descripción</label>
                        <textarea
                          rows={3}
                          value={draft.description}
                          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                          className="mt-1 w-full border border-zinc-300 p-2.5 text-sm focus:border-black focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-zinc-700">Categoría REYNA G</label>
                          <select
                            value={draft.category}
                            onChange={(e) => setDraft({ ...draft, category: e.target.value as StoreCategory })}
                            className="mt-1 h-10 w-full border border-zinc-300 bg-white px-2.5 text-sm focus:border-black focus:outline-none"
                          >
                            <option value="Mujer">Mujer</option>
                            <option value="Hombre">Hombre</option>
                            <option value="Niños">Niños</option>
                            <option value="Zapatos">Zapatos</option>
                            <option value="Accesorios">Accesorios</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-700">Silueta Studio (si sin foto)</label>
                          <select
                            value={draft.garmentType}
                            onChange={(e) => setDraft({ ...draft, garmentType: e.target.value as GarmentType })}
                            className="mt-1 h-10 w-full border border-zinc-300 bg-white px-2.5 text-sm focus:border-black focus:outline-none"
                          >
                            <option value="dress">Vestido</option>
                            <option value="blouse">Blusa</option>
                            <option value="shirt">Camisa</option>
                            <option value="pants">Pantalón</option>
                            <option value="blazer-set">Conjunto Sastre</option>
                            <option value="heels">Zapatos / Tacones</option>
                            <option value="sneakers">Tenis</option>
                            <option value="bag">Bolso</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-700">Tallas detectadas / disponibles</label>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {ALL_SIZES.map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => handleToggleSize(sz)}
                              className={`h-8 w-11 border text-xs font-bold ${
                                draft.sizes.includes(sz)
                                  ? 'border-black bg-black text-white'
                                  : 'border-zinc-300 bg-white text-zinc-500'
                              }`}
                            >
                              {sz}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Right side: Pricing & Profit Markup + Photos */}
                    <div className="space-y-4">
                      <div className="border border-zinc-200 bg-zinc-50 p-4">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-900">
                          <TrendingUp className="h-4 w-4" />
                          Calculadora de Ganancia Automática
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-zinc-700">
                              Costo Proveedor ($)
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={draft.supplierPrice}
                              onChange={(e) =>
                                setDraft({ ...draft, supplierPrice: Math.max(1, Number(e.target.value)) })
                              }
                              className="mt-1 h-10 w-full border border-zinc-300 bg-white px-3 text-sm font-semibold tabular-nums focus:border-black focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-zinc-700">
                              Tu Ganancia (%)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={500}
                              value={draft.profitMarginPct}
                              onChange={(e) =>
                                setDraft({ ...draft, profitMarginPct: Math.max(0, Number(e.target.value)) })
                              }
                              className="mt-1 h-10 w-full border border-zinc-300 bg-white px-3 text-sm font-semibold tabular-nums focus:border-black focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {[20, 30, 50, 80, 100].map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setDraft({ ...draft, profitMarginPct: pct })}
                              className={`border px-2.5 py-1 text-xs font-bold tabular-nums ${
                                draft.profitMarginPct === pct
                                  ? 'border-black bg-black text-white'
                                  : 'border-zinc-300 bg-white text-zinc-700 hover:border-black'
                              }`}
                            >
                              +{pct}%
                            </button>
                          ))}
                        </div>

                        <div className="mt-4 flex items-baseline justify-between border-t border-zinc-200 pt-3 tabular-nums">
                          <div>
                            <p className="text-[11px] text-zinc-500">Precio final en REYNA G</p>
                            <p className="font-display text-2xl font-extrabold text-[#E60023]">
                              ${computedFinalPrice.toLocaleString('es-MX')} MXN
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[11px] text-zinc-500">Tu ganancia neta</p>
                            <p className="text-sm font-bold text-emerald-700">
                              +${computedProfitMxn.toLocaleString('es-MX')} MXN
                            </p>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-700">
                          Fotos extraídas (una URL por línea, opcional)
                        </label>
                        <textarea
                          rows={3}
                          value={draft.imagesText}
                          onChange={(e) => setDraft({ ...draft, imagesText: e.target.value })}
                          placeholder="https://... (si está vacío, REYNA G genera la silueta studio automática)"
                          className="mt-1 w-full border border-zinc-300 p-2.5 font-mono-nums text-xs focus:border-black focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 border-t border-zinc-100 pt-4">
                    <button
                      type="button"
                      onClick={() => setDraft(null)}
                      className="border border-zinc-300 px-5 py-2.5 text-xs font-bold text-zinc-700 hover:border-black"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="flex items-center gap-2 bg-[#E60023] px-6 py-2.5 text-xs font-bold tracking-wide text-white hover:bg-red-700"
                    >
                      <Plus className="h-4 w-4" />
                      Publicar en mi Tienda REYNA G
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeTab === 'sync' && (
            <div className="space-y-5">
              {/* Sync Status Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 border border-zinc-200 bg-zinc-50 p-4">
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-black" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-900">
                      Verificación Automática cada 3 Horas
                    </p>
                    <p className="text-xs text-zinc-600">
                      Próxima revisión automática en{' '}
                      <strong className="font-mono-nums text-black">{formatCountdown(secondsToNextSync)}</strong>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={syncing || supplierProducts.length === 0}
                  onClick={onManualSyncNow}
                  className="flex items-center gap-2 bg-black px-4 py-2.5 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Verificando enlaces...' : 'Verificar Links Ahora'}
                </button>
              </div>

              {/* Linked Supplier Products List */}
              {supplierProducts.length === 0 ? (
                <div className="border border-dashed border-zinc-300 py-10 text-center">
                  <p className="font-display text-base font-bold text-zinc-800">
                    Aún no tienes productos vinculados a proveedores externos
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Ve a la pestaña "1. Importar por Link" para agregar un producto de Shopify, Mercado Libre o Amazon.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('import')}
                    className="mt-4 bg-black px-4 py-2 text-xs font-bold text-white"
                  >
                    Importar primer producto
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {supplierProducts.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-3 border border-zinc-200 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-zinc-900">{item.supplierMeta?.platform}</span>
                          <span aria-hidden="true">·</span>
                          <span className={item.inStock ? 'font-semibold text-emerald-700' : 'font-semibold text-[#E60023]'}>
                            {item.inStock ? 'En Stock' : 'Agotado'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-zinc-500">
                            Ganancia +{item.supplierMeta?.profitMarginPct}%
                          </span>
                        </div>
                        <p className="mt-1 truncate text-sm font-bold text-zinc-900">{item.name}</p>
                        <a
                          href={item.supplierMeta?.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-black hover:underline"
                        >
                          <span className="max-w-xs truncate">{item.supplierMeta?.sourceUrl}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 tabular-nums">
                        <div className="text-left sm:text-right">
                          <p className="text-[11px] text-zinc-500">
                            Costo: ${item.supplierMeta?.supplierBasePrice.toLocaleString('es-MX')}
                          </p>
                          <p className="font-display text-base font-bold text-[#E60023]">
                            Tienda: ${item.price.toLocaleString('es-MX')}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSimulateSupplierChange(item.id)}
                            className="border border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-black"
                            title="Simula un cambio de precio o stock del proveedor para probar el aviso automático"
                          >
                            Simular Cambio
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(item.id)}
                            aria-label={`Eliminar ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center border border-zinc-200 text-zinc-500 hover:border-red-300 hover:text-[#E60023]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Alert History */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Historial de Avisos y Actualizaciones Automáticas
                </h3>
                {syncAlerts.length === 0 ? (
                  <p className="mt-2 text-xs text-zinc-500">
                    Sin cambios detectados todavía. Cuando el precio o stock de un proveedor cambie, el sistema actualizará tu tienda automáticamente y lo registrará aquí.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {syncAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="flex items-start justify-between gap-3 border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-bold text-zinc-900">{alert.productName}: </span>
                          <span className="text-zinc-700">{alert.message}</span>
                        </div>
                        <span className="shrink-0 font-mono-nums text-[11px] text-zinc-500">
                          {new Date(alert.timestamp).toLocaleTimeString('es-MX', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'export' && (
            <div className="border border-zinc-200 bg-zinc-50 p-6">
              <h3 className="font-display text-lg font-bold text-zinc-900">
                Descargar Versión en un Solo Archivo HTML, CSS y JavaScript
              </h3>
              <p className="mt-2 max-w-2xl text-sm text-zinc-600">
                Genera un archivo único (<code>reyna-g-tienda.html</code>) con todo tu catálogo actual ({products.length} productos, incluidos los que importaste de tus proveedores), buscador, filtros por categoría, modal de producto y bolsa de compras con envío gratis desde $1,500 MXN.
              </p>
              <button
                type="button"
                onClick={() => downloadSingleHtmlStore(products)}
                className="mt-5 inline-flex items-center gap-2 bg-black px-6 py-3 text-xs font-bold tracking-wide text-white hover:bg-zinc-800"
              >
                <Download className="h-4 w-4" />
                Descargar reyna-g-tienda.html
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
