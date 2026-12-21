import React, { useMemo, useState } from 'react';
import {
  Package,
  Plus,
  ExternalLink,
  Eye,
  Edit3,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { AdminViewMode, CurrencyCode, Product } from '../../types/store';
import { CategoryRecord } from '../../types/admin';
import {
  formatCompactCurrency,
  formatCurrency,
  formatMexicoDate,
  getAvailabilityLabel,
  getEstimatedCost,
  getProductImages,
  isProductAvailable,
  isSafeHttpUrl,
  isSafeImageSrc,
} from '../../utils/adminFormat';
import { isRopaDeMujerCategory, normalizeCategoryKey } from '../../services/adminFirestore';
import { ROPA_DE_MUJER_CATEGORY_NAME } from '../../data/adminSeed';
import { ConfirmDialog, KpiCard, PaginationBar, ProductThumb, StatusBadge } from './AdminUI';

interface AdminProductsViewProps {
  products: Product[];
  categories: CategoryRecord[];
  currency: CurrencyCode;
  viewMode: AdminViewMode;
  globalSearch: string;
  onOpenCreate: () => void;
  onOpenEdit: (product: Product) => void;
  onQuickSave: (product: Product) => Promise<void>;
  onDelete: (product: Product) => Promise<void>;
}

type AvailabilityFilter = 'Todos' | 'Disponible' | 'No disponible';

export const AdminProductsView: React.FC<AdminProductsViewProps> = ({
  products,
  categories,
  currency,
  viewMode,
  globalSearch,
  onOpenCreate,
  onOpenEdit,
  onQuickSave,
  onDelete,
}) => {
  const [catFilter, setCatFilter] = useState('Todas');
  const [statusFilter, setStatusFilter] = useState<AvailabilityFilter>('Todos');
  const [page, setPage] = useState(1);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);

  const pageSize = 10;

  const allCategoryNames = useMemo(() => {
    const result: string[] = [];
    const seen = new Set<string>();
    const add = (name: string) => {
      const cleaned = isRopaDeMujerCategory(name) ? ROPA_DE_MUJER_CATEGORY_NAME : name.trim();
      if (!cleaned) return;
      const key = normalizeCategoryKey(cleaned);
      if (seen.has(key)) return;
      seen.add(key);
      result.push(cleaned);
    };
    categories.forEach((c) => add(c.name));
    products.forEach((p) => {
      if (p.category) add(p.category);
    });
    return result;
  }, [categories, products]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return products.filter((p) => {
      const label = getAvailabilityLabel(p);
      if (statusFilter !== 'Todos' && label !== statusFilter) return false;
      if (catFilter !== 'Todas') {
        const matchCat = isRopaDeMujerCategory(catFilter)
          ? isRopaDeMujerCategory(p.category)
          : normalizeCategoryKey(p.category) === normalizeCategoryKey(catFilter);
        if (!matchCat) return false;
      }
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.category} ${p.subcategory} ${p.description || ''} ${p.supplierName || ''} ${p.color || ''} ${(p.colors || []).map((c) => c.name).join(' ')} ${p.talla || ''} ${(p.sizes || []).join(' ')} ${p.material || ''} ${p.temporada || ''} ${p.estiloCuello || ''} ${p.tipoCorte || ''} ${p.estampado || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, statusFilter, catFilter, globalSearch]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleToggleAvailability = async (p: Product, nextAvailable: boolean) => {
    setTogglingId(p.id);
    try {
      await onQuickSave({
        ...p,
        disponible: nextAvailable,
        inStock: nextAvailable,
      });
      setDetailProduct((curr) =>
        curr && curr.id === p.id ? { ...curr, disponible: nextAvailable, inStock: nextAvailable } : curr
      );
    } finally {
      setTogglingId(null);
    }
  };

  const openDetail = (p: Product) => {
    setGalleryIndex(0);
    setDetailProduct(p);
  };

  const detailImages = useMemo(() => {
    if (!detailProduct) return [];
    return getProductImages(detailProduct).filter((src) => isSafeImageSrc(src));
  }, [detailProduct]);

  const safeGalleryIdx =
    detailImages.length > 0 ? Math.min(galleryIndex, detailImages.length - 1) : 0;

  return (
    <div className="space-y-6">
      {/* Top Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#111318] focus:outline-none"
          >
            <option value="Todas">Categoría: Todas</option>
            {allCategoryNames.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as AvailabilityFilter);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#111318] focus:outline-none"
          >
            <option value="Todos">Estado: Todos</option>
            <option value="Disponible">Disponible</option>
            <option value="No disponible">No disponible</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#111318] px-4 text-xs font-semibold text-white hover:bg-[#22242A] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Agregar producto
        </button>
      </div>

      {/* ONLY 1 KPI Card */}
      <div className="max-w-xs">
        <KpiCard
          icon={<Package className="h-4 w-4" />}
          label="Total de productos"
          value={products.length.toLocaleString('es-MX')}
        />
      </div>

      {/* Catalog Card */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="font-display text-base font-bold text-[#111318]">
            Catálogo de productos
          </h2>
          <span className="text-xs text-[#6B7280] tabular-nums">
            {filtered.length} producto{filtered.length === 1 ? '' : 's'}
          </span>
        </div>

        {paged.length === 0 ? (
          <div className="border-t border-[#F3F4F6] px-6 py-14 text-center">
            <p className="font-display text-sm font-bold text-[#111318]">
              No se encontraron productos
            </p>
            <p className="mt-1 text-xs text-[#6B7280]">
              Prueba limpiar los filtros o agrega un producto nuevo.
            </p>
          </div>
        ) : viewMode === 'mobile' ? (
          /* MODO MÓVIL: Foto, Nombre, Precio (MXN) y Ganancia (sin stock) */
          <div className="grid grid-cols-1 gap-3 border-t border-[#F3F4F6] p-4 sm:grid-cols-2">
            {paged.map((p) => {
              const cover = getProductImages(p)[0];
              const cost = getEstimatedCost(p);
              const profit = p.price - cost;
              const statusLabel = getAvailabilityLabel(p);

              return (
                <div
                  key={p.id}
                  onClick={() => openDetail(p)}
                  className="cursor-pointer space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 transition-colors hover:border-[#D1D5DB]"
                >
                  <div className="flex items-start gap-3">
                    <ProductThumb
                      image={cover}
                      name={p.name}
                      tagColor={p.tagColor || p.colors?.[0]?.hex}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-bold text-[#111318]">{p.name}</p>
                      <div className="mt-1">
                        <StatusBadge status={statusLabel} />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#F9FAFB] p-3 tabular-nums">
                    <div>
                      <p className="text-[11px] font-medium text-[#6B7280]">
                        Precio ({currency})
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[#111318]">
                        {formatCurrency(p.price, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-[#6B7280]">Ganancia</p>
                      <p
                        className={`mt-0.5 text-sm font-bold ${
                          profit >= 0 ? 'text-[#0F7A4A]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {profit >= 0 ? '+' : ''}
                        {formatCurrency(profit, currency)}
                      </p>
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-end gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openDetail(p)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#374151] hover:bg-[#F4F5F7]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Ver
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEdit(p)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#111318] px-3 text-xs font-semibold text-white hover:bg-[#22242A]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Editar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* MODO COMPUTADORA: Foto, SKU, Nombre, Descripción, Precio, Precio Ant., Costo, Ganancia, Categoría, Fecha, Estado, Acciones */
          <div className="overflow-x-auto border-t border-[#F3F4F6]">
            <table className="w-full min-w-[1340px] text-left text-xs">
              <thead className="bg-[#F9FAFB] font-semibold text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Foto</th>
                  <th className="px-3 py-3">SKU</th>
                  <th className="px-3 py-3">Nombre</th>
                  <th className="px-3 py-3">Descripción</th>
                  <th className="px-3 py-3">Precio</th>
                  <th className="px-3 py-3">Precio Ant.</th>
                  <th className="px-3 py-3">Costo</th>
                  <th className="px-3 py-3">Ganancia</th>
                  <th className="px-3 py-3">Categoría</th>
                  <th className="px-3 py-3">Fecha</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {paged.map((p) => {
                  const cover = getProductImages(p)[0];
                  const cost = getEstimatedCost(p);
                  const profit = p.price - cost;
                  const available = isProductAvailable(p);

                  return (
                    <tr key={p.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-3">
                        <ProductThumb
                          image={cover}
                          name={p.name}
                          tagColor={p.tagColor || p.colors?.[0]?.hex}
                          size="sm"
                        />
                      </td>
                      <td className="px-3 py-3 font-mono-nums text-[11px] font-medium text-[#6B7280] whitespace-nowrap">
                        {p.sku}
                      </td>
                      <td className="px-3 py-3">
                        <p className="max-w-[180px] truncate font-semibold text-[#111318]">
                          {p.name}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="max-w-[200px] truncate text-[#6B7280]">
                          {p.description || '—'}
                        </p>
                      </td>
                      <td className="px-3 py-3 font-mono-nums font-bold text-[#111318] whitespace-nowrap">
                        {formatCurrency(p.price, currency)}
                      </td>
                      <td className="px-3 py-3 font-mono-nums text-[#9CA3AF] line-through whitespace-nowrap">
                        {formatCompactCurrency(p.oldPrice, currency)}
                      </td>
                      <td className="px-3 py-3 font-mono-nums text-[#374151] whitespace-nowrap">
                        {formatCurrency(cost, currency)}
                      </td>
                      <td
                        className={`px-3 py-3 font-mono-nums font-bold whitespace-nowrap ${
                          profit >= 0 ? 'text-[#0F7A4A]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {profit >= 0 ? '+' : ''}
                        {formatCurrency(profit, currency)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-[#374151]">
                        <span className="font-medium">{p.category}</span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-[#6B7280]">
                        {formatMexicoDate(p.updatedAt || p.createdAt)}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          disabled={togglingId === p.id}
                          onClick={() => handleToggleAvailability(p, !available)}
                          title="Cambiar estado"
                          className="cursor-pointer disabled:opacity-60"
                        >
                          <StatusBadge status={available ? 'Disponible' : 'No disponible'} />
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetail(p)}
                            title="Ver detalle y galería"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F4F5F7]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEdit(p)}
                            title="Editar producto"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F4F5F7]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(p)}
                            title="Eliminar producto"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#6B7280] hover:border-[#FECACA] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalItems={filtered.length}
          label="productos"
          onPageChange={setPage}
        />
      </div>

      {/* Product Side Detail Drawer with Multi-Image Gallery Arrows */}
      {detailProduct && (
        <div
          className="fixed inset-0 z-[60] flex justify-end bg-black/45"
          onClick={() => setDetailProduct(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
              <h3 className="font-display text-base font-bold text-[#111318]">
                Detalle del producto
              </h3>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F4F5F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
              {/* Interactive Gallery Viewer */}
              {detailImages.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB]">
                    <img
                      src={detailImages[safeGalleryIdx]}
                      alt={`${detailProduct.name} ${safeGalleryIdx + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    {detailImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setGalleryIndex((i) => (i - 1 + detailImages.length) % detailImages.length)
                          }
                          aria-label="Imagen anterior"
                          className="absolute left-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#111318] shadow-md hover:bg-white"
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setGalleryIndex((i) => (i + 1) % detailImages.length)}
                          aria-label="Siguiente imagen"
                          className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#111318] shadow-md hover:bg-white"
                        >
                          <ChevronRight className="h-5 w-5" />
                        </button>
                        <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                          {safeGalleryIdx + 1} / {detailImages.length}
                        </span>
                      </>
                    )}
                  </div>
                  {detailImages.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {detailImages.map((src, i) => (
                        <button
                          key={`${i}-${src.slice(0, 16)}`}
                          type="button"
                          onClick={() => setGalleryIndex(i)}
                          className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${
                            i === safeGalleryIdx ? 'border-[#111318]' : 'border-transparent opacity-70'
                          }`}
                        >
                          <img
                            src={src}
                            alt={`Miniatura ${i + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <ProductThumb
                    name={detailProduct.name}
                    tagColor={detailProduct.tagColor || detailProduct.colors?.[0]?.hex}
                  />
                  <span className="text-[#6B7280]">Sin imagen agregada</span>
                </div>
              )}

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-base font-bold text-[#111318]">
                    {detailProduct.name}
                  </p>
                  <p className="font-mono-nums text-[#6B7280]">{detailProduct.sku}</p>
                </div>
                <StatusBadge status={getAvailabilityLabel(detailProduct)} />
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F9FAFB] p-4 tabular-nums">
                <div>
                  <span className="text-[#6B7280]">Precio venta</span>
                  <p className="mt-0.5 text-base font-bold text-[#111318]">
                    {formatCurrency(detailProduct.price, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[#6B7280]">Costo compra</span>
                  <p className="mt-0.5 text-base font-bold text-[#374151]">
                    {formatCurrency(getEstimatedCost(detailProduct), currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[#6B7280]">Ganancia por pieza</span>
                  <p
                    className={`mt-0.5 font-bold ${
                      detailProduct.price - getEstimatedCost(detailProduct) >= 0
                        ? 'text-[#0F7A4A]'
                        : 'text-[#B91C1C]'
                    }`}
                  >
                    {formatCurrency(detailProduct.price - getEstimatedCost(detailProduct), currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[#6B7280]">Precio anterior</span>
                  <p className="mt-0.5 font-bold text-[#9CA3AF] line-through">
                    {formatCurrency(detailProduct.oldPrice, currency)}
                  </p>
                </div>
              </div>

              <div className="space-y-2 border-t border-[#F3F4F6] pt-4">
                <p>
                  <strong className="text-[#374151]">Categoría:</strong> {detailProduct.category}
                  {detailProduct.subcategory ? ` → ${detailProduct.subcategory}` : ''}
                </p>
                <p>
                  <strong className="text-[#374151]">Proveedor:</strong>{' '}
                  {detailProduct.supplierName || 'No registrado'}
                </p>
                {detailProduct.supplierPhone && (
                  <p>
                    <strong className="text-[#374151]">WhatsApp / Teléfono:</strong>{' '}
                    {detailProduct.supplierPhone}
                  </p>
                )}
                {isSafeHttpUrl(detailProduct.supplierUrl) && (
                  <a
                    href={detailProduct.supplierUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Abrir enlace del proveedor <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <p className="leading-relaxed text-[#6B7280]">
                  {detailProduct.description || 'Sin descripción registrada.'}
                </p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Actualizado: {formatMexicoDate(detailProduct.updatedAt || detailProduct.createdAt)}
                </p>
              </div>
            </div>
            <div className="flex gap-2 border-t border-[#E5E7EB] px-6 py-4">
              <button
                type="button"
                onClick={() => {
                  const p = detailProduct;
                  setDetailProduct(null);
                  onOpenEdit(p);
                }}
                className="flex-1 rounded-xl bg-[#111318] py-2.5 text-xs font-semibold text-white"
              >
                Editar producto
              </button>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                className="rounded-xl border border-[#E5E7EB] px-4 py-2.5 text-xs font-semibold text-[#374151]"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Eliminar producto"
        description={`¿Seguro que deseas eliminar "${pendingDelete?.name || ''}" de Firebase? Esta acción no se puede deshacer.`}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (pendingDelete) {
            await onDelete(pendingDelete);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
};
