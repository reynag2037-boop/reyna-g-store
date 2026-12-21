import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Zap,
  X,
  Bell,
  Truck,
  ChevronRight,
  MessageCircle,
} from 'lucide-react';
import { DEFAULT_STORE_SETTINGS, INITIAL_PRODUCTS } from './data/products';
import {
  HOGAR_Y_COCINA_CATEGORY_NAME,
  HOGAR_Y_COCINA_SUBCATEGORIES,
  ROPA_DE_MUJER_CATEGORY_NAME,
  ROPA_DE_MUJER_FILTER_GROUPS,
  ROPA_DE_MUJER_SUBCATEGORIES,
  SEED_CATEGORIES,
} from './data/adminSeed';
import {
  CartItem,
  Product,
  ProductColor,
  RopaDeMujerFilters,
  StoreSettings,
} from './types/store';
import { CategoryRecord } from './types/admin';
import { subscribeToProducts, subscribeToStoreSettings } from './services/storeFirestore';
import {
  isRopaDeMujerCategory,
  matchesRopaDeMujerSubcategory,
  mergeCategories,
  normalizeCategoryKey,
  subscribeToCategories,
} from './services/adminFirestore';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { AdminPortal } from './components/AdminPortal';
import { WomenFilterBar } from './components/WomenFilterBar';

const COLOR_FILTERS = [
  { label: 'Todos', match: '' },
  { label: 'Negro', match: 'negro', hex: '#18181B' },
  { label: 'Marfil / Blanco', match: 'marfil|blanco|crema', hex: '#F3EFE6' },
  { label: 'Rojo / Vino', match: 'rojo|vino|carmesí|rubí', hex: '#991B1B' },
  { label: 'Beige / Camel', match: 'beige|camel|arena|taupe', hex: '#C29B70' },
  { label: 'Azul', match: 'azul|denim', hex: '#3B5998' },
  { label: 'Verde', match: 'verde|salvia|oliva|esmeralda', hex: '#6B7A5A' },
  { label: 'Rosa', match: 'rosa', hex: '#D99BA5' },
];

function resolveGitHubPagesRedirect(): void {
  const params = new URLSearchParams(window.location.search);
  const p = params.get('p');
  if (p) {
    const cleanTarget = p.replace(/\/+$/, '') || '/';
    window.history.replaceState(null, '', cleanTarget);
  }
}

