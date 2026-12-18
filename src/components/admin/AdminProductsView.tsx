import React, { useMemo, useState } from 'react';
import {
  Package,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Plus,
  ExternalLink,
  Save,
  Eye,
  Edit3,
  Trash2,
  X,
} from 'lucide-react';
import { AdminViewMode, CurrencyCode, Product } from '../../types/store';
import { CategoryRecord } from '../../types/admin';
import {
  formatCompactCurrency,
  formatCurrency,
  formatMexicoDate,
  getEstimatedCost,
  getStockStatus,
  isSafeHttpUrl,
} from '../../utils/adminFormat';
import { ConfirmDialog, KpiCard, PaginationBar, ProductThumb, StatusBadge } from './AdminUI';

interface AdminProductsViewProps {
  products: Product[];
  categories: CategoryRecord[];
  currency: CurrencyCode;
  lowStockThreshold: number;
  viewMode: AdminViewMode;
  globalSearch: string;
  onOpenCreate: () => void;
  onOpenEdit: (product: Product) => void;
  onQuickSave: (product: Product) => Promise<void>;
  onDelete: (product: Product) => Promise<void>;
}

type StatusFilter = 'Todos' | 'En stock' | 'Stock bajo' | 'Agotado';

export const AdminProductsView: React.FC<AdminProductsViewProps> = ({
  products,
  categories,
  currency,
  lowStockThreshold,
  viewMode,
  globalSearch,
  onOpenCreate,
  onOpenEdit,
  onQuickSave,
  onDelete,
}) => {
  const [catFilter, setCatFilter] = useState('Todas');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todos');
  const [page, setPage] = useState(1);
  const [quickEdits, setQuickEdits] = useState<
    Record<string, { price: number; stock: number }>
  >({});
  const [savedId, setSavedId] = useState<string | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);

  const pageSize = 10;

  const allCategoryNames = useMemo(() => {
    const set = new Set<string>(categories.map((c) => c.name));
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [categories, products]);

  const counts = useMemo(() => {
    let inStock = 0;
    let low = 0;
    let out = 0;
    products.forEach((p) => {
      const st = getStockStatus(p, lowStockThreshold);
      if (st === 'En stock') inStock++;
      else if (st === 'Stock bajo') low++;
      else out++;
    });
    return { total: products.length, inStock, low, out };
  }, [products, lowStockThreshold]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return products.filter((p) => {
      const st = getStockStatus(p, lowStockThreshold);
      if (statusFilter !== 'Todos' && st !== statusFilter) return false;
      if (catFilter !== 'Todas' && p.category !== catFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.category} ${p.subcategory} ${p.description || ''} ${p.supplierName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, statusFilter, catFilter, globalSearch, lowStockThreshold]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const getRowDraft = (p: Product) =>
    quickEdits[p.id] ?? {
      price: p.price,
      stock: p.stock,
    };

  const updateRowDraft = (p: Product, field: 'price' | 'stock', value: number) => {
    const curr = getRowDraft(p);
    setQuickEdits((prev) => ({
      ...prev,
      [p.id]: { ...curr, [field]: Number.isFinite(value) ? Math.max(0, value) : 0 },
    }));
  };

  const handleSaveRow = async (p: Product) => {
    const draft = getRowDraft(p);
    const nextPrice = Math.max(0, Number(draft.price) || 0);
    const nextStock = Math.max(0, Math.round(Number(draft.stock) || 0));
    const oldPrice = Math.max(nextPrice, p.oldPrice || nextPrice);
    const discount = oldPrice > nextPrice ? Math.round(((oldPrice - nextPrice) / oldPrice) * 100) : 0;

    await onQuickSave({
      ...p,
      price: nextPrice,
      oldPrice,
      discount,
      stock: nextStock,
      inStock: nextStock > 0,
    });
    setQuickEdits((prev) => {
      const next = { ...prev };
      delete next[p.id];
      return next;
    });
    setSavedId(p.id);
    setTimeout(() => setSavedId((curr) => (curr === p.id ? null : curr)), 1600);
  };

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
              setStatusFilter(e.target.value as StatusFilter);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#111318] focus:outline-none"
          >
            <option value="Todos">Estado: Todos</option>
            <option value="En stock">En stock</option>
            <option value="Stock bajo">Stock bajo</option>
            <option value="Agotado">Agotado</option>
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

      {/* 4 KPIs (Real counts) */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard
          icon={<Package className="h-4 w-4" />}
          label="Total de productos"
          value={counts.total.toLocaleString('es-MX')}
        />
        <KpiCard
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="En stock"
          value={counts.inStock.toLocaleString('es-MX')}
        />
        <KpiCard
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Stock bajo"
          value={counts.low.toLocaleString('es-MX')}
        />
        <KpiCard
          icon={<XCircle className="h-4 w-4" />}
          label="Agotados"
          value={counts.out.toLocaleString('es-MX')}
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
          /* MODO MÓVIL: Tarjetas con Foto, Nombre, Precio, Stock y Editar */
          <div className="grid grid-cols-1 gap-3 border-t border-[#F3F4F6] p-4 sm:grid-cols-2">
            {paged.map((p) => {
              const draft = getRowDraft(p);
              const isDirty = Boolean(quickEdits[p.id]);
              const status = getStockStatus(
                { stock: draft.stock, minStock: p.minStock, inStock: draft.stock > 0 },
                lowStockThreshold
              );

              return (
                <div
                  key={p.id}
                  className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-4"
                >
                  <div className="flex items-start gap-3">
                    <ProductThumb
                      image={p.images?.[0]}
                      name={p.name}
                      tagColor={p.tagColor || p.colors?.[0]?.hex}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-bold text-[#111318]">{p.name}</p>
                      <p className="mt-0.5 font-mono-nums text-[11px] text-[#6B7280]">
                        {p.sku} · {p.category}
                      </p>
                    </div>
                    <StatusBadge status={status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="text-[11px] font-medium text-[#6B7280]">
                      Precio ({currency})
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={draft.price}
                        onChange={(e) => updateRowDraft(p, 'price', Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5 font-mono-nums text-xs font-bold text-[#111318] focus:border-[#111318] focus:outline-none"
                      />
                    </label>
                    <label className="text-[11px] font-medium text-[#6B7280]">
                      Stock
                      <input
                        type="number"
                        min={0}
                        value={draft.stock}
                        onChange={(e) => updateRowDraft(p, 'stock', Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-[#E5E7EB] px-2.5 font-mono-nums text-xs font-semibold text-[#111318] focus:border-[#111318] focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-[#F3F4F6] pt-3">
                    {isDirty || savedId === p.id ? (
                      <button
                        type="button"
                        onClick={() => handleSaveRow(p)}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
                          savedId === p.id
                            ? 'bg-[#0F7A4A] text-white'
                            : 'bg-[#111318] text-white'
                        }`}
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savedId === p.id ? 'Guardado' : 'Guardar'}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => onOpenEdit(p)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#111318] hover:bg-[#F4F5F7]"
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
          /* MODO COMPUTADORA: Foto, SKU, Nombre, Descripción, Precio, Precio Ant., Cat., Stock, Fecha, Estatus, Acciones */
          <div className="overflow-x-auto border-t border-[#F3F4F6]">
            <table className="w-full min-w-[1280px] text-left text-xs">
              <thead className="bg-[#F9FAFB] font-semibold text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Foto</th>
                  <th className="px-3 py-3">SKU</th>
                  <th className="px-3 py-3">Nombre</th>
                  <th className="px-3 py-3">Descripción</th>
                  <th className="px-3 py-3">Precio</th>
                  <th className="px-3 py-3">Precio Ant.</th>
                  <th className="px-3 py-3">Cat.</th>
                  <th className="px-3 py-3">Stock</th>
                  <th className="px-3 py-3">Fecha</th>
                  <th className="px-3 py-3">Estatus</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {paged.map((p) => {
                  const draft = getRowDraft(p);
                  const isDirty = Boolean(quickEdits[p.id]);
                  const status = getStockStatus(
                    { stock: draft.stock, minStock: p.minStock, inStock: draft.stock > 0 },
                    lowStockThreshold
                  );

                  return (
                    <tr key={p.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-3">
                        <ProductThumb
                          image={p.images?.[0]}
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
                        <p className="max-w-[210px] truncate text-[#6B7280]">
                          {p.description || '—'}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={draft.price}
                          onChange={(e) => updateRowDraft(p, 'price', Number(e.target.value))}
                          className="h-8 w-24 rounded-lg border border-[#E5E7EB] bg-white px-2 font-mono-nums text-xs font-bold text-[#111318] focus:border-[#111318] focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-3 font-mono-nums text-[#9CA3AF] line-through whitespace-nowrap">
                        {formatCompactCurrency(p.oldPrice, currency)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-[#374151]">
                        <span className="font-medium">{p.category}</span>
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min={0}
                          value={draft.stock}
                          onChange={(e) => updateRowDraft(p, 'stock', Number(e.target.value))}
                          className="h-8 w-16 rounded-lg border border-[#E5E7EB] bg-white px-2 font-mono-nums text-xs font-semibold text-[#111318] focus:border-[#111318] focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-[#6B7280]">
                        {formatMexicoDate(p.updatedAt || p.createdAt)}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSaveRow(p)}
                            title="Guardar rápido precio y stock"
                            className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold ${
                              savedId === p.id
                                ? 'bg-[#0F7A4A] text-white'
                                : isDirty
                                ? 'bg-[#111318] text-white'
                                : 'border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F4F5F7]'
                            }`}
                          >
                            <Save className="h-3 w-3" />
                            {savedId === p.id ? 'OK' : 'Guardar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailProduct(p)}
                            title="Ver detalle"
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

      {/* Product Side Detail Drawer */}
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
              <div className="flex items-center gap-4">
                <ProductThumb
                  image={detailProduct.images?.[0]}
                  name={detailProduct.name}
                  tagColor={detailProduct.tagColor || detailProduct.colors?.[0]?.hex}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-bold text-[#111318]">
                    {detailProduct.name}
                  </p>
                  <p className="font-mono-nums text-[#6B7280]">{detailProduct.sku}</p>
                </div>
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
                  <p className="mt-0.5 font-bold text-[#0F7A4A]">
                    {formatCurrency(detailProduct.price - getEstimatedCost(detailProduct), currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[#6B7280]">Stock actual</span>
                  <p className="mt-0.5 font-bold text-[#111318]">{detailProduct.stock} pzs</p>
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
