import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Plus,
  Sparkles,
  ExternalLink,
  Check,
  TrendingUp,
  TrendingDown,
  Save,
  Upload,
  Link2,
  Star,
  GripVertical,
  Trash2,
} from 'lucide-react';
import { CurrencyCode, GarmentType, Product, RopaDeMujerFilterKey } from '../../types/store';
import { CategoryRecord } from '../../types/admin';
import {
  compressImageToDataUrl,
  formatCurrency,
  generateSku,
  getProductImages,
  isProductAvailable,
  isSafeHttpUrl,
  isSafeImageSrc,
} from '../../utils/adminFormat';
import {
  isHogarYCocinaCategory,
  isRopaDeMujerCategory,
  normalizeCategoryKey,
} from '../../services/adminFirestore';
import {
  COLOR_HEX_MAP,
  HOGAR_Y_COCINA_CATEGORY_NAME,
  HOGAR_Y_COCINA_SUBCATEGORIES,
  ROPA_DE_MUJER_CATEGORY_NAME,
  ROPA_DE_MUJER_FILTER_GROUPS,
  ROPA_DE_MUJER_SUBCATEGORIES,
} from '../../data/adminSeed';
import {
  getHogarYCocinaAttributes,
  HOGAR_Y_COCINA_UNIFIED_ATTRIBUTES,
  TaxonomyAttribute,
} from '../../data/hogarYCocinaTaxonomy';
import { SearchableCombobox } from './SearchableCombobox';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  categories: CategoryRecord[];
  currency: CurrencyCode;
  storeName: string;
  onClose: () => void;
  onSaveProduct: (product: Product) => Promise<void>;
  onCreateCategory: (name: string) => Promise<CategoryRecord>;
  onCreateSubcategory: (categoryId: string, subName: string) => Promise<void>;
}