function checkIsAdminPath(): boolean {
  const cleanPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const cleanHash = window.location.hash.replace(/\/+$/, '').toLowerCase();
  return cleanPath === '/admin' || cleanPath.endsWith('/admin') || cleanHash === '#/admin';
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => {
    resolveGitHubPagesRedirect();
    return checkIsAdminPath();
  });

  // Real-time Firestore state (zero localStorage)
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [settingsRulesBlocked, setSettingsRulesBlocked] = useState(false);
  const [productsRulesBlocked, setProductsRulesBlocked] = useState(false);
  const firestoreRulesMissing = settingsRulesBlocked || productsRulesBlocked;
  const [cart, setCart] = useState<CartItem[]>([]);

  // Storefront UI state
  const [firestoreCategories, setFirestoreCategories] = useState<CategoryRecord[]>(SEED_CATEGORIES);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('Todo');
  const [activeSubcategory, setActiveSubcategory] = useState<string>('Ver todo');
  const [subcategorySearch, setSubcategorySearch] = useState<string>('');
  const [womenFilters, setWomenFilters] = useState<RopaDeMujerFilters>({});
  const [selectedSizeFilter, setSelectedSizeFilter] = useState<string>('Todas');
  const [selectedColorFilter, setSelectedColorFilter] = useState<string>('');
  const [priceRange, setPriceRange] = useState<'all' | 'under500' | '500to800' | 'over800'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'discount'>('featured');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [showcaseTab, setShowcaseTab] = useState<'bestsellers' | 'new'>('bestsellers');

  // Modals & Drawers
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Flash Sale Countdown
  const [flashSeconds, setFlashSeconds] = useState(4 * 3600 + 42 * 60 + 19);

  // Sync route changes (/admin & #/admin)
  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(checkIsAdminPath());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Subscribe to real-time Store Settings & Products in Firestore
  useEffect(() => {
    const unsubSettings = subscribeToStoreSettings((settings, blocked) => {
      setStoreSettings(settings);
      setSettingsRulesBlocked(Boolean(blocked));
    });
    const unsubProducts = subscribeToProducts((list, fromFirestore, blocked) => {
      setProductsRulesBlocked(Boolean(blocked));
      if (fromFirestore && list.length === 0 && !isAdminRoute) {
        // Keep storefront graceful until admin seeds or adds first product
        setProducts(INITIAL_PRODUCTS);
      } else {
        setProducts(list);
      }
    });
    const unsubCategories = subscribeToCategories((list) => {
      setFirestoreCategories(list);
    });
    return () => {
      unsubSettings();
      unsubProducts();
      unsubCategories();
    };
  }, [isAdminRoute]);

  const mergedStoreCategories = useMemo(
    () => mergeCategories(SEED_CATEGORIES, firestoreCategories, products),
    [firestoreCategories, products]
  );

  const storeCategoryNames = useMemo(
    () => ['Todo', ...mergedStoreCategories.map((c) => c.name)],
    [mergedStoreCategories]
  );

  const isHogarActive =
    normalizeCategoryKey(activeCategory) === normalizeCategoryKey(HOGAR_Y_COCINA_CATEGORY_NAME);
  const isRopaDeMujerActive = isRopaDeMujerCategory(activeCategory);
  const hasSubcategoryBar = isHogarActive || isRopaDeMujerActive;

  const activeCategorySubcategories = useMemo(() => {
    if (!hasSubcategoryBar) return [];
    const targetName = isHogarActive ? HOGAR_Y_COCINA_CATEGORY_NAME : ROPA_DE_MUJER_CATEGORY_NAME;
    const fallbackList = isHogarActive
      ? HOGAR_Y_COCINA_SUBCATEGORIES
      : ROPA_DE_MUJER_SUBCATEGORIES;
    const matched = mergedStoreCategories.find(
      (c) => normalizeCategoryKey(c.name) === normalizeCategoryKey(targetName)
    );
    const list = matched?.subcategories?.length ? matched.subcategories : fallbackList;
    const generalKey = normalizeCategoryKey('General');
    const noneKey = normalizeCategoryKey('Sin subcategoría');
    return list.filter((sub) => {
      const key = normalizeCategoryKey(sub);
      return key !== generalKey && key !== noneKey;
    });
  }, [hasSubcategoryBar, isHogarActive, mergedStoreCategories]);

  const visibleSubcategories = useMemo(() => {
    const q = normalizeCategoryKey(subcategorySearch);
    if (!q) return activeCategorySubcategories;
    return activeCategorySubcategories.filter((sub) => normalizeCategoryKey(sub).includes(q));
  }, [activeCategorySubcategories, subcategorySearch]);

  // Keep page <title> synced with storeName from Firebase
  useEffect(() => {
    document.title = `${storeSettings.storeName} — Tienda Online de Moda`;
  }, [storeSettings.storeName]);

  const navigateToStore = useCallback(() => {
    const basePath = window.location.pathname.replace(/\/admin\/?$/i, '/') || '/';
    window.history.pushState({}, '', basePath);
    if (window.location.hash) window.location.hash = '';
    setIsAdminRoute(false);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Flash Sale Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setFlashSeconds((prev) => (prev <= 1 ? 6 * 3600 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Cart Handlers
  const addToCart = (
    product: Product,
    size: string,
    color: ProductColor,
    openCartDrawer = false
  ) => {
    if (!product.inStock || product.stock <= 0) return;
    const key = `${product.id}-${size}-${color.name}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          price: product.price,
          oldPrice: product.oldPrice,
          size,
          color,
          quantity: 1,
          image: product.images[0],
          garmentType: product.garmentType,
        },
      ];
    });

    if (openCartDrawer) {
      setSelectedProduct(null);
      setIsCartOpen(true);
    } else {
      showToast(`Agregado: ${product.name} (${size})`);
    }
  };

  const handleQuickAdd = (product: Product, colorIdx: number) => {
    const color = product.colors[colorIdx] || product.colors[0];
    const defaultSize = product.sizes.includes('M') ? 'M' : product.sizes[0] || 'M';
    addToCart(product, defaultSize, color, false);
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const colorRegex = selectedColorFilter ? new RegExp(selectedColorFilter, 'i') : null;

    const list = products.filter((p) => {
      if (activeCategory !== 'Todo') {
        if (isRopaDeMujerActive) {
          if (!isRopaDeMujerCategory(p.category)) return false;
        } else if (normalizeCategoryKey(p.category) !== normalizeCategoryKey(activeCategory)) {
          return false;
        }
      }
      if (isHogarActive && activeSubcategory !== 'Ver todo') {
        if (normalizeCategoryKey(p.subcategory) !== normalizeCategoryKey(activeSubcategory)) {
          return false;
        }
      }
      if (isRopaDeMujerActive && activeSubcategory !== 'Ver todo') {
        if (!matchesRopaDeMujerSubcategory(p.subcategory, activeSubcategory)) {
          return false;
        }
      }
      if (isRopaDeMujerActive) {
        const matchesColorValue = (actual: string, wanted: string): boolean => {
          const actualKey = normalizeCategoryKey(actual);
          const wantedKey = normalizeCategoryKey(wanted);
          if (!actualKey || !wantedKey) return false;
          if (actualKey === wantedKey) return true;
          if (wantedKey.includes('/')) {
            return wantedKey
              .split('/')
              .map((part) => part.trim())
              .filter(Boolean)
              .some((part) => actualKey.includes(part));
          }
          return actualKey.includes(wantedKey);
        };

        for (const group of ROPA_DE_MUJER_FILTER_GROUPS) {
          const wanted = womenFilters[group.key];
          if (wanted) {
            const wantedKey = normalizeCategoryKey(wanted);
            if (group.key === 'talla') {
              const directMatch =
                normalizeCategoryKey(p.talla || '') === wantedKey;
              const variantMatch =
                Array.isArray(p.sizes) &&
                p.sizes.some((sz) => normalizeCategoryKey(sz) === wantedKey);
              if (!directMatch && !variantMatch) {
                return false;
              }
            } else if (group.key === 'color') {
              const directMatch = matchesColorValue(p.color || '', wanted);
              const variantMatch =
                Array.isArray(p.colors) &&
                p.colors.some((c) => matchesColorValue(c.name || '', wanted));
              if (!directMatch && !variantMatch) {
                return false;
              }
            } else {
              const actual = p[group.key] || '';
              if (normalizeCategoryKey(actual) !== wantedKey) {
                return false;
              }
            }
          }
        }
        if (womenFilters.minRating && (Number(p.rating) || 0) < womenFilters.minRating) {
          return false;
        }
      }
      if (
        selectedSizeFilter !== 'Todas' &&
        !p.sizes.some((sz) => normalizeCategoryKey(sz) === normalizeCategoryKey(selectedSizeFilter)) &&
        normalizeCategoryKey(p.talla || '') !== normalizeCategoryKey(selectedSizeFilter)
      ) {
        return false;
      }
      if (
        colorRegex &&
        !colorRegex.test(p.color || '') &&
        !p.colors.some((c) => colorRegex.test(c.name))
      ) {
        return false;
      }
      if (priceRange === 'under500' && p.price > 500) return false;
      if (priceRange === '500to800' && (p.price < 500 || p.price > 800)) return false;
      if (priceRange === 'over800' && p.price <= 800) return false;
      if (q) {
        const hay = `${p.name} ${p.description} ${p.category} ${p.subcategory} ${p.sku} ${p.color || ''} ${(p.colors || []).map((c) => c.name).join(' ')} ${p.material || ''} ${p.talla || ''} ${p.temporada || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'discount') return [...list].sort((a, b) => b.discount - a.discount);
    return list;
  }, [
    products,
    activeCategory,
    isHogarActive,
    isRopaDeMujerActive,
    activeSubcategory,
    womenFilters,
    selectedSizeFilter,
    selectedColorFilter,
    priceRange,
    searchQuery,
    sortBy,
  ]);

  const flashProducts = useMemo(
    () => products.filter((p) => p.isFlashSale).slice(0, 4),
    [products]
  );

  const showcaseProducts = useMemo(() => {
    if (showcaseTab === 'bestsellers') {
      return products.filter((p) => p.isBestSeller).slice(0, 8);
    }
    return products.filter((p) => p.isNew).slice(0, 8);
  }, [products, showcaseTab]);

  // --- Private /admin Route ---
  if (isAdminRoute) {
    return (
      <AdminPortal
        products={products}
        storeSettings={storeSettings}
        firestoreRulesMissing={firestoreRulesMissing}
        onBackToStore={navigateToStore}
      />
    );
  }

  // --- Public Customer Storefront (Zero admin buttons, links, or login) ---
  const totalCartItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const hasWomenAttrFilters =
    Boolean(womenFilters.minRating) ||
    ROPA_DE_MUJER_FILTER_GROUPS.some((g) => Boolean(womenFilters[g.key]));

  const hasActiveFilters =
    activeCategory !== 'Todo' ||
    activeSubcategory !== 'Ver todo' ||
    hasWomenAttrFilters ||
    selectedSizeFilter !== 'Todas' ||
    selectedColorFilter !== '' ||
    priceRange !== 'all' ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setActiveCategory('Todo');
    setActiveSubcategory('Ver todo');
    setSubcategorySearch('');
    setWomenFilters({});
    setSelectedSizeFilter('Todas');
    setSelectedColorFilter('');
    setPriceRange('all');
    setSearchQuery('');
    setSortBy('featured');
  };

  const flashH = String(Math.floor(flashSeconds / 3600)).padStart(2, '0');
  const flashM = String(Math.floor((flashSeconds % 3600) / 60)).padStart(2, '0');
  const flashS = String(flashSeconds % 60).padStart(2, '0');
  const cleanWhatsapp = (storeSettings.whatsappNumber || '').replace(/\D/g, '');

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Slim Black Top Promo Bar */}
      <div
        className="px-4 py-2 text-center text-[11px] font-semibold tracking-wider text-white sm:text-xs"
        style={{ backgroundColor: storeSettings.primaryColor }}
      >
        <span>{storeSettings.promoBarText}</span>
      </div>

      {/* Main Sticky Header — Customer Only */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:gap-6 sm:px-6">
          <button
            type="button"
            onClick={resetFilters}
            className="font-display text-2xl font-extrabold tracking-[0.16em] text-black whitespace-nowrap shrink-0 sm:text-[26px]"
          >
            {storeSettings.storeName}
          </button>

          {/* Centered Large Search Bar (Desktop) */}
          <div className="hidden flex-1 justify-center md:flex">
            <div className="flex w-full max-w-xl items-center border-[1.5px] border-black bg-zinc-50 focus-within:bg-white">
              <Search className="ml-3 h-4 w-4 shrink-0 text-zinc-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar vestidos, blusas, pantalones, conjuntos, zapatos..."
                className="h-10 w-full bg-transparent px-3 text-sm text-zinc-900 placeholder:text-zinc-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="px-2 text-zinc-400 hover:text-black"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="h-10 px-5 text-xs font-bold tracking-wider text-white whitespace-nowrap"
                style={{ backgroundColor: storeSettings.primaryColor }}
              >
                Buscar
              </button>
            </div>
          </div>

          {/* Right Action: Shopping Bag Only */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Abrir bolsa de compras"
              className="relative flex h-10 items-center gap-2 px-4 text-xs font-bold text-white whitespace-nowrap"
              style={{ backgroundColor: storeSettings.primaryColor }}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Bolsa</span>
              <span
                className="px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums"
                style={{ backgroundColor: storeSettings.accentColor }}
              >
                {totalCartItems}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="border-t border-zinc-100 px-4 py-2 md:hidden">
          <div className="flex items-center border border-zinc-900 bg-zinc-50">
            <Search className="ml-2.5 h-4 w-4 shrink-0 text-zinc-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar vestidos, blusas, conjuntos..."
              className="h-9 w-full bg-transparent px-2.5 text-sm focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-2 text-zinc-500"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Category Navigation Strip */}
        <nav aria-label={`Categorías ${storeSettings.storeName}`} className="border-t border-zinc-100 bg-white">
          <div className="scrollbar-none mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-4 py-2.5 sm:px-6">
            {storeCategoryNames.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setActiveSubcategory('Ver todo');
                  setSubcategorySearch('');
                  if (!isRopaDeMujerCategory(cat)) {
                    setWomenFilters({});
                  }
                  document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`border-b-2 pb-1 text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                  normalizeCategoryKey(activeCategory) === normalizeCategoryKey(cat)
                    ? 'border-black text-black'
                    : 'border-transparent text-zinc-500 hover:text-black'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </nav>
      </header>

      {/* Main Storefront */}
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6">
        {!hasActiveFilters && (
          <section aria-label="Promociones principales" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Main Campaign Banner */}
            <div className="relative overflow-hidden bg-zinc-900 lg:col-span-8">
              <div className="aspect-[16/9] w-full">
                <img
                  src={storeSettings.bannerImage}
                  alt={storeSettings.bannerTitle}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
              <div className="absolute inset-0 flex flex-col justify-center p-6 sm:p-10">
                <span
                  className="w-fit px-3 py-1 text-xs font-extrabold tracking-widest text-white"
                  style={{ backgroundColor: storeSettings.accentColor }}
                >
                  {storeSettings.bannerBadge}
                </span>
                <h1 className="mt-3 max-w-md font-display text-3xl font-extrabold leading-tight text-white text-balance sm:text-5xl">
                  {storeSettings.bannerTitle}
                </h1>
                <p className="mt-2 max-w-sm text-xs text-zinc-200 sm:text-sm">
                  {storeSettings.bannerSubtitle}
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSortBy('discount');
                      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 bg-white px-5 py-3 text-xs font-extrabold tracking-wider text-black hover:bg-zinc-200"
                  >
                    VER OFERTAS
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Side Banner: ENVÍO GRATIS */}
            <div
              className="flex flex-col justify-between p-6 text-white lg:col-span-4 sm:p-8"
              style={{ backgroundColor: storeSettings.primaryColor }}
            >
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-bold tracking-widest text-red-300">
                  <Truck className="h-4 w-4" />
                  BENEFICIO EXCLUSIVO
                </div>
                <h2 className="mt-3 font-display text-3xl font-extrabold leading-none sm:text-4xl">
                  ENVÍO GRATIS
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                  En todos tus pedidos mayores a{' '}
                  <strong className="text-white">
                    ${storeSettings.freeShippingThreshold.toLocaleString('es-MX')} MXN
                  </strong>
                  . Entrega rápida en todo México.
                </p>
              </div>

              <div className="mt-6 border-t border-white/15 pt-5">
                <p className="text-xs text-zinc-300">Cupón activo de bienvenida:</p>
                <div className="mt-2 flex items-center justify-between border border-dashed border-white/35 px-3.5 py-2.5">
                  <span className="font-mono-nums text-base font-bold tracking-widest text-white">
                    REYNA20
                  </span>
                  <span className="text-xs font-bold text-red-300">-20% EXTRA</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="mt-4 w-full py-3 text-xs font-extrabold tracking-wider text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: storeSettings.accentColor }}
                >
                  IR A MI BOLSA
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Ofertas Flash Section */}
        {!hasActiveFilters && flashProducts.length > 0 && (
          <section className="mt-10" aria-label="Ofertas Flash">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <Zap
                    className="h-5 w-5"
                    style={{ color: storeSettings.accentColor, fill: storeSettings.accentColor }}
                  />
                  <h2 className="font-display text-xl font-extrabold tracking-tight sm:text-2xl">
                    Ofertas Flash
                  </h2>
                </div>
                <div className="flex items-center gap-1 font-mono-nums text-xs font-bold">
                  <span className="text-zinc-500">Termina en</span>
                  <span className="bg-black px-1.5 py-1 text-white">{flashH}</span>
                  <span>:</span>
                  <span className="bg-black px-1.5 py-1 text-white">{flashM}</span>
                  <span>:</span>
                  <span
                    className="px-1.5 py-1 text-white"
                    style={{ backgroundColor: storeSettings.accentColor }}
                  >
                    {flashS}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSortBy('discount');
                  document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="text-xs font-bold text-zinc-700 hover:text-black hover:underline"
              >
                Ver todas las ofertas →
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
              {flashProducts.map((prod) => (
                <ProductCard
                  key={`flash-${prod.id}`}
                  product={prod}
                  accentColor={storeSettings.accentColor}
                  onSelect={setSelectedProduct}
                  onQuickAdd={handleQuickAdd}
                />
              ))}
            </div>
          </section>
        )}

        {/* Más Vendidos & Novedades Section */}
        {!hasActiveFilters && showcaseProducts.length > 0 && (
          <section className="mt-12" aria-label="Más Vendidos y Novedades">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-3">
              <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => setShowcaseTab('bestsellers')}
                  className={`font-display text-lg font-extrabold tracking-tight transition-colors sm:text-2xl ${
                    showcaseTab === 'bestsellers'
                      ? 'text-black underline decoration-2 underline-offset-8'
                      : 'text-zinc-400 hover:text-zinc-700'
                  }`}
                >
                  Más Vendidos
                </button>
                <button
                  type="button"
                  onClick={() => setShowcaseTab('new')}
                  className={`font-display text-lg font-extrabold tracking-tight transition-colors sm:text-2xl ${
                    showcaseTab === 'new'
                      ? 'text-black underline decoration-2 underline-offset-8'
                      : 'text-zinc-400 hover:text-zinc-700'
                  }`}
                >
                  Novedades
                </button>
              </div>
              <span className="text-xs text-zinc-500">
                {showcaseTab === 'bestsellers'
                  ? `Favoritos verificados por clientas ${storeSettings.storeName}`
                  : 'Recién llegados de temporada'}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
              {showcaseProducts.map((prod) => (
                <ProductCard
                  key={`show-${showcaseTab}-${prod.id}`}
                  product={prod}
                  accentColor={storeSettings.accentColor}
                  onSelect={setSelectedProduct}
                  onQuickAdd={handleQuickAdd}
                />
              ))}
            </div>
          </section>
        )}

        {/* Full Catalog + Interactive Filter Controls */}
        <section id="catalogo" className="mt-12 scroll-mt-32" aria-label="Catálogo completo">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
            <div>
              <h2 className="font-display text-xl font-extrabold tracking-tight sm:text-2xl">
                {activeCategory === 'Todo'
                  ? `Todo el Catálogo ${storeSettings.storeName}`
                  : hasSubcategoryBar && activeSubcategory !== 'Ver todo'
                  ? `${activeCategory} · ${activeSubcategory}`
                  : `Colección ${activeCategory}`}
              </h2>
              <p className="text-xs text-zinc-500 tabular-nums">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'producto' : 'productos'} disponibles
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFiltersMobile((v) => !v)}
                className="flex h-9 items-center gap-1.5 border border-zinc-300 px-3 text-xs font-bold text-zinc-800 hover:border-black md:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filtros
              </button>

              <select
                aria-label="Ordenar productos"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="h-9 border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800 focus:border-black focus:outline-none"
              >
                <option value="featured">Ordenar: Destacados</option>
                <option value="price-asc">Precio: Menor a Mayor</option>
                <option value="price-desc">Precio: Mayor a Menor</option>
                <option value="discount">Mayor Descuento</option>
              </select>
            </div>
          </div>

          {/* Subcategory Filter Bar (Hogar y cocina & Ropa de mujer) */}
          {hasSubcategoryBar && (
            <div className="mt-4 border border-zinc-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                  Subcategorías de {isHogarActive ? HOGAR_Y_COCINA_CATEGORY_NAME : ROPA_DE_MUJER_CATEGORY_NAME}
                </span>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                  <input
                    type="search"
                    value={subcategorySearch}
                    onChange={(e) => setSubcategorySearch(e.target.value)}
                    placeholder="Buscar subcategoría..."
                    className="h-8 w-full border border-zinc-300 bg-zinc-50 pl-8 pr-7 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-black focus:bg-white focus:outline-none"
                  />
                  {subcategorySearch && (
                    <button
                      type="button"
                      onClick={() => setSubcategorySearch('')}
                      aria-label="Limpiar búsqueda de subcategoría"
                      className="absolute right-2 top-2 text-zinc-400 hover:text-black"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-3 flex max-h-48 flex-wrap gap-1.5 overflow-y-auto pr-1 sm:max-h-none">
                <button
                  type="button"
                  onClick={() => setActiveSubcategory('Ver todo')}
                  className={`h-8 border px-3 text-xs font-bold transition-colors whitespace-nowrap ${
                    activeSubcategory === 'Ver todo'
                      ? 'border-black bg-black text-white'
                      : 'border-zinc-300 bg-white text-zinc-800 hover:border-black'
                  }`}
                >
                  Ver todo
                </button>
                {visibleSubcategories.map((sub) => {
                  const isActive =
                    normalizeCategoryKey(activeSubcategory) === normalizeCategoryKey(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setActiveSubcategory(sub)}
                      className={`h-8 border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'border-black bg-black font-bold text-white'
                          : 'border-zinc-300 bg-zinc-50 text-zinc-700 hover:border-black hover:bg-white'
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
                {visibleSubcategories.length === 0 && (
                  <p className="py-1.5 text-xs text-zinc-500">
                    No hay subcategorías que coincidan con &quot;{subcategorySearch}&quot;.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Temu-style Horizontal Filter Bar for "Ropa de mujer" */}
          {isRopaDeMujerActive && (
            <WomenFilterBar
              filters={womenFilters}
              resultCount={filteredProducts.length}
              onChange={setWomenFilters}
              onReset={() => setWomenFilters({})}
            />
          )}

          {/* Filter Toolbar */}
          <div
            className={`mt-4 border border-zinc-200 bg-zinc-50 p-4 ${
              showFiltersMobile ? 'block' : 'hidden md:block'
            }`}
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-center">
              <div className="md:col-span-4">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Talla
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {['Todas', 'XS', 'S', 'M', 'L', 'XL'].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSizeFilter(sz)}
                      className={`h-8 border px-2.5 text-xs font-bold transition-colors ${
                        selectedSizeFilter === sz
                          ? 'border-black bg-black text-white'
                          : 'border-zinc-300 bg-white text-zinc-700 hover:border-black'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Color
                </span>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {COLOR_FILTERS.map((cf) => (
                    <button
                      key={cf.label}
                      type="button"
                      onClick={() => setSelectedColorFilter(cf.match)}
                      title={cf.label}
                      className={`flex h-8 items-center gap-1.5 border px-2.5 text-xs font-medium transition-colors ${
                        selectedColorFilter === cf.match
                          ? 'border-black bg-black text-white'
                          : 'border-zinc-300 bg-white text-zinc-700 hover:border-black'
                      }`}
                    >
                      {cf.hex && (
                        <span
                          className="h-3 w-3 rounded-full border border-zinc-300"
                          style={{ backgroundColor: cf.hex }}
                        />
                      )}
                      <span>{cf.label.split(' / ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-3">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Precio
                </span>
                <select
                  aria-label="Filtrar por precio"
                  value={priceRange}
                  onChange={(e) => setPriceRange(e.target.value as typeof priceRange)}
                  className="mt-1.5 h-8 w-full border border-zinc-300 bg-white px-2.5 text-xs font-semibold text-zinc-800 focus:border-black focus:outline-none"
                >
                  <option value="all">Todos los precios</option>
                  <option value="under500">Hasta $500 MXN</option>
                  <option value="500to800">$500 – $800 MXN</option>
                  <option value="over800">Más de $800 MXN</option>
                </select>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="mt-3 flex justify-end border-t border-zinc-200 pt-2.5">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-bold hover:underline"
                  style={{ color: storeSettings.accentColor }}
                >
                  Limpiar todos los filtros
                </button>
              </div>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="mt-8 border border-dashed border-zinc-300 py-14 text-center">
              <p className="font-display text-lg font-bold text-zinc-900">
                No encontramos productos con esos filtros
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Prueba cambiando la subcategoría, búsqueda u otro filtro.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 bg-black px-5 py-2.5 text-xs font-bold text-white"
              >
                Ver todo el catálogo
              </button>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  accentColor={storeSettings.accentColor}
                  onSelect={setSelectedProduct}
                  onQuickAdd={handleQuickAdd}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Clean Minimal Brand Footer — Customer Only */}
      <footer className="border-t border-zinc-200 bg-zinc-50 py-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-display text-xl font-extrabold tracking-[0.18em] text-black">
              {storeSettings.storeName}
            </p>
            <p className="mt-1 text-xs text-zinc-600">
              Moda contemporánea de marca propia · Envíos gratis desde $
              {storeSettings.freeShippingThreshold.toLocaleString('es-MX')} MXN · Cupones: REYNA20, FLASH10
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-zinc-700">
            <button type="button" onClick={() => setIsCartOpen(true)} className="hover:text-black hover:underline">
              Mi Bolsa ({totalCartItems})
            </button>
            <button type="button" onClick={resetFilters} className="hover:text-black hover:underline">
              Catálogo Completo
            </button>
            {cleanWhatsapp && (
              <a
                href={`https://wa.me/${cleanWhatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Atención WhatsApp
              </a>
            )}
          </div>
        </div>
      </footer>

      {toastMessage && (
        <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 bg-black px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          <Bell className="h-3.5 w-3.5 text-red-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        storeSettings={storeSettings}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
      />
    </div>
  );
}
