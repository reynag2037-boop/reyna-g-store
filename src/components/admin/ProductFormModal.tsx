import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Plus,
  Sparkles,
  ExternalLink,
  Check,
  TrendingUp,
  TrendingDown,
  Save,
} from 'lucide-react';
import { CurrencyCode, GarmentType, Product } from '../../types/store';
import { CategoryRecord } from '../../types/admin';
import { formatCurrency, generateSku, isSafeHttpUrl } from '../../utils/adminFormat';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  categories: CategoryRecord[];
  currency: CurrencyCode;
  lowStockThreshold: number;
  storeName: string;
  onClose: () => void;
  onSaveProduct: (product: Product) => Promise<void>;
  onCreateCategory: (name: string) => Promise<CategoryRecord>;
  onCreateSubcategory: (categoryId: string, subName: string) => Promise<void>;
}

const TAG_SWATCHES = ['#111318', '#B91C1C', '#1D4ED8', '#0F7A4A', '#92400E', '#6B21A8', '#BE185D', '#475569'];

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  editingProduct,
  categories,
  currency,
  lowStockThreshold,
  storeName,
  onClose,
  onSaveProduct,
  onCreateCategory,
  onCreateSubcategory,
}) => {
  // 1. Información básica
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');

  // 2. Categoría y subcategoría
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');

  // 3. Precios (MXN)
  const [costPrice, setCostPrice] = useState<number>(0);
  const [price, setPrice] = useState<number>(0);
  const [oldPrice, setOldPrice] = useState<number>(0);

  // 4. Inventario e imagen
  const [stock, setStock] = useState<number>(10);
  const [minStock, setMinStock] = useState<number>(lowStockThreshold);
  const [imageUrl, setImageUrl] = useState('');
  const [tagColor, setTagColor] = useState('#111318');
  const [garmentType, setGarmentType] = useState<GarmentType>('dress');

  // 5. Proveedor (simple, sin módulo aparte)
  const [supplierName, setSupplierName] = useState('');
  const [supplierUrl, setSupplierUrl] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');

  // Inline quick creation mini-forms for Category / Subcategory
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [showNewSub, setShowNewSub] = useState(false);
  const [newSubName, setNewSubName] = useState('');

  const [saving, setSaving] = useState(false);
  const [inlineBusy, setInlineBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setShowNewCat(false);
    setShowNewSub(false);

    if (editingProduct) {
      setName(editingProduct.name || '');
      setSku(editingProduct.sku || '');
      setDescription(editingProduct.description || '');
      setCategory(editingProduct.category || categories[0]?.name || 'Mujer');
      setSubcategory(editingProduct.subcategory || '');
      setCostPrice(
        typeof editingProduct.costPrice === 'number'
          ? editingProduct.costPrice
          : Math.round((editingProduct.price || 0) * 0.52)
      );
      setPrice(editingProduct.price || 0);
      setOldPrice(editingProduct.oldPrice || 0);
      setStock(editingProduct.stock ?? 0);
      setMinStock(editingProduct.minStock ?? lowStockThreshold);
      setImageUrl((editingProduct.images || []).join('\n'));
      setTagColor(editingProduct.tagColor || editingProduct.colors?.[0]?.hex || '#111318');
      setGarmentType(editingProduct.garmentType || 'dress');
      setSupplierName(editingProduct.supplierName || '');
      setSupplierUrl(editingProduct.supplierUrl || '');
      setSupplierPhone(editingProduct.supplierPhone || '');
    } else {
      const defCat = categories[0]?.name || 'Mujer';
      setName('');
      setSku(generateSku(defCat));
      setDescription('');
      setCategory(defCat);
      setSubcategory(categories[0]?.subcategories?.[0] || '');
      setCostPrice(0);
      setPrice(0);
      setOldPrice(0);
      setStock(10);
      setMinStock(lowStockThreshold);
      setImageUrl('');
      setTagColor('#111318');
      setGarmentType('dress');
      setSupplierName('');
      setSupplierUrl('');
      setSupplierPhone('');
    }
  }, [open, editingProduct, categories, lowStockThreshold]);

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.name.toLowerCase() === category.toLowerCase()) || null,
    [categories, category]
  );

  const availableSubcategories = useMemo(
    () => activeCategoryObj?.subcategories || [],
    [activeCategoryObj]
  );

  if (!open) return null;

  const netProfit = (Number(price) || 0) - (Number(costPrice) || 0);
  const marginPct = Number(price) > 0 ? (netProfit / Number(price)) * 100 : 0;
  const isProfitable = netProfit >= 0;
  const hasValidSupplierUrl = isSafeHttpUrl(supplierUrl);

  const handleAddCategory = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    setInlineBusy(true);
    try {
      const created = await onCreateCategory(trimmed);
      setCategory(created.name);
      setSubcategory('');
      setNewCatName('');
      setShowNewCat(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo crear la categoría.');
    } finally {
      setInlineBusy(false);
    }
  };

  const handleAddSubcategory = async () => {
    const trimmed = newSubName.trim();
    if (!trimmed) return;
    setInlineBusy(true);
    try {
      let targetCat = activeCategoryObj;
      if (!targetCat && category) {
        targetCat = await onCreateCategory(category);
      }
      if (targetCat) {
        await onCreateSubcategory(targetCat.id, trimmed);
        setSubcategory(trimmed);
      }
      setNewSubName('');
      setShowNewSub(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo crear la subcategoría.');
    } finally {
      setInlineBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('El nombre del producto es obligatorio.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const safePrice = Math.max(0, Number(price) || 0);
      const safeOldPrice = Math.max(safePrice, Number(oldPrice) || safePrice);
      const safeCost = Math.max(0, Number(costPrice) || 0);
      const safeStock = Math.max(0, Math.round(Number(stock) || 0));
      const safeMinStock = Math.max(0, Math.round(Number(minStock) || 0));
      const discount =
        safeOldPrice > safePrice ? Math.round(((safeOldPrice - safePrice) / safeOldPrice) * 100) : 0;
      const images = imageUrl
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => isSafeHttpUrl(s) || (s.startsWith('/') && !s.startsWith('//')));

      const payload: Product = {
        id: editingProduct?.id || `rg-${Date.now()}`,
        sku: sku.trim() || generateSku(category),
        name: name.trim(),
        brand: editingProduct?.brand || storeName || 'REYNA G',
        category: category.trim() || 'Mujer',
        subcategory: subcategory.trim() || 'General',
        description: description.trim(),
        price: safePrice,
        oldPrice: safeOldPrice,
        costPrice: safeCost,
        discount,
        stock: safeStock,
        minStock: safeMinStock,
        inStock: safeStock > 0,
        supplierId: '',
        supplierName: supplierName.trim(),
        supplierUrl: isSafeHttpUrl(supplierUrl) ? supplierUrl.trim() : '',
        supplierPhone: supplierPhone.trim(),
        tagColor,
        soldCount: editingProduct?.soldCount,
        rating: editingProduct?.rating ?? 4.9,
        reviewsCount: editingProduct?.reviewsCount ?? 0,
        soldLabel: editingProduct?.soldLabel ?? 'Nuevo ingreso',
        sizes: editingProduct?.sizes?.length ? editingProduct.sizes : ['XS', 'S', 'M', 'L', 'XL'],
        colors: editingProduct?.colors?.length
          ? editingProduct.colors
          : [{ name: 'Principal', hex: tagColor }],
        images,
        garmentType,
        isFlashSale: editingProduct?.isFlashSale ?? false,
        isBestSeller: editingProduct?.isBestSeller ?? false,
        isNew: editingProduct?.isNew ?? true,
        createdAt: editingProduct?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await onSaveProduct(payload);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo guardar el producto.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/55 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111318]">
              {editingProduct ? 'Editar producto' : 'Agregar producto'}
            </h2>
            <p className="text-xs text-[#6B7280]">
              Guardado directo en Firebase Firestore
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F4F5F7]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {errorMsg && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEE2E2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          {/* 1. Información básica */}
          <section className="space-y-4">
            <h3 className="border-b border-[#F3F4F6] pb-2 font-display text-sm font-bold text-[#111318]">
              1. Información básica
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <label className="block text-xs font-semibold text-[#374151]">Nombre *</label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Vestido Midi Satín Drapeado"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-[#374151]">SKU</label>
                <div className="mt-1.5 flex gap-1.5">
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="RG-MUJ-101"
                    className="h-10 min-w-0 flex-1 rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs text-[#111318] focus:border-[#111318] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setSku(generateSku(category))}
                    title="Auto-generar SKU"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] text-[#111318] hover:bg-[#F3F4F6]"
                  >
                    <Sparkles className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="sm:col-span-12">
                <label className="block text-xs font-semibold text-[#374151]">Descripción</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detalles del producto, tela, corte o medidas..."
                  className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] p-3 text-xs text-[#111318] focus:border-[#111318] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 2. Categoría */}
          <section className="space-y-4">
            <h3 className="border-b border-[#F3F4F6] pb-2 font-display text-sm font-bold text-[#111318]">
              2. Categoría
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#374151]">Categoría</label>
                  <button
                    type="button"
                    onClick={() => setShowNewCat((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    Agregar
                  </button>
                </div>
                <select
                  value={category}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCategory(next);
                    const found = categories.find((c) => c.name === next);
                    setSubcategory(found?.subcategories?.[0] || '');
                  }}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#111318] focus:border-[#111318] focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                  {category && !categories.some((c) => c.name === category) && (
                    <option value={category}>{category}</option>
                  )}
                </select>
                {showNewCat && (
                  <div className="mt-2 flex gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Nueva categoría..."
                      className="h-8 flex-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={inlineBusy}
                      onClick={handleAddCategory}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#111318] px-3 text-[11px] font-semibold text-white"
                    >
                      <Check className="h-3 w-3" />
                      Crear
                    </button>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#374151]">Subcategoría</label>
                  <button
                    type="button"
                    onClick={() => setShowNewSub((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    Agregar
                  </button>
                </div>
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#111318] focus:border-[#111318] focus:outline-none"
                >
                  <option value="">Sin subcategoría</option>
                  {availableSubcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  {subcategory && !availableSubcategories.includes(subcategory) && (
                    <option value={subcategory}>{subcategory}</option>
                  )}
                </select>
                {showNewSub && (
                  <div className="mt-2 flex gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-2">
                    <input
                      type="text"
                      value={newSubName}
                      onChange={(e) => setNewSubName(e.target.value)}
                      placeholder="Nueva subcategoría..."
                      className="h-8 flex-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={inlineBusy}
                      onClick={handleAddSubcategory}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#111318] px-3 text-[11px] font-semibold text-white"
                    >
                      <Check className="h-3 w-3" />
                      Crear
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 3. Precios (MXN) */}
          <section className="space-y-4">
            <h3 className="border-b border-[#F3F4F6] pb-2 font-display text-sm font-bold text-[#111318]">
              3. Precios ({currency})
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  Costo de compra ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => setCostPrice(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  Precio de venta ({currency}) *
                </label>
                <input
                  required
                  type="number"
                  min={0}
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-sm font-bold text-[#111318] focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  Precio anterior ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={oldPrice}
                  onChange={(e) => setOldPrice(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-sm text-[#6B7280] focus:border-[#111318] focus:outline-none"
                />
              </div>
            </div>

            {/* Live Profit & Margin Box */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                isProfitable
                  ? 'border-[#A7F3D0] bg-[#E6F7EE] text-[#0F7A4A]'
                  : 'border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                {isProfitable ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )}
                <span>Ganancia por pieza (en vivo)</span>
              </div>
              <div className="flex items-center gap-4 text-sm font-bold tabular-nums">
                <span>
                  {isProfitable ? '+' : ''}
                  {formatCurrency(netProfit, currency)}
                </span>
                <span className="rounded-full bg-white/75 px-2.5 py-0.5 text-xs">
                  {marginPct.toFixed(1)}% margen
                </span>
              </div>
            </div>
          </section>

          {/* 4. Inventario e Imagen */}
          <section className="space-y-4">
            <h3 className="border-b border-[#F3F4F6] pb-2 font-display text-sm font-bold text-[#111318]">
              4. Inventario e imagen
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Stock actual</label>
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Stock mínimo</label>
                <input
                  type="number"
                  min={0}
                  value={minStock}
                  onChange={(e) => setMinStock(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-sm text-[#111318] focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#374151]">
                  URL de imagen (opcional, una por línea)
                </label>
                <textarea
                  rows={2}
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] p-3 font-mono-nums text-xs focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#374151]">
                  Color de etiqueta (si no hay foto)
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TAG_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setTagColor(hex)}
                      aria-label={`Color ${hex}`}
                      className={`h-7 w-7 rounded-full border-2 transition-transform ${
                        tagColor === hex
                          ? 'scale-110 border-[#111318] ring-2 ring-[#E5E7EB]'
                          : 'border-white'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 5. Proveedor (simple, sin módulo aparte) */}
          <section className="space-y-4">
            <h3 className="border-b border-[#F3F4F6] pb-2 font-display text-sm font-bold text-[#111318]">
              5. Proveedor (opcional)
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  Nombre del proveedor
                </label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Ej. Distribuidora Centro"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs text-[#111318] focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  WhatsApp / Teléfono (opcional)
                </label>
                <input
                  type="text"
                  value={supplierPhone}
                  onChange={(e) => setSupplierPhone(e.target.value)}
                  placeholder="+52 55 1234 5678"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs text-[#111318] focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#374151]">
                  Link del catálogo (opcional)
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="url"
                    value={supplierUrl}
                    onChange={(e) => setSupplierUrl(e.target.value)}
                    placeholder="https://proveedor.com/catalogo"
                    className="h-10 min-w-0 flex-1 rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs focus:border-[#111318] focus:outline-none"
                  />
                  {hasValidSupplierUrl && (
                    <a
                      href={supplierUrl.trim()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6] whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Abrir enlace
                    </a>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Footer actions */}
          <div className="flex flex-wrap justify-end gap-2.5 border-t border-[#E5E7EB] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5E7EB] bg-white px-5 py-2.5 text-xs font-semibold text-[#374151] hover:bg-[#F4F5F7]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#111318] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#22242A] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Guardando...' : editingProduct ? 'Guardar cambios' : 'Crear producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