const TAG_SWATCHES = ['#111318', '#B91C1C', '#1D4ED8', '#0F7A4A', '#92400E', '#6B21A8', '#BE185D', '#475569'];
const MAX_IMAGES = 15;

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  editingProduct,
  categories,
  currency,
  storeName,
  onClose,
  onSaveProduct,
  onCreateCategory,
  onCreateSubcategory,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 0. Galería de imágenes (PRIMERO)
  const [gallery, setGallery] = useState<string[]>([]);
  const [linkInput, setLinkInput] = useState('');
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [galleryNote, setGalleryNote] = useState<string | null>(null);
  const [tagColor, setTagColor] = useState('#111318');

  // 1. Información básica + Disponibilidad
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');
  const [disponible, setDisponible] = useState(true);

  // 2. Categoría y subcategoría
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  // 2b. Atributos opcionales de "Ropa de mujer" / "Hogar y cocina" (vista compacta dinámica)
  const [womenAttrs, setWomenAttrs] = useState<Partial<Record<RopaDeMujerFilterKey, string>>>({});
  const [activeAttrKeys, setActiveAttrKeys] = useState<RopaDeMujerFilterKey[]>([]);
  const [homeAttrs, setHomeAttrs] = useState<Record<string, string>>({});
  const [activeHomeAttrKeys, setActiveHomeAttrKeys] = useState<string[]>([]);
  const [addingAttrOpen, setAddingAttrOpen] = useState(false);

  // 3. Precios (MXN)
  const [costPrice, setCostPrice] = useState<number>(0);
  const [price, setPrice] = useState<number>(0);
  const [oldPrice, setOldPrice] = useState<number>(0);

  // 4. Proveedor (opcional)
  const [supplierName, setSupplierName] = useState('');
  const [supplierUrl, setSupplierUrl] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');

  const [garmentType, setGarmentType] = useState<GarmentType>('dress');

  // Inline quick creation mini-forms for Category / Subcategory
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [showNewSub, setShowNewSub] = useState(false);
  const [newSubName, setNewSubName] = useState('');

  const [saving, setSaving] = useState(false);
  const [inlineBusy, setInlineBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;

  useEffect(() => {
    if (!open) return;
    const currentCategories = categoriesRef.current;
    setErrorMsg(null);
    setGalleryNote(null);
    setLinkInput('');
    setDragIdx(null);
    setDragOverIdx(null);
    setShowNewCat(false);
    setShowNewSub(false);
    setNewCatName('');
    setNewSubName('');

    if (editingProduct) {
      setGallery(getProductImages(editingProduct));
      setTagColor(editingProduct.tagColor || editingProduct.colors?.[0]?.hex || '#111318');
      setName(editingProduct.name || '');
      setSku(editingProduct.sku || '');
      setDescription(editingProduct.description || '');
      setDisponible(isProductAvailable(editingProduct));
      const rawCat = editingProduct.category || currentCategories[0]?.name || ROPA_DE_MUJER_CATEGORY_NAME;
      setCategory(
        isRopaDeMujerCategory(rawCat)
          ? ROPA_DE_MUJER_CATEGORY_NAME
          : isHogarYCocinaCategory(rawCat)
          ? HOGAR_Y_COCINA_CATEGORY_NAME
          : rawCat
      );
      setSubcategory(editingProduct.subcategory || '');
      const savedAttrs: Partial<Record<RopaDeMujerFilterKey, string>> = {
        color: editingProduct.color || '',
        talla: editingProduct.talla || '',
        material: editingProduct.material || '',
        temporada: editingProduct.temporada || '',
        tipoImpresion: editingProduct.tipoImpresion || '',
        elasticidadTela: editingProduct.elasticidadTela || '',
        transparencia: editingProduct.transparencia || '',
        tipoCorte: editingProduct.tipoCorte || '',
        estiloCuello: editingProduct.estiloCuello || '',
        estampado: editingProduct.estampado || '',
        instruccionesCuidado: editingProduct.instruccionesCuidado || '',
        metodoTejido: editingProduct.metodoTejido || '',
      };
      setWomenAttrs(savedAttrs);
      setActiveAttrKeys(
        ROPA_DE_MUJER_FILTER_GROUPS.map((g) => g.key).filter((k) => Boolean(savedAttrs[k]?.trim()))
      );
      const savedHomeAttrs: Record<string, string> = editingProduct.attributes
        ? { ...editingProduct.attributes }
        : {};
      setHomeAttrs(savedHomeAttrs);
      setActiveHomeAttrKeys(
        Object.keys(savedHomeAttrs).filter((k) => Boolean(savedHomeAttrs[k]?.trim()))
      );
      setAddingAttrOpen(false);
      setCostPrice(
        typeof editingProduct.costPrice === 'number'
          ? editingProduct.costPrice
          : Math.round((editingProduct.price || 0) * 0.52)
      );
      setPrice(editingProduct.price || 0);
      setOldPrice(editingProduct.oldPrice || 0);
      setGarmentType(editingProduct.garmentType || 'dress');
      setSupplierName(editingProduct.supplierName || '');
      setSupplierUrl(editingProduct.supplierUrl || '');
      setSupplierPhone(editingProduct.supplierPhone || '');
    } else {
      const defCat = currentCategories[0]?.name || ROPA_DE_MUJER_CATEGORY_NAME;
      setGallery([]);
      setTagColor('#111318');
      setName('');
      setSku(generateSku(defCat));
      setDescription('');
      setDisponible(true);
      setCategory(defCat);
      setSubcategory(currentCategories[0]?.subcategories?.[0] || '');
      setWomenAttrs({});
      setActiveAttrKeys([]);
      setHomeAttrs({});
      setActiveHomeAttrKeys([]);
      setAddingAttrOpen(false);
      setCostPrice(0);
      setPrice(0);
      setOldPrice(0);
      setGarmentType('dress');
      setSupplierName('');
      setSupplierUrl('');
      setSupplierPhone('');
    }
  }, [open, editingProduct]);

  const activeCategoryObj = useMemo(
    () =>
      categories.find((c) => normalizeCategoryKey(c.name) === normalizeCategoryKey(category)) ||
      null,
    [categories, category]
  );

  const categoryOptions = useMemo(() => {
    const result: string[] = [];
    const seen = new Set<string>();
    const add = (label: string) => {
      const cleaned = (label || '').trim();
      if (!cleaned) return;
      const key = normalizeCategoryKey(cleaned);
      if (seen.has(key)) return;
      seen.add(key);
      result.push(cleaned);
    };
    categories.forEach((c) => add(c.name));
    if (category) add(category);
    return result;
  }, [categories, category]);

  const isHogarYCocina = isHogarYCocinaCategory(category);
  const isRopaMujer = isRopaDeMujerCategory(category);
  const isStrictSubcategoryList = isHogarYCocina || isRopaMujer;

  const availableSubcategories = useMemo(() => {
    const generalKey = normalizeCategoryKey('General');
    const noneKey = normalizeCategoryKey('Sin subcategoría');
    const result: string[] = [];
    const seen = new Set<string>();
    const add = (label: string) => {
      const cleaned = (label || '').trim();
      if (!cleaned) return;
      const key = normalizeCategoryKey(cleaned);
      if (key === generalKey || key === noneKey || seen.has(key)) return;
      seen.add(key);
      result.push(cleaned);
    };
    const sourceSubs = isHogarYCocina
      ? activeCategoryObj?.subcategories?.length
        ? activeCategoryObj.subcategories
        : HOGAR_Y_COCINA_SUBCATEGORIES
      : isRopaMujer
      ? activeCategoryObj?.subcategories?.length
        ? activeCategoryObj.subcategories
        : ROPA_DE_MUJER_SUBCATEGORIES
      : activeCategoryObj?.subcategories || [];
    sourceSubs.forEach(add);
    if (!isStrictSubcategoryList && subcategory) add(subcategory);
    return result;
  }, [activeCategoryObj, isHogarYCocina, isRopaMujer, isStrictSubcategoryList, subcategory]);

  if (!open) return null;

  const netProfit = (Number(price) || 0) - (Number(costPrice) || 0);
  const marginPct = Number(price) > 0 ? (netProfit / Number(price)) * 100 : 0;
  const isProfitable = netProfit >= 0;
  const hasValidSupplierUrl = isSafeHttpUrl(supplierUrl);

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setGalleryNote(null);

    const slotsLeft = MAX_IMAGES - gallery.length;
    if (slotsLeft <= 0) {
      setGalleryNote(`Máximo ${MAX_IMAGES} imágenes por producto.`);
      e.target.value = '';
      return;
    }

    const toProcess = files.slice(0, slotsLeft);
    setUploadingFiles(true);
    try {
      const added: string[] = [];
      let currentBytes = gallery.reduce((sum, img) => sum + img.length, 0);

      for (const file of toProcess) {
        if (!file.type.startsWith('image/')) continue;
        // Progressive compression so multiple images stay comfortably inside Firestore's 1MB doc limit
        let compressed = await compressImageToDataUrl(file, 860, 0.72);
        if (currentBytes + compressed.length > 820_000) {
          compressed = await compressImageToDataUrl(file, 640, 0.58);
        }
        if (currentBytes + compressed.length > 880_000) {
          setGalleryNote(
            'Se alcanzó el límite de tamaño recomendado de Firestore. Puedes agregar más imágenes usando links URL.'
          );
          break;
        }
        currentBytes += compressed.length;
        added.push(compressed);
      }

      if (added.length > 0) {
        setGallery((prev) => [...prev, ...added]);
      }
      if (files.length > slotsLeft) {
        setGalleryNote(`Solo se agregaron ${added.length} imágenes (máximo ${MAX_IMAGES}).`);
      }
    } catch (err) {
      setGalleryNote(err instanceof Error ? err.message : 'No se pudieron cargar las imágenes.');
    } finally {
      setUploadingFiles(false);
      e.target.value = '';
    }
  };

  const handleAddLink = () => {
    const trimmed = linkInput.trim();
    if (!trimmed) return;
    if (gallery.length >= MAX_IMAGES) {
      setGalleryNote(`Máximo ${MAX_IMAGES} imágenes por producto.`);
      return;
    }
    if (!isSafeHttpUrl(trimmed) && !(trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
      setGalleryNote('Ingresa una URL válida que comience con https:// o http://');
      return;
    }
    setGallery((prev) => [...prev, trimmed]);
    setLinkInput('');
    setGalleryNote(null);
  };

  const handleMakeCover = (idx: number) => {
    if (idx <= 0 || idx >= gallery.length) return;
    setGallery((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(idx, 1);
      next.unshift(chosen);
      return next;
    });
  };

  const handleRemoveImage = (idx: number) => {
    setGallery((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleDropImage = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      setDragOverIdx(null);
      return;
    }
    setGallery((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const createCategoryAndSelect = async (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) return;
    setInlineBusy(true);
    setErrorMsg(null);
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

  const createSubcategoryAndSelect = async (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) return;
    const noneKey = normalizeCategoryKey('Sin subcategoría');
    if (normalizeCategoryKey(trimmed) === noneKey) {
      setSubcategory('');
      setNewSubName('');
      setShowNewSub(false);
      return;
    }
    setInlineBusy(true);
    setErrorMsg(null);
    try {
      let targetCat = activeCategoryObj;
      if (!targetCat && category.trim()) {
        targetCat = await onCreateCategory(category.trim());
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

  const handleAddCategory = async () => {
    await createCategoryAndSelect(newCatName);
  };

  const handleAddSubcategory = async () => {
    await createSubcategoryAndSelect(newSubName);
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
      const discount =
        safeOldPrice > safePrice ? Math.round(((safeOldPrice - safePrice) / safeOldPrice) * 100) : 0;
      const cleanGallery = gallery.filter((s) => isSafeImageSrc(s)).slice(0, MAX_IMAGES);

      const baseSizes = editingProduct?.sizes?.length
        ? [...editingProduct.sizes]
        : ['XS', 'S', 'M', 'L', 'XL'];
      const chosenTalla = isRopaMujer ? (womenAttrs.talla || '').trim() : '';
      const syncedSizes =
        chosenTalla &&
        !baseSizes.some((sz) => normalizeCategoryKey(sz) === normalizeCategoryKey(chosenTalla))
          ? [...baseSizes, chosenTalla]
          : baseSizes;

      const baseColors = editingProduct?.colors?.length
        ? [...editingProduct.colors]
        : [{ name: 'Principal', hex: tagColor }];
      const chosenColor = isRopaMujer ? (womenAttrs.color || '').trim() : '';
      let syncedColors = baseColors;
      if (chosenColor) {
        const chosenColorKey = normalizeCategoryKey(chosenColor);
        const alreadyHasColor = baseColors.some(
          (c) => normalizeCategoryKey(c.name) === chosenColorKey
        );
        if (!alreadyHasColor) {
          const swatchHex = COLOR_HEX_MAP[chosenColorKey] || tagColor;
          const isOnlyPlaceholder =
            baseColors.length === 1 && normalizeCategoryKey(baseColors[0].name) === 'principal';
          syncedColors = isOnlyPlaceholder
            ? [{ name: chosenColor, hex: swatchHex }]
            : [...baseColors, { name: chosenColor, hex: swatchHex }];
        }
      }

      const cleanHomeAttrs: Record<string, string> = {};
      if (isHogarYCocina) {
        activeHomeAttrKeys.forEach((k) => {
          const v = (homeAttrs[k] || '').trim();
          if (v) cleanHomeAttrs[k] = v;
        });
      }

      const payload: Product = {
        id: editingProduct?.id || `rg-${Date.now()}`,
        sku: sku.trim() || generateSku(category),
        name: name.trim(),
        brand: editingProduct?.brand || storeName || 'REYNA G',
        category: category.trim() || ROPA_DE_MUJER_CATEGORY_NAME,
        subcategory: subcategory.trim() || 'General',
        description: description.trim(),
        price: safePrice,
        oldPrice: safeOldPrice,
        costPrice: safeCost,
        discount,
        stock: editingProduct?.stock ?? 0,
        inStock: disponible,
        disponible,
        supplierId: '',
        supplierName: supplierName.trim(),
        supplierUrl: isSafeHttpUrl(supplierUrl) ? supplierUrl.trim() : '',
        supplierPhone: supplierPhone.trim(),
        tagColor,
        soldCount: editingProduct?.soldCount,
        rating: editingProduct?.rating ?? 4.9,
        reviewsCount: editingProduct?.reviewsCount ?? 0,
        soldLabel: editingProduct?.soldLabel ?? 'Nuevo ingreso',
        sizes: syncedSizes,
        colors: syncedColors,
        images: cleanGallery,
        imagenes: cleanGallery,
        garmentType,
        ...(isRopaMujer
          ? {
              color: womenAttrs.color?.trim() || undefined,
              talla: womenAttrs.talla?.trim() || undefined,
              material: womenAttrs.material?.trim() || undefined,
              temporada: womenAttrs.temporada?.trim() || undefined,
              tipoImpresion: womenAttrs.tipoImpresion?.trim() || undefined,
              elasticidadTela: womenAttrs.elasticidadTela?.trim() || undefined,
              transparencia: womenAttrs.transparencia?.trim() || undefined,
              tipoCorte: womenAttrs.tipoCorte?.trim() || undefined,
              estiloCuello: womenAttrs.estiloCuello?.trim() || undefined,
              estampado: womenAttrs.estampado?.trim() || undefined,
              instruccionesCuidado: womenAttrs.instruccionesCuidado?.trim() || undefined,
              metodoTejido: womenAttrs.metodoTejido?.trim() || undefined,
            }
          : {}),
        ...(isHogarYCocina && Object.keys(cleanHomeAttrs).length > 0
          ? { attributes: cleanHomeAttrs }
          : {}),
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

          {/* 0. GALERÍA DE IMÁGENES (PRIMERO, ANTES DEL NOMBRE) */}
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-2">
              <h3 className="font-display text-sm font-bold text-[#111318]">
                0. Galería de imágenes (opcional)
              </h3>
              <span className="text-[11px] font-medium text-[#6B7280] tabular-nums">
                {gallery.length} / {MAX_IMAGES}
              </span>
            </div>

            {/* Thumbnail Grid */}
            {gallery.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] text-[#6B7280]">
                  La primera imagen es la <strong className="text-[#111318]">PORTADA</strong>. Arrastra para reordenar o pulsa &quot;Hacer portada&quot;.
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {gallery.map((src, idx) => {
                    const isCover = idx === 0;
                    const isOver = dragOverIdx === idx && dragIdx !== idx;
                    return (
                      <div
                        key={`${idx}-${src.slice(0, 24)}`}
                        draggable
                        onDragStart={() => setDragIdx(idx)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverIdx(idx);
                        }}
                        onDragLeave={() => setDragOverIdx(null)}
                        onDrop={() => handleDropImage(idx)}
                        onDragEnd={() => {
                          setDragIdx(null);
                          setDragOverIdx(null);
                        }}
                        className={`group relative overflow-hidden rounded-xl border bg-[#F9FAFB] transition-all ${
                          isOver
                            ? 'border-[#111318] ring-2 ring-[#111318]/20'
                            : isCover
                            ? 'border-[#111318]'
                            : 'border-[#E5E7EB]'
                        } ${dragIdx === idx ? 'opacity-50' : ''}`}
                      >
                        <div className="relative aspect-square w-full overflow-hidden bg-white">
                          <img
                            src={src}
                            alt={`Imagen ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(idx)}
                            aria-label="Eliminar imagen"
                            className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-[#B91C1C]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                          <div
                            title="Arrastra para reordenar"
                            className="absolute left-1.5 top-1.5 flex h-6 w-6 cursor-grab items-center justify-center rounded-full bg-black/55 text-white active:cursor-grabbing"
                          >
                            <GripVertical className="h-3.5 w-3.5" />
                          </div>
                          {isCover && (
                            <span className="absolute bottom-1.5 left-1.5 rounded-full bg-[#111318] px-2 py-0.5 text-[10px] font-bold text-white">
                              PORTADA
                            </span>
                          )}
                        </div>
                        {!isCover && (
                          <button
                            type="button"
                            onClick={() => handleMakeCover(idx)}
                            className="flex w-full items-center justify-center gap-1 border-t border-[#E5E7EB] bg-white py-1.5 text-[11px] font-semibold text-[#111318] hover:bg-[#F4F5F7]"
                          >
                            <Star className="h-3 w-3" />
                            Hacer portada
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Add Controls: A) Upload multiple files + B) Add URL links one by one */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleUploadFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingFiles || gallery.length >= MAX_IMAGES}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#9CA3AF] bg-[#F9FAFB] px-3 text-xs font-semibold text-[#111318] hover:border-[#111318] hover:bg-[#F4F5F7] disabled:opacity-50"
                >
                  <Upload className="h-4 w-4" />
                  {uploadingFiles ? 'Cargando fotos...' : 'Subir imágenes (varias)'}
                </button>
              </div>
              <div className="flex gap-2 sm:col-span-7">
                <div className="relative min-w-0 flex-1">
                  <Link2 className="absolute left-3 top-3 h-4 w-4 text-[#9CA3AF]" />
                  <input
                    type="url"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddLink();
                      }
                    }}
                    placeholder="https://... pega un link de imagen"
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] pl-9 pr-3 font-mono-nums text-xs focus:border-[#111318] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddLink}
                  className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-[#111318] px-3.5 text-xs font-semibold text-white hover:bg-[#22242A] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar link
                </button>
              </div>
            </div>

            {galleryNote && (
              <p className="rounded-xl border border-[#FDE68A] bg-[#FEF3C7] px-3 py-2 text-[11px] font-medium text-[#92400E]">
                {galleryNote}
              </p>
            )}

            {/* Color de etiqueta (fallback si no hay foto) */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="text-[11px] font-semibold text-[#6B7280]">
                Color de etiqueta (si no hay foto):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TAG_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setTagColor(hex)}
                    aria-label={`Color ${hex}`}
                    className={`h-6 w-6 rounded-full border-2 transition-transform ${
                      tagColor === hex
                        ? 'scale-110 border-[#111318] ring-2 ring-[#E5E7EB]'
                        : 'border-white'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* 1. Información básica */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-2">
              <h3 className="font-display text-sm font-bold text-[#111318]">
                1. Información básica
              </h3>
              <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-[#F4F5F7] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setDisponible(true)}
                  className={`rounded-lg px-2.5 py-1 transition-colors ${
                    disponible ? 'bg-[#E6F7EE] text-[#0F7A4A]' : 'text-[#6B7280]'
                  }`}
                >
                  Disponible
                </button>
                <button
                  type="button"
                  onClick={() => setDisponible(false)}
                  className={`rounded-lg px-2.5 py-1 transition-colors ${
                    !disponible ? 'bg-white text-[#374151] shadow-sm' : 'text-[#6B7280]'
                  }`}
                >
                  No disponible
                </button>
              </div>
            </div>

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
                <SearchableCombobox
                  value={category}
                  options={categoryOptions}
                  primaryLabel="Categorías disponibles"
                  placeholder="Seleccionar categoría..."
                  searchPlaceholder="Buscar o escribir categoría..."
                  emptyLabel="No se encontraron categorías"
                  createBusy={inlineBusy}
                  onChange={(next) => {
                    setCategory(next);
                    setAddingAttrOpen(false);
                    const nextIsHogar = isHogarYCocinaCategory(next);
                    const nextIsMujer = isRopaDeMujerCategory(next);
                    const found = categories.find(
                      (c) => normalizeCategoryKey(c.name) === normalizeCategoryKey(next)
                    );
                    const subKey = normalizeCategoryKey(subcategory);
                    const existsInNext = (found?.subcategories || []).some(
                      (s) => normalizeCategoryKey(s) === subKey
                    );
                    if (nextIsHogar || nextIsMujer) {
                      if (!existsInNext) {
                        setSubcategory('');
                      }
                    } else {
                      const keepSub =
                        !subKey ||
                        subKey === normalizeCategoryKey('General') ||
                        existsInNext;
                      if (!keepSub) {
                        setSubcategory(found?.subcategories?.[0] || '');
                      }
                    }
                  }}
                  onCreate={createCategoryAndSelect}
                />
                {showNewCat && (
                  <div className="mt-2 flex gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleAddCategory();
                        }
                      }}
                      placeholder="Nueva categoría..."
                      className="h-8 flex-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs focus:border-[#111318] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={inlineBusy}
                      onClick={handleAddCategory}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#111318] px-3 text-[11px] font-semibold text-white disabled:opacity-60"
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
                <SearchableCombobox
                  value={isStrictSubcategoryList ? subcategory : subcategory || 'Sin subcategoría'}
                  options={availableSubcategories}
                  primaryLabel={category ? `Subcategorías de ${category}` : 'Subcategorías'}
                  secondaryLabel={isStrictSubcategoryList ? undefined : 'Otras opciones'}
                  secondaryOptions={isStrictSubcategoryList ? [] : ['General', 'Sin subcategoría']}
                  placeholder={isStrictSubcategoryList ? 'Seleccionar subcategoría...' : 'Sin subcategoría'}
                  searchPlaceholder="Buscar o escribir subcategoría..."
                  emptyLabel="No se encontraron subcategorías"
                  createBusy={inlineBusy}
                  onChange={(next) => {
                    const isNone =
                      normalizeCategoryKey(next) === normalizeCategoryKey('Sin subcategoría');
                    setSubcategory(isNone ? '' : next);
                    setAddingAttrOpen(false);
                  }}
                  onCreate={createSubcategoryAndSelect}
                />
                {showNewSub && (
                  <div className="mt-2 flex gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-2">
                    <input
                      type="text"
                      value={newSubName}
                      onChange={(e) => setNewSubName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleAddSubcategory();
                        }
                      }}
                      placeholder="Nueva subcategoría..."
                      className="h-8 flex-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs focus:border-[#111318] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={inlineBusy}
                      onClick={handleAddSubcategory}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#111318] px-3 text-[11px] font-semibold text-white disabled:opacity-60"
                    >
                      <Check className="h-3 w-3" />
                      Crear
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 2b. Atributos de filtro (Ropa de mujer / Hogar y cocina, vista compacta opcional) */}
          {(isRopaMujer || isHogarYCocina) && (() => {
            const hogarCatalog: TaxonomyAttribute[] = isHogarYCocina
              ? getHogarYCocinaAttributes(subcategory)
              : [];
            const activeKeys: string[] = isRopaMujer ? activeAttrKeys : activeHomeAttrKeys;
            const catalog: TaxonomyAttribute[] = isRopaMujer
              ? ROPA_DE_MUJER_FILTER_GROUPS
              : hogarCatalog;
            const availableGroupsToAdd = catalog.filter(
              (g) => !activeKeys.includes(g.key)
            );
            const subtitle = isHogarYCocina
              ? subcategory
                ? `Atributos para "${subcategory}". Solo se muestran los que agregues.`
                : 'Atributos de Hogar y cocina. Solo se muestran los que agregues.'
              : 'Solo se muestran los atributos que agregues a este producto.';
            return (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#111318]">
                      2b. Atributos de filtro (opcional)
                    </h3>
                    <p className="text-[11px] text-[#6B7280]">{subtitle}</p>
                  </div>
                  {availableGroupsToAdd.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setAddingAttrOpen((v) => !v)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-[#111318] bg-white px-3 text-[11px] font-semibold text-[#111318] transition-colors hover:bg-[#111318] hover:text-white whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Agregar atributo
                    </button>
                  )}
                </div>

                {/* Selector desplegable con búsqueda para elegir qué atributo agregar */}
                {addingAttrOpen && availableGroupsToAdd.length > 0 && (
                  <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#374151]">
                        Elige el atributo que deseas añadir
                      </label>
                      <button
                        type="button"
                        onClick={() => setAddingAttrOpen(false)}
                        aria-label="Cancelar"
                        className="rounded-md p-1 text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#111318]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <SearchableCombobox
                      value=""
                      options={availableGroupsToAdd.map((g) => g.label)}
                      primaryLabel="Atributos disponibles"
                      placeholder={
                        isHogarYCocina
                          ? 'Buscar atributo (ej. Color, Material, Forma)...'
                          : 'Buscar atributo (ej. Color, Material, Talla)...'
                      }
                      searchPlaceholder="Escribe para filtrar atributos..."
                      emptyLabel="No hay más atributos que coincidan"
                      onChange={(selectedLabel) => {
                        const found = availableGroupsToAdd.find(
                          (g) =>
                            normalizeCategoryKey(g.label) === normalizeCategoryKey(selectedLabel)
                        );
                        if (!found) return;
                        if (isRopaMujer) {
                          const typedKey = found.key as RopaDeMujerFilterKey;
                          setActiveAttrKeys((prev) =>
                            prev.includes(typedKey) ? prev : [...prev, typedKey]
                          );
                        } else {
                          setActiveHomeAttrKeys((prev) =>
                            prev.includes(found.key) ? prev : [...prev, found.key]
                          );
                        }
                        setAddingAttrOpen(false);
                      }}
                    />
                  </div>
                )}

                {/* Lista compacta de atributos agregados */}
                {activeKeys.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D1D5DB] bg-[#F9FAFB] px-4 py-3 text-center text-xs text-[#6B7280]">
                    {isHogarYCocina ? (
                      <>
                        Sin atributos agregados. Usa <strong className="text-[#111318]">+ Agregar atributo</strong> si deseas añadir color, material, forma, ocasión u otros detalles.
                      </>
                    ) : (
                      <>
                        Sin atributos agregados. Usa <strong className="text-[#111318]">+ Agregar atributo</strong> si deseas añadir color, talla, material, temporada u otros detalles.
                      </>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {activeKeys.map((attrKey) => {
                      const group: TaxonomyAttribute | undefined = isRopaMujer
                        ? ROPA_DE_MUJER_FILTER_GROUPS.find((g) => g.key === attrKey)
                        : hogarCatalog.find((g) => g.key === attrKey) ||
                          HOGAR_Y_COCINA_UNIFIED_ATTRIBUTES.find((g) => g.key === attrKey) || {
                            key: attrKey,
                            label: attrKey,
                            options: [],
                          };
                      if (!group) return null;
                      const val = isRopaMujer
                        ? womenAttrs[group.key as RopaDeMujerFilterKey] || ''
                        : homeAttrs[group.key] || '';
                      const helperText = isRopaMujer
                        ? group.key === 'talla'
                          ? 'Se sincroniza con las tallas del producto'
                          : group.key === 'color'
                          ? 'Se sincroniza con los colores del producto'
                          : 'Selecciona o escribe un valor'
                        : group.options.length === 0
                        ? 'Escribe un valor personalizado'
                        : 'Selecciona o escribe un valor';
                      return (
                        <div
                          key={group.key}
                          className="grid grid-cols-1 items-end gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 sm:grid-cols-12"
                        >
                          <div className="sm:col-span-4">
                            <span className="block text-xs font-semibold text-[#111318]">
                              {group.label}
                            </span>
                            <span className="text-[10px] text-[#6B7280]">{helperText}</span>
                          </div>
                          <div className="flex items-end gap-2 sm:col-span-8">
                            <div className="min-w-0 flex-1">
                              <SearchableCombobox
                                value={val}
                                options={group.options}
                                placeholder={
                                  group.options.length === 0
                                    ? `Escribir ${group.label.toLowerCase()}...`
                                    : `Elegir ${group.label.toLowerCase()}...`
                                }
                                searchPlaceholder={`Buscar o escribir ${group.label.toLowerCase()}...`}
                                emptyLabel={
                                  group.options.length === 0
                                    ? 'Escribe un valor personalizado'
                                    : 'Sin coincidencias'
                                }
                                onChange={(next) => {
                                  if (isRopaMujer) {
                                    setWomenAttrs((prev) => ({
                                      ...prev,
                                      [group.key as RopaDeMujerFilterKey]: next,
                                    }));
                                  } else {
                                    setHomeAttrs((prev) => ({
                                      ...prev,
                                      [group.key]: next,
                                    }));
                                  }
                                }}
                                onCreate={async (customVal) => {
                                  if (isRopaMujer) {
                                    setWomenAttrs((prev) => ({
                                      ...prev,
                                      [group.key as RopaDeMujerFilterKey]: customVal,
                                    }));
                                  } else {
                                    setHomeAttrs((prev) => ({
                                      ...prev,
                                      [group.key]: customVal,
                                    }));
                                  }
                                }}
                              />
                            </div>
                            <button
                              type="button"
                              title={`Quitar ${group.label}`}
                              aria-label={`Quitar ${group.label}`}
                              onClick={() => {
                                if (isRopaMujer) {
                                  const typedKey = group.key as RopaDeMujerFilterKey;
                                  setActiveAttrKeys((prev) => prev.filter((k) => k !== typedKey));
                                  setWomenAttrs((prev) => ({ ...prev, [typedKey]: '' }));
                                } else {
                                  setActiveHomeAttrKeys((prev) =>
                                    prev.filter((k) => k !== group.key)
                                  );
                                  setHomeAttrs((prev) => ({ ...prev, [group.key]: '' }));
                                }
                              }}
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#6B7280] transition-colors hover:border-[#FECACA] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })()}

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

          {/* 4. Proveedor (opcional) */}
          <section className="space-y-4">
            <h3 className="border-b border-[#F3F4F6] pb-2 font-display text-sm font-bold text-[#111318]">
              4. Proveedor (opcional)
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
              disabled={saving || uploadingFiles}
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
