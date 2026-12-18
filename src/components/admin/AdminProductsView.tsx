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
  Copy,
  Trash2,
  X,
  Download,
} from 'lucide-react';
import { AdminViewMode, CurrencyCode, Product } from '../../types/store';
import { CategoryRecord, SupplierRecord } from '../../types/admin';
import {
  downloadCsvFile,
  formatCompactCurrency,
  formatCurrency,
  formatMexicoDate,
  getEstimatedCost,
  getEstimatedSold,
  getStockStatus,
  isSafeHttpUrl,
} from '../../utils/adminFormat';
import { ConfirmDialog, KpiCard, PaginationBar, ProductThumb, StatusBadge } from './AdminUI';

interface AdminProductsViewProps {
  products: Product[];
  categories: CategoryRecord[];
  suppliers: SupplierRecord[];
  currency: CurrencyCode;
  lowStockThreshold: number;
  viewMode: AdminViewMode;
  globalSearch: string;
  initialSupplierFilter?: string;
  onClearSupplierFilter: () => void;
  onOpenCreate: () => void;
  onOpenEdit: (product: Product) => void;
  onQuickSave: (product: Product) => Promise<void>;
  onDuplicate: (product: Product) => Promise<void>;
  onDelete: (product: Product) => Promise<void>;
}

type ProductTab = 'Todos' | 'En stock' | 'Stock bajo' | 'Agotados';

