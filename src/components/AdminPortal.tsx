import React, { useState, useEffect, useMemo } from 'react';
import {
  Lock,
  LogOut,
  Eye,
  EyeOff,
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
  Search,
  Package,
  Check,
  Store,
  UserCheck,
} from 'lucide-react';
import { GarmentType, Product, StoreCategory, SyncAlert } from '../types/store';
import { ProductVisual } from './ProductVisual';
import { downloadSingleHtmlStore } from '../utils/exportSingleHtml';

interface AdminPortalProps {
  products: Product[];
  onPublishProduct: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onManualSyncNow: (authToken: string) => Promise<void>;
  onSimulateSupplierChange: (productId: string) => void;
  onAuthTokenChange: (token: string | null) => void;
  onNavigateStorefront: () => void;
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
const INVENTORY_CATEGORIES: Array<'Todo' | StoreCategory> = [
  'Todo',
  'Mujer',
  'Hombre',
  'Niños',
  'Zapatos',
  'Accesorios',
];

function formatCountdown(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function isSafeImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return false;
}

interface InventoryRowEditorProps {
  product: Product;
  onSave: (updated: Product) => void;
  onDelete: (id: string) => void;
}

const InventoryRowEditor: React.FC<InventoryRowEditorProps> = ({ product, onSave, onDelete }) => {
  const [price, setPrice] = useState<number>(product.price);
  const [oldPrice, setOldPrice] = useState<number>(product.oldPrice);
  const [discount, setDiscount] = useState<number>(product.discount);
  const [inStock, setInStock] = useState<boolean>(product.inStock);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    setPrice(product.price);
    setOldPrice(product.oldPrice);
    setDiscount(product.discount);
    setInStock(product.inStock);
  }, [product]);

  const isDirty =
    price !== product.price ||
    oldPrice !== product.oldPrice ||
    discount !== product.discount ||
    inStock !== product.inStock;

  const handlePriceChange = (val: number) => {
    const cleanPrice = Math.max(1, val);
    setPrice(cleanPrice);
    if (oldPrice > cleanPrice) {
      setDiscount(Math.round(((oldPrice - cleanPrice) / oldPrice) * 100));
    } else {
      setDiscount(0);
    }
  };

  const handleOldPriceChange = (val: number) => {
    const cleanOld = Math.max(1, val);
    setOldPrice(cleanOld);
    if (cleanOld > price) {
      setDiscount(Math.round(((cleanOld - price) / cleanOld) * 100));
    } else {
      setDiscount(0);
    }
  };

  const handleSave = () => {
    const normalizedPrice = Math.max(1, Math.round(price));
    const normalizedOld = Math.max(normalizedPrice, Math.round(oldPrice));
    const normalizedDiscount =
      normalizedOld > normalizedPrice
        ? Math.round(((normalizedOld - normalizedPrice) / normalizedOld) * 100)
        : 0;

    onSave({
      ...product,
      price: normalizedPrice,
      oldPrice: normalizedOld,
      discount: normalizedDiscount,
      inStock,
    });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  return (
    <div className="flex flex-col gap-4 border border-zinc-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
      {/* Product Info */}
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <div className="h-16 w-12 shrink-0 overflow-hidden bg-zinc-100">
          <ProductVisual
            image={product.images[0]}
            garmentType={product.garmentType}
            colorHex={product.colors[0]?.hex || '#18181B'}
            alt={product.name}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
            <span className="font-mono-nums font-semibold text-zinc-700">{product.sku}</span>
            <span aria-hidden="true">·</span>
            <span>{product.category}</span>
            {product.supplierMeta && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-zinc-800">
                  Proveedor: {product.supplierMeta.platform} (${product.supplierMeta.supplierBasePrice})
                </span>
              </>
            )}
          </div>
          <p className="mt-0.5 truncate text-sm font-bold text-zinc-900">{product.name}</p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Tallas: {product.sizes.join(', ')}
          </p>
        </div>
      </div>

      {/* Inline Price & Stock Controls */}
      <div className="flex flex-wrap items-end gap-3 tabular-nums">
        <div className="w-28">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Precio Tienda ($)
          </label>
          <input
            type="number"
            min={1}
            value={price}
            onChange={(e) => handlePriceChange(Number(e.target.value))}
            className="mt-1 h-9 w-full border border-zinc-300 px-2.5 text-sm font-bold text-[#E60023] focus:border-black focus:outline-none"
          />
        </div>

        <div className="w-28">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Precio Lista ($)
          </label>
          <input
            type="number"
            min={1}
            value={oldPrice}
            onChange={(e) => handleOldPriceChange(Number(e.target.value))}
            className="mt-1 h-9 w-full border border-zinc-300 px-2.5 text-sm text-zinc-700 focus:border-black focus:outline-none"
          />
        </div>

        <div className="w-16 text-center">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Dto.
          </span>
          <span className="mt-1 flex h-9 items-center justify-center bg-zinc-100 text-xs font-bold text-zinc-800">
            {discount > 0 ? `-${discount}%` : '0%'}
          </span>
        </div>

        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Estado
          </span>
          <button
            type="button"
            onClick={() => setInStock((prev) => !prev)}
            className={`mt-1 h-9 border px-3 text-xs font-bold transition-colors ${
              inStock
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-red-300 bg-red-50 text-[#E60023] hover:bg-red-100'
            }`}
          >
            {inStock ? 'En Stock' : 'Agotado'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!isDirty && !savedFlash}
            onClick={handleSave}
            className={`flex h-9 items-center gap-1.5 px-4 text-xs font-bold transition-colors ${
              savedFlash
                ? 'bg-emerald-700 text-white'
                : isDirty
                ? 'bg-black text-white hover:bg-zinc-800'
                : 'cursor-not-allowed bg-zinc-100 text-zinc-400'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            {savedFlash ? 'Guardado' : 'Guardar'}
          </button>

          <button
            type="button"
            onClick={() => onDelete(product.id)}
            aria-label={`Eliminar ${product.name}`}
            className="flex h-9 w-9 items-center justify-center border border-zinc-200 text-zinc-500 hover:border-red-300 hover:text-[#E60023]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const AdminPortal: React.FC<AdminPortalProps> = ({
  products,
  onPublishProduct,
  onUpdateProduct,
  onDeleteProduct,
  onManualSyncNow,
  onSimulateSupplierChange,
  onAuthTokenChange,
  onNavigateStorefront,
  syncing,
  secondsToNextSync,
  syncAlerts,
}) => {
  // Auth state kept strictly in JS/React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [needsSetup, setNeedsSetup] = useState<boolean>(false);

  // Login / Setup form inputs
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Admin workspace tabs
  const [activeTab, setActiveTab] = useState<'inventory' | 'import' | 'sync' | 'export'>('inventory');

  // Inventory filters
  const [invSearch, setInvSearch] = useState('');
  const [invCategory, setInvCategory] = useState<'Todo' | StoreCategory>('Todo');
  const [invStockFilter, setInvStockFilter] = useState<'all' | 'in' | 'out'>('all');

  // Supplier importer state
  const [urlInput, setUrlInput] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftImported | null>(null);
  const [publishedSuccess, setPublishedSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const resp = await fetch('/api/admin/auth-status');
        if (!resp.ok) return;
        const data = await resp.json();
        if (!active) return;
        setNeedsSetup(Boolean(data.needsSetup));
      } catch {
        // ignore network hiccup
      } finally {
        if (active) setAuthChecking(false);
      }
    };
    checkStatus();
    return () => {
      active = false;
    };
  }, []);

  const applyAuthenticatedSession = (token: string, username: string) => {
    setAuthToken(token);
    setAdminUsername(username);
    setNeedsSetup(false);
    setPasswordInput('');
    setConfirmPasswordInput('');
    setAuthError(null);
    onAuthTokenChange(token);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);

    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameInput.trim(),
          password: passwordInput,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAuthError(data.error || 'No se pudo iniciar sesión.');
        return;
      }
      applyAuthenticatedSession(data.token, data.username);
    } catch {
      setAuthError('Error de conexión con el servidor de autenticación.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Las contraseñas no coinciden.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const resp = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameInput.trim(),
          password: passwordInput,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAuthError(data.error || 'No se pudo registrar el administrador.');
        if (resp.status === 409) {
          setNeedsSetup(false);
        }
        return;
      }
      applyAuthenticatedSession(data.token, data.username);
    } catch {
      setAuthError('Error de conexión al guardar las credenciales.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    const tokenToRevoke = authToken;
    setAuthToken(null);
    setAdminUsername(null);
    onAuthTokenChange(null);
    if (tokenToRevoke) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenToRevoke}` },
        });
      } catch {
        // ignore
      }
    }
  };

  const handleExtractUrl = async (customUrl?: string) => {
    if (!authToken) return;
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
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ url: targetUrl }),
      });

      const data = await resp.json();
      if (resp.status === 401) {
        handleLogout();
        setAuthError('Tu sesión expiró. Vuelve a iniciar sesión.');
        return;
      }
      if (!resp.ok) {
        setExtractError(data.error || 'No se pudo leer el enlace del proveedor.');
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
      .filter(isSafeImageUrl);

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
    setPublishedSuccess(
      `"${newProduct.name}" se publicó en REYNA G a $${finalPrice.toLocaleString('es-MX')} MXN (+${draft.profitMarginPct}% ganancia).`
    );
    setDraft(null);
    setUrlInput('');
  };

  const supplierProducts = useMemo(() => products.filter((p) => Boolean(p.supplierMeta)), [products]);
  const inStockCount = useMemo(() => products.filter((p) => p.inStock).length, [products]);
  const outOfStockCount = products.length - inStockCount;

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (invCategory !== 'Todo' && p.category !== invCategory) return false;
      if (invStockFilter === 'in' && !p.inStock) return false;
      if (invStockFilter === 'out' && p.inStock) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.category} ${p.subcategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, invSearch, invCategory, invStockFilter]);

  const computedFinalPrice = draft
    ? Math.round(draft.supplierPrice * (1 + draft.profitMarginPct / 100))
    : 0;
  const computedProfitMxn = draft ? computedFinalPrice - draft.supplierPrice : 0;

  // --- Unauthenticated Login / First-Run Setup Gate ---
  if (!authToken) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-12">
        <div className="w-full max-w-md border border-zinc-200 bg-white p-7 shadow-sm sm:p-8">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-5">
            <div>
              <p className="font-display text-xl font-extrabold tracking-[0.18em] text-black">
                REYNA G
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Acceso Privado · Administración
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center bg-black text-white">
              <Lock className="h-4 w-4" />
            </div>
          </div>

          {authChecking ? (
            <div className="py-12 text-center text-xs font-medium text-zinc-500">
              Verificando estado de acceso...
            </div>
          ) : needsSetup ? (
            <form onSubmit={handleSetupSubmit} className="mt-6 space-y-4">
              <div className="border border-zinc-200 bg-zinc-50 p-3.5 text-xs text-zinc-700">
                <p className="font-bold text-zinc-900">Configuración inicial de administrador</p>
                <p className="mt-1 leading-relaxed text-zinc-600">
                  Crea el usuario y contraseña para proteger el acceso a tu panel privado de inventario, precios e importación.
                </p>
              </div>

              <div>
                <label htmlFor="setup-user" className="block text-xs font-bold text-zinc-800">
                  Usuario administrador
                </label>
                <input
                  id="setup-user"
                  required
                  minLength={3}
                  autoComplete="username"
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="Ej. reyna_admin"
                  className="mt-1.5 h-11 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="setup-pass" className="block text-xs font-bold text-zinc-800">
                  Contraseña (mínimo 8 caracteres)
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="setup-pass"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    type={showPassword ? 'text' : 'password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 w-full border border-zinc-300 pl-3 pr-10 text-sm focus:border-black focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    className="absolute right-2.5 top-3 text-zinc-400 hover:text-black"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="setup-confirm" className="block text-xs font-bold text-zinc-800">
                  Confirmar contraseña
                </label>
                <input
                  id="setup-confirm"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 h-11 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                />
              </div>

              {authError && (
                <div className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-xs text-[#E60023]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="flex h-11 w-full items-center justify-center gap-2 bg-black text-xs font-extrabold tracking-wider text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                <UserCheck className="h-4 w-4" />
                {authSubmitting ? 'GUARDANDO ACCESO...' : 'CREAR ACCESO Y ENTRAR'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-user" className="block text-xs font-bold text-zinc-800">
                  Usuario
                </label>
                <input
                  id="login-user"
                  required
                  autoComplete="username"
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="Ingresa tu usuario"
                  className="mt-1.5 h-11 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="login-pass" className="block text-xs font-bold text-zinc-800">
                  Contraseña
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="login-pass"
                    required
                    autoComplete="current-password"
                    type={showPassword ? 'text' : 'password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 w-full border border-zinc-300 pl-3 pr-10 text-sm focus:border-black focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    className="absolute right-2.5 top-3 text-zinc-400 hover:text-black"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-xs text-[#E60023]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="flex h-11 w-full items-center justify-center gap-2 bg-black text-xs font-extrabold tracking-wider text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                <Lock className="h-4 w-4" />
                {authSubmitting ? 'VERIFICANDO...' : 'ENTRAR AL PANEL'}
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-zinc-100 pt-4 text-center">
            <button
              type="button"
              onClick={onNavigateStorefront}
              className="text-xs font-semibold text-zinc-500 hover:text-black hover:underline"
            >
              ← Volver a la tienda pública
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Authenticated Admin Workspace ---
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-black text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="font-display text-xl font-extrabold tracking-[0.16em]">REYNA G</span>
            <span className="border-l border-zinc-700 pl-3 text-xs font-semibold tracking-wider text-zinc-300">
              PANEL PRIVADO DE ADMINISTRACIÓN
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <span className="hidden text-zinc-400 sm:inline">
              Sesión: <strong className="text-white">{adminUsername}</strong>
            </span>
            <button
              type="button"
              onClick={onNavigateStorefront}
              className="flex h-9 items-center gap-1.5 border border-zinc-700 px-3 font-semibold text-zinc-200 hover:border-white hover:text-white"
            >
              <Store className="h-3.5 w-3.5" />
              Ver Tienda
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-9 items-center gap-1.5 bg-[#E60023] px-3.5 font-bold text-white hover:bg-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cerrar Sesión
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="border-t border-zinc-800 bg-white text-zinc-900">
          <div className="scrollbar-none mx-auto flex max-w-7xl overflow-x-auto px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`border-b-2 px-4 py-3 text-xs font-bold tracking-wide transition-colors whitespace-nowrap ${
                activeTab === 'inventory'
                  ? 'border-black text-black'
                  : 'border-transparent text-zinc-500 hover:text-black'
              }`}
            >
              1. Inventario y Precios ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('import')}
              className={`border-b-2 px-4 py-3 text-xs font-bold tracking-wide transition-colors whitespace-nowrap ${
                activeTab === 'import'
                  ? 'border-black text-black'
                  : 'border-transparent text-zinc-500 hover:text-black'
              }`}
            >
              2. Importar por Link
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
              <span>3. Sincronización 3h ({supplierProducts.length})</span>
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
              4. Exportar HTML Único
            </button>
          </div>
        </div>
      </header>

      {/* Main Admin Workspace */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'inventory' && (
          <div className="space-y-6">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="border border-zinc-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Total Catálogo
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-black tabular-nums">
                  {products.length}
                </p>
              </div>
              <div className="border border-zinc-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Disponibles
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
                  {inStockCount}
                </p>
              </div>
              <div className="border border-zinc-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Agotados
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#E60023] tabular-nums">
                  {outOfStockCount}
                </p>
              </div>
              <div className="border border-zinc-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  De Proveedores
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-zinc-900 tabular-nums">
                  {supplierProducts.length}
                </p>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col gap-3 border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-3 h-4 w-4 text-zinc-400" />
                <input
                  type="search"
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="Buscar por nombre, SKU o categoría..."
                  className="h-10 w-full border border-zinc-300 pl-9 pr-3 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filtrar categoría en inventario"
                  value={invCategory}
                  onChange={(e) => setInvCategory(e.target.value as 'Todo' | StoreCategory)}
                  className="h-10 border border-zinc-300 bg-white px-3 text-xs font-semibold focus:border-black focus:outline-none"
                >
                  {INVENTORY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      Categoría: {c}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar disponibilidad"
                  value={invStockFilter}
                  onChange={(e) => setInvStockFilter(e.target.value as 'all' | 'in' | 'out')}
                  className="h-10 border border-zinc-300 bg-white px-3 text-xs font-semibold focus:border-black focus:outline-none"
                >
                  <option value="all">Stock: Todos</option>
                  <option value="in">Solo En Stock</option>
                  <option value="out">Solo Agotados</option>
                </select>
              </div>
            </div>

            {/* Inventory Rows */}
            {filteredInventory.length === 0 ? (
              <div className="border border-dashed border-zinc-300 bg-white py-12 text-center">
                <Package className="mx-auto h-8 w-8 text-zinc-300" />
                <p className="mt-2 font-display text-base font-bold text-zinc-900">
                  No hay productos que coincidan con la búsqueda
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredInventory.map((product) => (
                  <InventoryRowEditor
                    key={product.id}
                    product={product}
                    onSave={onUpdateProduct}
                    onDelete={onDeleteProduct}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'import' && (
          <div className="space-y-6">
            {/* URL Input Box */}
            <div className="border border-zinc-200 bg-white p-5">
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
              <form onSubmit={handlePublish} className="space-y-5 border border-zinc-200 bg-white p-5">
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
            <div className="flex flex-wrap items-center justify-between gap-4 border border-zinc-200 bg-white p-4">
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
                onClick={() => onManualSyncNow(authToken)}
                className="flex items-center gap-2 bg-black px-4 py-2.5 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Verificando enlaces...' : 'Verificar Links Ahora'}
              </button>
            </div>

            {supplierProducts.length === 0 ? (
              <div className="border border-dashed border-zinc-300 bg-white py-10 text-center">
                <p className="font-display text-base font-bold text-zinc-800">
                  Aún no tienes productos vinculados a proveedores externos
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Ve a la pestaña "2. Importar por Link" para agregar un producto de Shopify, Mercado Libre o Amazon.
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
                    className="flex flex-col justify-between gap-3 border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center"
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

            <div className="border border-zinc-200 bg-white p-4">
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
          <div className="border border-zinc-200 bg-white p-6">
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
      </main>
    </div>
  );
};
