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
} from 'lucide-react';
import {
  HERO_BANNER_IMAGE,
  INITIAL_PRODUCTS,
  FREE_SHIPPING_THRESHOLD,
} from './data/products';
import { CartItem, Product, ProductColor, StoreCategory, SyncAlert } from './types/store';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { AdminPortal } from './components/AdminPortal';

const STORAGE_PRODUCTS_KEY = 'reynag_products_v1';
const STORAGE_CART_KEY = 'reynag_cart_v1';
const STORAGE_ALERTS_KEY = 'reynag_sync_alerts_v1';
const THREE_HOURS_SEC = 3 * 60 * 60;

const CATEGORIES: Array<'Todo' | StoreCategory> = [
  'Todo',
  'Mujer',
  'Hombre',
  'Niños',
  'Zapatos',
  'Accesorios',
];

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

export default function App() {
  // Catalog state persisted in localStorage
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PRODUCTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to initial catalog
    }
    return INITIAL_PRODUCTS;
  });

  // Cart state persisted in localStorage
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CART_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Supplier sync alerts persisted
  const [syncAlerts, setSyncAlerts] = useState<SyncAlert[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ALERTS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  // UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'Todo' | StoreCategory>('Todo');
  const [selectedSizeFilter, setSelectedSizeFilter] = useState<string>('Todas');
  const [selectedColorFilter, setSelectedColorFilter] = useState<string>('');
  const [priceRange, setPriceRange] = useState<'all' | 'under500' | '500to800' | 'over800'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'discount'>('featured');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [showcaseTab, setShowcaseTab] = useState<'bestsellers' | 'new'>('bestsellers');

  // Private /admin route detection (SPA routing)
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [adminAuthToken, setAdminAuthToken] = useState<string | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  const navigateToStorefront = useCallback(() => {
    window.history.pushState({}, '', '/');
    setPathname('/');
    setAdminAuthToken(null);
  }, []);

  // Modals & Drawers
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Flash Sale Countdown (starts at 04h 42m 19s)
  const [flashSeconds, setFlashSeconds] = useState(4 * 3600 + 42 * 60 + 19);

  // 3-Hour Auto Supplier Sync Countdown (active only inside authenticated /admin)
  const [secondsToNextSync, setSecondsToNextSync] = useState(THREE_HOURS_SEC);
  const [syncing, setSyncing] = useState(false);

  // Persist changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRODUCTS_KEY, JSON.stringify(products));
    } catch {
      // ignore quota errors
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(syncAlerts));
    } catch {
      // ignore
    }
  }, [syncAlerts]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  // Flash Sale Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setFlashSeconds((prev) => (prev <= 1 ? 6 * 3600 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Run supplier link verification against server (requires authenticated admin Bearer token)
  const runSupplierSync = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride ?? adminAuthToken;
      if (!token) return;

      const linked = products.filter((p) => p.supplierMeta?.autoSyncEnabled);
      if (linked.length === 0) {
        setSecondsToNextSync(THREE_HOURS_SEC);
        return;
      }

      setSyncing(true);
      try {
        const resp = await fetch('/api/sync-supplier-links', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            items: linked.map((p) => ({
              id: p.id,
              supplierUrl: p.supplierMeta!.sourceUrl,
              supplierBasePrice: p.supplierMeta!.supplierBasePrice,
              inStock: p.inStock,
            })),
          }),
        });

        if (resp.ok) {
          const data = await resp.json();
          const updates: Array<{
            id: string;
            checked: boolean;
            changed: boolean;
            newSupplierPrice?: number;
            newInStock?: boolean;
          }> = data.updates || [];

          const newAlerts: SyncAlert[] = [];
          setProducts((prev) =>
            prev.map((prod) => {
              const upd = updates.find((u) => u.id === prod.id);
              if (!upd || !upd.checked || !prod.supplierMeta) return prod;

              const nextBase = upd.newSupplierPrice ?? prod.supplierMeta.supplierBasePrice;
              const nextStock = upd.newInStock ?? prod.inStock;
              const nextStorePrice = Math.round(nextBase * (1 + prod.supplierMeta.profitMarginPct / 100));

              if (upd.changed) {
                const msgs: string[] = [];
                if (nextBase !== prod.supplierMeta.supplierBasePrice) {
                  msgs.push(
                    `Precio proveedor $${prod.supplierMeta.supplierBasePrice} → $${nextBase} (Tienda: $${nextStorePrice})`
                  );
                }
                if (nextStock !== prod.inStock) {
                  msgs.push(nextStock ? 'Stock repuesto' : 'Marcado como Agotado');
                }
                newAlerts.push({
                  id: `al-${Date.now()}-${prod.id}`,
                  productId: prod.id,
                  productName: prod.name,
                  timestamp: new Date().toISOString(),
                  type: nextStock !== prod.inStock ? 'stock' : 'price',
                  message: msgs.join(' · '),
                });
              }

              return {
                ...prod,
                price: nextStorePrice,
                oldPrice:
                  prod.discount > 0
                    ? Math.round(nextStorePrice / (1 - prod.discount / 100))
                    : nextStorePrice,
                inStock: nextStock,
                supplierMeta: {
                  ...prod.supplierMeta,
                  supplierBasePrice: nextBase,
                  lastCheckedAt: new Date().toISOString(),
                },
              };
            })
          );

          if (newAlerts.length > 0) {
            setSyncAlerts((prev) => [...newAlerts, ...prev].slice(0, 30));
            showToast(`Aviso Proveedor: ${newAlerts.length} producto(s) actualizados automáticamente.`);
          } else {
            showToast('Sincronización completada: todos los links están al día.');
          }
        }
      } catch {
        showToast('No se pudo conectar al verificador de enlaces.');
      } finally {
        setSyncing(false);
        setSecondsToNextSync(THREE_HOURS_SEC);
      }
    },
    [adminAuthToken, products, showToast]
  );

  // 3-Hour Auto Sync Countdown Timer (only runs when authenticated inside /admin)
  useEffect(() => {
    if (!isAdminRoute || !adminAuthToken) return;
    const interval = setInterval(() => {
      setSecondsToNextSync((prev) => {
        if (prev <= 1) {
          runSupplierSync();
          return THREE_HOURS_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isAdminRoute, adminAuthToken, runSupplierSync]);

  const handleSimulateSupplierChange = (productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target || !target.supplierMeta) return;

    const oldCost = target.supplierMeta.supplierBasePrice;
    const newCost = Math.round(oldCost * 1.15);
    const newStorePrice = Math.round(newCost * (1 + target.supplierMeta.profitMarginPct / 100));
    const toggleStock = target.inStock; // keep in stock or flip every 2nd click

    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId && p.supplierMeta
          ? {
              ...p,
              price: newStorePrice,
              oldPrice:
                p.discount > 0 ? Math.round(newStorePrice / (1 - p.discount / 100)) : newStorePrice,
              inStock: toggleStock,
              supplierMeta: {
                ...p.supplierMeta,
                supplierBasePrice: newCost,
                lastCheckedAt: new Date().toISOString(),
              },
            }
          : p
      )
    );

    const alertItem: SyncAlert = {
      id: `sim-${Date.now()}`,
      productId: target.id,
      productName: target.name,
      timestamp: new Date().toISOString(),
      type: 'price',
      message: `Proveedor cambió costo $${oldCost} → $${newCost}. Precio REYNA G actualizado a $${newStorePrice} (+${target.supplierMeta.profitMarginPct}%).`,
    };
    setSyncAlerts((prev) => [alertItem, ...prev].slice(0, 30));
    showToast(`Actualización automática: ${target.name} ahora en $${newStorePrice} MXN`);
  };

  // Cart Handlers
  const addToCart = (
    product: Product,
    size: string,
    color: ProductColor,
    openCartDrawer = false
  ) => {
    if (!product.inStock) return;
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
      if (activeCategory !== 'Todo' && p.category !== activeCategory) return false;
      if (selectedSizeFilter !== 'Todas' && !p.sizes.includes(selectedSizeFilter)) return false;
      if (colorRegex && !p.colors.some((c) => colorRegex.test(c.name))) return false;
      if (priceRange === 'under500' && p.price > 500) return false;
      if (priceRange === '500to800' && (p.price < 500 || p.price > 800)) return false;
      if (priceRange === 'over800' && p.price <= 800) return false;
      if (q) {
        const hay = `${p.name} ${p.description} ${p.category} ${p.subcategory} ${p.sku}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'discount') return [...list].sort((a, b) => b.discount - a.discount);
    return list;
  }, [products, activeCategory, selectedSizeFilter, selectedColorFilter, priceRange, searchQuery, sortBy]);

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

  const totalCartItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const hasActiveFilters =
    activeCategory !== 'Todo' ||
    selectedSizeFilter !== 'Todas' ||
    selectedColorFilter !== '' ||
    priceRange !== 'all' ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setActiveCategory('Todo');
    setSelectedSizeFilter('Todas');
    setSelectedColorFilter('');
    setPriceRange('all');
    setSearchQuery('');
    setSortBy('featured');
  };

  const flashH = String(Math.floor(flashSeconds / 3600)).padStart(2, '0');
  const flashM = String(Math.floor((flashSeconds % 3600) / 60)).padStart(2, '0');
  const flashS = String(flashSeconds % 60).padStart(2, '0');

  // Render Private Admin Portal exclusively when accessed via /admin
  if (isAdminRoute) {
    return (
      <>
        <AdminPortal
          products={products}
          onPublishProduct={(newProd) => {
            setProducts((prev) => [newProd, ...prev]);
            showToast(`Publicado en REYNA G: ${newProd.name}`);
          }}
          onUpdateProduct={(updatedProd) => {
            setProducts((prev) =>
              prev.map((p) => (p.id === updatedProd.id ? updatedProd : p))
            );
            showToast(`Actualizado: ${updatedProd.name}`);
          }}
          onDeleteProduct={(id) => {
            setProducts((prev) => prev.filter((p) => p.id !== id));
            showToast('Producto eliminado del catálogo.');
          }}
          onManualSyncNow={runSupplierSync}
          onSimulateSupplierChange={handleSimulateSupplierChange}
          onAuthTokenChange={setAdminAuthToken}
          onNavigateStorefront={navigateToStorefront}
          syncing={syncing}
          secondsToNextSync={secondsToNextSync}
          syncAlerts={syncAlerts}
        />

        {toastMessage && (
          <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 bg-black px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
            <Bell className="h-3.5 w-3.5 text-red-400" />
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Slim Black Top Promo Bar */}
      <div className="bg-black px-4 py-2 text-center text-[11px] font-semibold tracking-wider text-white sm:text-xs">
        <span>ENVÍO GRATIS EN PEDIDOS DESDE ${FREE_SHIPPING_THRESHOLD.toLocaleString('es-MX')} MXN</span>
        <span className="mx-2 text-zinc-500" aria-hidden="true">|</span>
        <span className="text-red-400">CUPÓN: REYNA20 (-20%)</span>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:gap-6 sm:px-6">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={resetFilters}
            className="font-display text-2xl font-extrabold tracking-[0.16em] text-black whitespace-nowrap shrink-0 sm:text-[26px]"
          >
            REYNA G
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
                className="h-10 bg-black px-5 text-xs font-bold tracking-wider text-white hover:bg-zinc-800 whitespace-nowrap"
              >
                Buscar
              </button>
            </div>
          </div>

          {/* Right Action Controls (Public Storefront Only) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Abrir bolsa de compras"
              className="relative flex h-10 items-center gap-2 bg-black px-3.5 text-xs font-bold text-white hover:bg-zinc-800 whitespace-nowrap"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Bolsa</span>
              <span className="bg-[#E60023] px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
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
        <nav
          aria-label="Categorías REYNA G"
          className="border-t border-zinc-100 bg-white"
        >
          <div className="scrollbar-none mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-4 py-2.5 sm:px-6">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`border-b-2 pb-1 text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                  activeCategory === cat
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
        {/* Hero & Promo Banners Grid */}
        {!hasActiveFilters && (
          <section aria-label="Promociones principales" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Main Campaign Banner: OFERTA -50% */}
            <div className="relative overflow-hidden bg-zinc-900 lg:col-span-8">
              <div className="aspect-[16/9] w-full">
                <img
                  src={HERO_BANNER_IMAGE}
                  alt="Nueva Colección REYNA G Oferta -50%"
                  className="h-full w-full object-cover object-center"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
              <div className="absolute inset-0 flex flex-col justify-center p-6 sm:p-10">
                <span className="w-fit bg-[#E60023] px-3 py-1 text-xs font-extrabold tracking-widest text-white">
                  OFERTA -50%
                </span>
                <h1 className="mt-3 max-w-md font-display text-3xl font-extrabold leading-tight text-white text-balance sm:text-5xl">
                  Colección Oficial REYNA G
                </h1>
                <p className="mt-2 max-w-sm text-xs text-zinc-200 sm:text-sm">
                  Vestidos satinados, conjuntos sastre y calzado de temporada diseñados para destacar todos los días.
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
                    VER OFERTAS -50%
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Side Banner: ENVÍO GRATIS */}
            <div className="flex flex-col justify-between bg-black p-6 text-white lg:col-span-4 sm:p-8">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-bold tracking-widest text-red-400">
                  <Truck className="h-4 w-4" />
                  BENEFICIO EXCLUSIVO
                </div>
                <h2 className="mt-3 font-display text-3xl font-extrabold leading-none sm:text-4xl">
                  ENVÍO GRATIS
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                  En todos tus pedidos mayores a{' '}
                  <strong className="text-white">$1,500 MXN</strong>. Entrega rápida en todo México.
                </p>
              </div>

              <div className="mt-6 border-t border-zinc-800 pt-5">
                <p className="text-xs text-zinc-400">Cupón activo de bienvenida:</p>
                <div className="mt-2 flex items-center justify-between border border-dashed border-zinc-600 px-3.5 py-2.5">
                  <span className="font-mono-nums text-base font-bold tracking-widest text-white">
                    REYNA20
                  </span>
                  <span className="text-xs font-bold text-red-400">-20% EXTRA</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="mt-4 w-full bg-[#E60023] py-3 text-xs font-extrabold tracking-wider text-white hover:bg-red-700"
                >
                  IR A MI BOLSA
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Ofertas Flash Section with Live Countdown */}
        {!hasActiveFilters && (
          <section className="mt-10" aria-label="Ofertas Flash">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <Zap className="h-5 w-5 fill-[#E60023] text-[#E60023]" />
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
                  <span className="bg-[#E60023] px-1.5 py-1 text-white">{flashS}</span>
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
                  onSelect={setSelectedProduct}
                  onQuickAdd={handleQuickAdd}
                />
              ))}
            </div>
          </section>
        )}

        {/* Más Vendidos & Novedades Section */}
        {!hasActiveFilters && (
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
                  ? 'Favoritos verificados por clientas REYNA G'
                  : 'Recién llegados de temporada'}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
              {showcaseProducts.map((prod) => (
                <ProductCard
                  key={`show-${showcaseTab}-${prod.id}`}
                  product={prod}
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
                {activeCategory === 'Todo' ? 'Todo el Catálogo REYNA G' : `Colección ${activeCategory}`}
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

          {/* Filter Toolbar (Size, Color, Price, Category) */}
          <div
            className={`mt-4 border border-zinc-200 bg-zinc-50 p-4 ${
              showFiltersMobile ? 'block' : 'hidden md:block'
            }`}
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-center">
              {/* Size Filter */}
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

              {/* Color Filter */}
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

              {/* Price Range Filter */}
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
                  className="text-xs font-bold text-[#E60023] hover:underline"
                >
                  Limpiar todos los filtros
                </button>
              </div>
            )}
          </div>

          {/* 2-col Mobile / 4-col Desktop Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="mt-8 border border-dashed border-zinc-300 py-14 text-center">
              <p className="font-display text-lg font-bold text-zinc-900">
                No encontramos prendas con esos filtros
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Prueba quitando algún filtro de color, talla o búsqueda.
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
                  onSelect={setSelectedProduct}
                  onQuickAdd={handleQuickAdd}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Clean Minimal Brand Footer */}
      <footer className="border-t border-zinc-200 bg-zinc-50 py-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-display text-xl font-extrabold tracking-[0.18em] text-black">
              REYNA G
            </p>
            <p className="mt-1 text-xs text-zinc-600">
              Moda contemporánea de marca propia · Envíos gratis desde $1,500 MXN · Cupones: REYNA20, FLASH10
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold text-zinc-700">
            <button type="button" onClick={() => setIsCartOpen(true)} className="hover:text-black hover:underline">
              Mi Bolsa ({totalCartItems})
            </button>
          </div>
        </div>
      </footer>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 bg-black px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          <Bell className="h-3.5 w-3.5 text-red-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
      />

      {/* Shopping Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
      />
    </div>
  );
}