export const AdminProductsView: React.FC<AdminProductsViewProps> = ({
  products,
  categories,
  suppliers,
  currency,
  lowStockThreshold,
  viewMode,
  globalSearch,
  initialSupplierFilter = '',
  onClearSupplierFilter,
  onOpenCreate,
  onOpenEdit,
  onQuickSave,
  onDuplicate,
  onDelete,
}) => {
  const [catFilter, setCatFilter] = useState('Todas');
  const [subFilter, setSubFilter] = useState('Todas');
  const [supFilter, setSupFilter] = useState(initialSupplierFilter || 'Todos');
  const [statusTab, setStatusTab] = useState<ProductTab>('Todos');
  const [page, setPage] = useState(1);
  const [quickEdits, setQuickEdits] = useState<
    Record<string, { price: number; costPrice: number; stock: number }>
  >({});
  const [savedId, setSavedId] = useState<string | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);

  React.useEffect(() => {
    if (initialSupplierFilter) {
      setSupFilter(initialSupplierFilter);
      setPage(1);
    }
  }, [initialSupplierFilter]);

  const pageSize = 8;

  const allCategoryNames = useMemo(() => {
    const set = new Set<string>(categories.map((c) => c.name));
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [categories, products]);

  const availableSubcategories = useMemo(() => {
    const set = new Set<string>();
    const catRecord = categories.find((c) => c.name === catFilter);
    if (catRecord) {
      catRecord.subcategories.forEach((s) => set.add(s));
    }
    products.forEach((p) => {
      if ((catFilter === 'Todas' || p.category === catFilter) && p.subcategory) {
        set.add(p.subcategory);
      }
    });
    return Array.from(set);
  }, [categories, products, catFilter]);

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
      if (statusTab === 'En stock' && st !== 'En stock') return false;
      if (statusTab === 'Stock bajo' && st !== 'Stock bajo') return false;
      if (statusTab === 'Agotados' && st !== 'Agotado') return false;
      if (catFilter !== 'Todas' && p.category !== catFilter) return false;
      if (subFilter !== 'Todas' && p.subcategory !== subFilter) return false;
      if (supFilter !== 'Todos' && p.supplierId !== supFilter && p.supplierName !== supFilter) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.category} ${p.subcategory} ${p.supplierName || ''} ${p.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, statusTab, catFilter, subFilter, supFilter, globalSearch, lowStockThreshold]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const getRowDraft = (p: Product) =>
    quickEdits[p.id] ?? {
      price: p.price,
      costPrice: getEstimatedCost(p),
      stock: p.stock,
    };

  const updateRowDraft = (p: Product, field: 'price' | 'costPrice' | 'stock', value: number) => {
    const curr = getRowDraft(p);
    setQuickEdits((prev) => ({
      ...prev,
      [p.id]: { ...curr, [field]: Number.isFinite(value) ? Math.max(0, value) : 0 },
    }));
  };

  const handleSaveRow = async (p: Product) => {
    const draft = getRowDraft(p);
    const nextPrice = Math.max(0, Number(draft.price) || 0);
    const nextCost = Math.max(0, Number(draft.costPrice) || 0);
    const nextStock = Math.max(0, Math.round(Number(draft.stock) || 0));
    const oldPrice = Math.max(nextPrice, p.oldPrice || nextPrice);
    const discount = oldPrice > nextPrice ? Math.round(((oldPrice - nextPrice) / oldPrice) * 100) : 0;

    await onQuickSave({
      ...p,
      price: nextPrice,
      oldPrice,
      discount,
      costPrice: nextCost,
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

  const handleExportCsv = () => {
    downloadCsvFile(
      'reyna-g-catalogo-inventario.csv',
      ['SKU', 'Nombre', 'Descripción', 'Categoría', 'Subcategoría', 'Proveedor', 'Precio Venta', 'Costo', 'Precio Anterior', 'Stock', 'Estado', 'Fecha'],
      filtered.map((p) => [
        p.sku,
        p.name,
        p.description,
        p.category,
        p.subcategory,
        p.supplierName || '',
        p.price,
        getEstimatedCost(p),
        p.oldPrice,
        p.stock,
        getStockStatus(p, lowStockThreshold),
        formatMexicoDate(p.updatedAt || p.createdAt),
      ])
    );
  };

  const findSupplier = (p: Product) =>
    suppliers.find((s) => s.id === p.supplierId || (p.supplierName && s.name === p.supplierName));

  return (
    <div className="space-y-6">
      {/* Top Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setSubFilter('Todas');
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
            value={subFilter}
            onChange={(e) => {
              setSubFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#111318] focus:outline-none"
          >
            <option value="Todas">Subcategoría: Todas</option>
            {availableSubcategories.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <select
            value={supFilter}
            onChange={(e) => {
              setSupFilter(e.target.value);
              if (e.target.value === 'Todos') onClearSupplierFilter();
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#111318] focus:outline-none"
          >
            <option value="Todos">Proveedor: Todos</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          {supFilter !== 'Todos' && (
            <button
              type="button"
              onClick={() => {
                setSupFilter('Todos');
                onClearSupplierFilter();
              }}
              className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-[11px] font-semibold text-[#6B7280] hover:text-[#111318]"
            >
              Limpiar proveedor
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#111318] hover:bg-[#F9FAFB] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#111318] px-4 text-xs font-semibold text-white hover:bg-[#22242A] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Agregar producto
          </button>
        </div>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<Package className="h-4 w-4" />}
          label="Total de productos"
          value={counts.total.toLocaleString('es-MX')}
          delta="+12.50%"
          trend="up"
        />
        <KpiCard
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="En stock"
          value={counts.inStock.toLocaleString('es-MX')}
          delta="+8.20%"
          trend="up"
        />
        <KpiCard
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Stock bajo"
          value={counts.low.toLocaleString('es-MX')}
          delta={counts.low > 0 ? `${counts.low} alerta(s)` : 'Óptimo'}
          trend={counts.low > 0 ? 'warn' : 'up'}
        />
        <KpiCard
          icon={<XCircle className="h-4 w-4" />}
          label="Agotados"
          value={counts.out.toLocaleString('es-MX')}
          delta={counts.out > 0 ? `-${counts.out} pzs` : '0'}
          trend={counts.out > 0 ? 'down' : 'up'}
        />
      </div>

      {/* Catalog Card */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="font-display text-base font-bold text-[#111318]">
            Catálogo de productos
          </h2>
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F4F5F7] p-1">
            {(['Todos', 'En stock', 'Stock bajo', 'Agotados'] as ProductTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setStatusTab(t);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  statusTab === t
                    ? 'bg-white text-[#111318] shadow-sm'
                    : 'text-[#6B7280] hover:text-[#111318]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {paged.length === 0 ? (
          <div className="border-t border-[#F3F4F6] px-6 py-14 text-center">
            <p className="font-display text-sm font-bold text-[#111318]">
              No se encontraron productos con estos filtros
            </p>
            <p className="mt-1 text-xs text-[#6B7280]">
              Prueba limpiar la búsqueda o agrega un nuevo producto al catálogo.
            </p>
          </div>
        ) : viewMode === 'mobile' ? (
          /* Mobile Mode: Big Touch-Friendly Cards */
          <div className="grid grid-cols-1 gap-3 border-t border-[#F3F4F6] p-4 sm:grid-cols-2">
            {paged.map((p) => {
              const draft = getRowDraft(p);
              const status = getStockStatus(
                { stock: draft.stock, minStock: p.minStock, inStock: draft.stock > 0 },
                lowStockThreshold
              );
              const sup = findSupplier(p);
              const link = isSafeHttpUrl(p.supplierUrl)
                ? p.supplierUrl
                : isSafeHttpUrl(sup?.catalogUrl)
                ? sup?.catalogUrl
                : '';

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
                        {p.sku} · {p.category} → {p.subcategory || 'General'}
                      </p>
                    </div>
                    <StatusBadge status={status} />
                  </div>

                  {p.supplierName && (
                    <div className="flex items-center justify-between text-xs text-[#6B7280]">
                      <span>Proveedor: {p.supplierName}</span>
                      {link && (
                        <a
                          href={link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8]"
                        >
                          Link <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-[11px] font-medium text-[#6B7280]">
                      Precio
                      <input
                        type="number"
                        min={0}
                        value={draft.price}
                        onChange={(e) => updateRowDraft(p, 'price', Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-[#E5E7EB] px-2 font-mono-nums text-xs font-bold text-[#111318]"
                      />
                    </label>
                    <label className="text-[11px] font-medium text-[#6B7280]">
                      Costo
                      <input
                        type="number"
                        min={0}
                        value={draft.costPrice}
                        onChange={(e) => updateRowDraft(p, 'costPrice', Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-[#E5E7EB] px-2 font-mono-nums text-xs text-[#374151]"
                      />
                    </label>
                    <label className="text-[11px] font-medium text-[#6B7280]">
                      Stock
                      <input
                        type="number"
                        min={0}
                        value={draft.stock}
                        onChange={(e) => updateRowDraft(p, 'stock', Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-[#E5E7EB] px-2 font-mono-nums text-xs font-semibold text-[#111318]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F4F6] pt-3">
                    <span className="text-[11px] text-[#9CA3AF]">
                      Ant. {formatCompactCurrency(p.oldPrice, currency)} ·{' '}
                      {formatMexicoDate(p.updatedAt || p.createdAt)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSaveRow(p)}
                        className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold ${
                          savedId === p.id
                            ? 'bg-[#0F7A4A] text-white'
                            : 'bg-[#111318] text-white'
                        }`}
                      >
                        <Save className="h-3 w-3" />
                        {savedId === p.id ? 'Listo' : 'Guardar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailProduct(p)}
                        aria-label="Ver detalle"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEdit(p)}
                        aria-label="Editar"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(p)}
                        aria-label="Eliminar"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] text-[#B91C1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Desktop Mode: Full Complete Table with Horizontal Scroll */
          <div className="overflow-x-auto border-t border-[#F3F4F6]">
            <table className="w-full min-w-[1180px] text-left text-xs">
              <thead className="bg-[#F9FAFB] font-semibold text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Producto / SKU</th>
                  <th className="px-3 py-3">Categoría → Subcat.</th>
                  <th className="px-3 py-3">Proveedor</th>
                  <th className="px-3 py-3">Precio venta</th>
                  <th className="px-3 py-3">Costo compra</th>
                  <th className="px-3 py-3">Precio ant.</th>
                  <th className="px-3 py-3">Stock</th>
                  <th className="px-3 py-3">Fecha</th>
                  <th className="px-3 py-3">Estado</th>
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
                  const sup = findSupplier(p);
                  const link = isSafeHttpUrl(p.supplierUrl)
                    ? p.supplierUrl
                    : isSafeHttpUrl(sup?.catalogUrl)
                    ? sup?.catalogUrl
                    : '';

                  return (
                    <tr key={p.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ProductThumb
                            image={p.images?.[0]}
                            name={p.name}
                            tagColor={p.tagColor || p.colors?.[0]?.hex}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="max-w-[210px] truncate font-semibold text-[#111318]">
                              {p.name}
                            </p>
                            <p className="font-mono-nums text-[11px] text-[#9CA3AF]">{p.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-[#374151]">
                        <span className="font-medium">{p.category}</span>
                        <span className="mx-1 text-[#9CA3AF]">→</span>
                        <span className="text-[#6B7280]">{p.subcategory || 'General'}</span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span className="max-w-[130px] truncate text-[#374151]">
                            {p.supplierName || sup?.name || '—'}
                          </span>
                          {link && (
                            <a
                              href={link}
                              target="_blank"
                              rel="noreferrer"
                              title="Abrir link del proveedor"
                              className="text-[#1D4ED8] hover:text-blue-800"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min={0}
                          value={draft.price}
                          onChange={(e) => updateRowDraft(p, 'price', Number(e.target.value))}
                          className="h-8 w-24 rounded-lg border border-[#E5E7EB] bg-white px-2 font-mono-nums text-xs font-bold text-[#111318] focus:border-[#111318] focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min={0}
                          value={draft.costPrice}
                          onChange={(e) => updateRowDraft(p, 'costPrice', Number(e.target.value))}
                          className="h-8 w-24 rounded-lg border border-[#E5E7EB] bg-white px-2 font-mono-nums text-xs text-[#6B7280] focus:border-[#111318] focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-3 font-mono-nums text-[#9CA3AF] line-through whitespace-nowrap">
                        {formatCompactCurrency(p.oldPrice, currency)}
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
                            title="Guardar rápido en fila"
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
                            title="Editar completo"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F4F5F7]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicate(p)}
                            title="Duplicar"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F4F5F7]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(p)}
                            title="Eliminar"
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
                  <span className="text-[#6B7280]">Ganancia neta</span>
                  <p className="mt-0.5 font-bold text-[#0F7A4A]">
                    {formatCurrency(detailProduct.price - getEstimatedCost(detailProduct), currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[#6B7280]">Stock / Vendidos</span>
                  <p className="mt-0.5 font-bold text-[#111318]">
                    {detailProduct.stock} pzs / {getEstimatedSold(detailProduct)}
                  </p>
                </div>
              </div>

              <div className="space-y-2 border-t border-[#F3F4F6] pt-4">
                <p>
                  <strong className="text-[#374151]">Categoría:</strong> {detailProduct.category} →{' '}
                  {detailProduct.subcategory || 'General'}
                </p>
                <p>
                  <strong className="text-[#374151]">Proveedor:</strong>{' '}
                  {detailProduct.supplierName || 'No asignado'}
                </p>
                {isSafeHttpUrl(detailProduct.supplierUrl) && (
                  <a
                    href={detailProduct.supplierUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Abrir link del proveedor <ExternalLink className="h-3.5 w-3.5" />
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
                Editar completo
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
