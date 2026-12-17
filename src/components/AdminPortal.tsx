import React, { useState, useEffect } from 'react';
import {
  Lock,
  LogOut,
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Search,
  Package,
  ShoppingBag,
  Settings,
  AlertCircle,
  CheckCircle2,
  Edit3,
  X,
  Database,
  MessageCircle,
} from 'lucide-react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase';
import { ADMIN_EMAIL, FIREBASE_CONFIG } from '../firebaseConfig';
import { INITIAL_PRODUCTS } from '../data/products';
import {
  deleteProductFromFirestore,
  saveProductToFirestore,
  saveStoreSettingsToFirestore,
  seedInitialCatalogToFirestore,
  subscribeToOrders,
  updateOrderStatusInFirestore,
} from '../services/storeFirestore';
import {
  GarmentType,
  OrderRecord,
  OrderStatus,
  Product,
  StoreCategory,
  StoreSettings,
  StoreSubcategory,
} from '../types/store';

interface AdminPortalProps {
  products: Product[];
  storeSettings: StoreSettings;
  firestoreRulesMissing?: boolean;
  onBackToStore: () => void;
}

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL'];

const EMPTY_FORM: {
  id?: string;
  sku: string;
  name: string;
  category: StoreCategory;
  subcategory: StoreSubcategory;
  description: string;
  price: number;
  oldPrice: number;
  stock: number;
  sizes: string[];
  colorName: string;
  colorHex: string;
  imageUrl: string;
  garmentType: GarmentType;
  isFlashSale: boolean;
  isBestSeller: boolean;
  isNew: boolean;
} = {
  sku: '',
  name: '',
  category: 'Mujer',
  subcategory: 'Vestidos',
  description: '',
  price: 499,
  oldPrice: 899,
  stock: 20,
  sizes: ['XS', 'S', 'M', 'L', 'XL'],
  colorName: 'Negro',
  colorHex: '#18181B',
  imageUrl: '',
  garmentType: 'dress',
  isFlashSale: false,
  isBestSeller: false,
  isNew: true,
};

function mapAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (msg.includes('too-many-requests')) {
    return 'Demasiados intentos fallidos. Espera unos minutos e intenta de nuevo.';
  }
  if (msg.includes('operation-not-allowed')) {
    return 'Activa el proveedor "Correo electrónico/Contraseña" en Firebase Console -> Authentication.';
  }
  if (msg.includes('invalid-email')) {
    return 'El formato del correo electrónico no es válido.';
  }
  return 'No se pudo iniciar sesión. Verifica tu configuración de Firebase y tus credenciales.';
}

function formatAdminFirestoreError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as {
      error?: string;
      path?: string;
      authInfo?: { email?: string | null };
    };
    if (parsed && parsed.error) {
      const emailPart = parsed.authInfo?.email ? ` (sesión: ${parsed.authInfo.email})` : '';
      const pathPart = parsed.path ? ` en "${parsed.path}"` : '';
      return `${parsed.error}${pathPart}${emailPart}. Verifica las reglas publicadas en Firebase Console para "${FIREBASE_CONFIG.projectId}" (base de datos "(default)").`;
    }
  } catch {
    // Plain error string
  }
  return raw || fallback;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  products,
  storeSettings,
  firestoreRulesMissing = false,
  onBackToStore,
}) => {
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // 3 Main Admin Sections: Productos | Pedidos | Configuración
  const [activeSection, setActiveSection] = useState<'productos' | 'pedidos' | 'configuracion'>('productos');

  // Section 1: Productos
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCat, setFilterCat] = useState<'Todas' | StoreCategory>('Todas');
  const [quickEdits, setQuickEdits] = useState<
    Record<string, { price: number; oldPrice: number; stock: number }>
  >({});
  const [savedRowId, setSavedRowId] = useState<string | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productForm, setProductForm] = useState({ ...EMPTY_FORM });
  const [savingProduct, setSavingProduct] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [productFeedback, setProductFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Section 2: Pedidos
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'Todos' | OrderStatus>('Todos');

  // Section 3: Configuración
  const [configDraft, setConfigDraft] = useState<StoreSettings>(storeSettings);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMessage, setConfigMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setConfigDraft(storeSettings);
  }, [storeSettings]);

  // Listen to Firebase Auth state
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }

    const firebaseAuth = auth;
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (user) => {
      if (user) {
        const expectedEmail = ADMIN_EMAIL.trim().toLowerCase();
        const actualEmail = (user.email || '').trim().toLowerCase();
        if (expectedEmail && actualEmail !== expectedEmail) {
          await signOut(firebaseAuth);
          setCurrentUser(null);
          setAuthError('Acceso denegado: este correo no tiene permisos de administrador.');
        } else {
          setCurrentUser(user);
        }
      } else {
        setCurrentUser(null);
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, []);

  // Subscribe to real-time Orders only when Admin is signed in
  useEffect(() => {
    if (!authReady || !currentUser) {
      setOrders([]);
      return;
    }
    const unsubscribe = subscribeToOrders(
      (list) => setOrders(list),
      (err) => console.error('Error cargando pedidos:', err)
    );
    return unsubscribe;
  }, [authReady, currentUser]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!isFirebaseConfigured || !auth) {
      setAuthError(
        'Falta pegar tu configuración de Firebase en src/firebaseConfig.ts (apiKey, authDomain, projectId, etc.).'
      );
      return;
    }

    const expectedEmail = ADMIN_EMAIL.trim().toLowerCase();
    if (expectedEmail && emailInput.trim().toLowerCase() !== expectedEmail) {
      setAuthError('Acceso denegado: solo el correo del administrador puede ingresar.');
      return;
    }

    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
      setPasswordInput('');
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (auth) {
      await signOut(auth);
    }
    setCurrentUser(null);
  };

  // --- Product Handlers ---
  const openCreateModal = () => {
    setProductForm({
      ...EMPTY_FORM,
      sku: `RG-${Math.floor(1000 + Math.random() * 8999)}`,
    });
    setProductModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setProductForm({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      subcategory: p.subcategory,
      description: p.description,
      price: p.price,
      oldPrice: p.oldPrice,
      stock: p.stock,
      sizes: p.sizes,
      colorName: p.colors[0]?.name || 'Negro',
      colorHex: p.colors[0]?.hex || '#18181B',
      imageUrl: p.images.join('\n'),
      garmentType: p.garmentType,
      isFlashSale: Boolean(p.isFlashSale),
      isBestSeller: Boolean(p.isBestSeller),
      isNew: Boolean(p.isNew),
    });
    setProductModalOpen(true);
  };

  const handleSaveProductModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setProductFeedback(null);
    try {
      const rawPrice = Number(productForm.price);
      const price = Number.isFinite(rawPrice) ? Math.max(1, Math.round(rawPrice)) : 1;
      const rawOldPrice = Number(productForm.oldPrice);
      const oldPrice = Number.isFinite(rawOldPrice) ? Math.max(price, Math.round(rawOldPrice)) : price;
      const discount = oldPrice > price ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
      const rawStock = Number(productForm.stock);
      const stock = Number.isFinite(rawStock) ? Math.max(0, Math.round(rawStock)) : 0;
      const images = productForm.imageUrl
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => /^https?:\/\//i.test(s) || s.startsWith('/'));

      const existing = productForm.id ? products.find((p) => p.id === productForm.id) : undefined;
      const id = productForm.id || `rg-${Date.now()}`;

      const payload: Product = {
        id,
        sku: productForm.sku.trim() || `RG-${Math.floor(100 + Math.random() * 899)}`,
        name: productForm.name.trim(),
        brand: storeSettings.storeName || 'REYNA G',
        category: productForm.category,
        subcategory: productForm.subcategory,
        description: productForm.description.trim(),
        price,
        oldPrice,
        discount,
        stock,
        inStock: stock > 0,
        rating: existing?.rating ?? 4.9,
        reviewsCount: existing?.reviewsCount ?? 12,
        soldLabel: existing?.soldLabel ?? 'Nuevo ingreso',
        sizes: productForm.sizes.length ? productForm.sizes : ['XS', 'S', 'M', 'L', 'XL'],
        colors:
          existing && existing.colors.length > 1
            ? [{ name: productForm.colorName, hex: productForm.colorHex }, ...existing.colors.slice(1)]
            : [{ name: productForm.colorName, hex: productForm.colorHex }],
        images,
        garmentType: productForm.garmentType,
        isFlashSale: productForm.isFlashSale,
        isBestSeller: productForm.isBestSeller,
        isNew: productForm.isNew,
      };

      await saveProductToFirestore(payload);
      setProductModalOpen(false);
      setProductFeedback({
        type: 'success',
        text: `Producto "${payload.name}" guardado en Firebase en tiempo real.`,
      });
    } catch (err) {
      setProductFeedback({
        type: 'error',
        text: formatAdminFirestoreError(err, 'Error guardando el producto en Firebase.'),
      });
    } finally {
      setSavingProduct(false);
    }
  };

  const getQuickRow = (p: Product) =>
    quickEdits[p.id] ?? { price: p.price, oldPrice: p.oldPrice, stock: p.stock };

  const setQuickField = (p: Product, field: 'price' | 'oldPrice' | 'stock', val: number) => {
    const curr = getQuickRow(p);
    const safeVal = Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0;
    setQuickEdits((prev) => ({
      ...prev,
      [p.id]: { ...curr, [field]: safeVal },
    }));
  };

  const handleSaveQuickRow = async (p: Product) => {
    const row = getQuickRow(p);
    const price = Math.max(1, Number.isFinite(row.price) ? row.price : p.price);
    const oldPrice = Math.max(price, Number.isFinite(row.oldPrice) ? row.oldPrice : p.oldPrice);
    const discount = oldPrice > price ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
    const stock = Math.max(0, Number.isFinite(row.stock) ? row.stock : p.stock);
    setProductFeedback(null);

    try {
      await saveProductToFirestore({
        ...p,
        price,
        oldPrice,
        discount,
        stock,
        inStock: stock > 0,
      });
      setQuickEdits((prev) => {
        const copy = { ...prev };
        delete copy[p.id];
        return copy;
      });
      setSavedRowId(p.id);
      setTimeout(() => setSavedRowId((curr) => (curr === p.id ? null : curr)), 1600);
    } catch (err) {
      setProductFeedback({
        type: 'error',
        text: formatAdminFirestoreError(err, 'Error al actualizar precio/stock.'),
      });
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    setProductFeedback(null);
    try {
      await deleteProductFromFirestore(p.id);
      setProductFeedback({ type: 'success', text: `"${p.name}" eliminado de Firebase.` });
    } catch (err) {
      setProductFeedback({
        type: 'error',
        text: formatAdminFirestoreError(err, 'Error al borrar producto.'),
      });
    }
  };

  const handleSeedCatalog = async () => {
    setSeeding(true);
    setProductFeedback(null);
    try {
      await seedInitialCatalogToFirestore(INITIAL_PRODUCTS);
      setProductFeedback({
        type: 'success',
        text: '¡Catálogo de 24 productos cargado en Firebase Firestore!',
      });
    } catch (err) {
      setProductFeedback({
        type: 'error',
        text: formatAdminFirestoreError(err, 'No se pudo cargar el catálogo inicial.'),
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigMessage(null);
    try {
      await saveStoreSettingsToFirestore({
        ...configDraft,
        freeShippingThreshold: Math.max(0, Number(configDraft.freeShippingThreshold) || 1500),
      });
      setConfigMessage({
        type: 'success',
        text: 'Configuración guardada en Firebase. Todas las tiendas abiertas se actualizaron en vivo.',
      });
    } catch (err) {
      setConfigMessage({
        type: 'error',
        text: formatAdminFirestoreError(err, 'No se pudo guardar la configuración en Firebase.'),
      });
    } finally {
      setSavingConfig(false);
    }
  };

  // --- Login View (Only visible on /admin) ---
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-xs text-zinc-500">
        Conectando con Firebase Authentication...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-12">
        <div className="w-full max-w-md border border-zinc-200 bg-white p-6 sm:p-8">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
            <div>
              <p className="font-display text-xl font-extrabold tracking-[0.16em] text-black">
                {storeSettings.storeName}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-zinc-500">
                Acceso Exclusivo Administrador
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center bg-black text-white">
              <Lock className="h-4 w-4" />
            </div>
          </div>

          {!isFirebaseConfigured && (
            <div className="mt-4 border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
              <p className="font-bold">Falta configurar Firebase</p>
              <p className="mt-1">
                Abre el archivo <code className="font-mono font-bold">src/firebaseConfig.ts</code> y pega tu{' '}
                <code>apiKey</code>, <code>authDomain</code>, <code>projectId</code>, etc. de Firebase Console.
              </p>
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <h1 className="font-display text-lg font-bold text-zinc-900">
                Iniciar Sesión con Firebase
              </h1>
              <p className="mt-1 text-xs text-zinc-500">
                Ingresa con tu correo y contraseña de administrador. Nadie más puede entrar.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">Correo electrónico</label>
              <input
                required
                type="email"
                autoComplete="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="tucorreo@gmail.com"
                className="mt-1 h-11 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">Contraseña</label>
              <input
                required
                type="password"
                autoComplete="current-password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="mt-1 h-11 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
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
              disabled={authLoading}
              className="h-11 w-full bg-black text-xs font-bold tracking-wider text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {authLoading ? 'Verificando en Firebase...' : 'Entrar al Panel'}
            </button>
          </form>

          <div className="mt-6 border-t border-zinc-100 pt-4 text-center">
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-black"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver a la tienda
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Authenticated Admin Panel ---
  const filteredProducts = products.filter((p) => {
    if (filterCat !== 'Todas' && p.category !== filterCat) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredOrders = orders.filter((o) =>
    orderStatusFilter === 'Todos' ? true : o.status === orderStatusFilter
  );

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      {/* Top Bar */}
      <header className="border-b border-zinc-800 bg-black text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-white hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Ver Tienda
            </button>
            <div>
              <h1 className="font-display text-lg font-extrabold tracking-wide">
                {storeSettings.storeName} · Administrador
              </h1>
              <p className="text-xs text-zinc-400">{currentUser.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 bg-[#E60023] px-4 py-2 text-xs font-bold tracking-wide text-white hover:bg-red-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Salir
          </button>
        </div>

        {/* 3 Exact Sections Navigation */}
        <div className="border-t border-zinc-800 bg-zinc-900">
          <div className="mx-auto flex max-w-7xl overflow-x-auto px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setActiveSection('productos')}
              className={`flex items-center gap-2 border-b-2 px-5 py-3.5 text-xs font-bold tracking-wide whitespace-nowrap ${
                activeSection === 'productos'
                  ? 'border-white text-white'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              <Package className="h-4 w-4" />
              Productos ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('pedidos')}
              className={`flex items-center gap-2 border-b-2 px-5 py-3.5 text-xs font-bold tracking-wide whitespace-nowrap ${
                activeSection === 'pedidos'
                  ? 'border-white text-white'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              Pedidos ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('configuracion')}
              className={`flex items-center gap-2 border-b-2 px-5 py-3.5 text-xs font-bold tracking-wide whitespace-nowrap ${
                activeSection === 'configuracion'
                  ? 'border-white text-white'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              <Settings className="h-4 w-4" />
              Configuración
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {firestoreRulesMissing && (
          <div className="mb-5 border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
            <p className="font-bold">
              Falta publicar las Reglas de Firestore en tu proyecto "{FIREBASE_CONFIG.projectId}"
            </p>
            <p className="mt-1">
              Tu base de datos tiene los permisos bloqueados por defecto. Copia el contenido de{' '}
              <code>firestore.rules</code> y publícalo en{' '}
              <a
                href={`https://console.firebase.google.com/project/${FIREBASE_CONFIG.projectId}/firestore/rules`}
                target="_blank"
                rel="noreferrer"
                className="font-bold underline"
              >
                Firebase Console → Firestore → Reglas
              </a>
              .
            </p>
          </div>
        )}
        {/* SECTION 1: PRODUCTOS */}
        {activeSection === 'productos' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-zinc-200 bg-white p-4">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1 max-w-sm">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar producto o SKU..."
                    className="h-9 w-full border border-zinc-300 pl-9 pr-3 text-xs focus:border-black focus:outline-none"
                  />
                </div>
                <select
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value as typeof filterCat)}
                  className="h-9 border border-zinc-300 bg-white px-3 text-xs font-semibold"
                >
                  <option value="Todas">Todas las categorías</option>
                  <option value="Mujer">Mujer</option>
                  <option value="Hombre">Hombre</option>
                  <option value="Niños">Niños</option>
                  <option value="Zapatos">Zapatos</option>
                  <option value="Accesorios">Accesorios</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedCatalog}
                  className="inline-flex h-9 items-center gap-1.5 border border-zinc-300 bg-white px-3 text-xs font-bold text-zinc-800 hover:border-black disabled:opacity-50"
                >
                  <Database className="h-3.5 w-3.5" />
                  {seeding ? 'Cargando...' : 'Cargar 24 productos iniciales'}
                </button>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex h-9 items-center gap-1.5 bg-black px-4 text-xs font-bold text-white hover:bg-zinc-800"
                >
                  <Plus className="h-4 w-4" />
                  Agregar Producto
                </button>
              </div>
            </div>

            {productFeedback && (
              <div
                className={`flex items-start gap-2 border px-4 py-3 text-xs font-medium ${
                  productFeedback.type === 'error'
                    ? 'border-red-200 bg-red-50 text-[#E60023]'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {productFeedback.type === 'error' ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{productFeedback.text}</span>
              </div>
            )}

            {products.length === 0 ? (
              <div className="border border-dashed border-zinc-300 bg-white py-12 text-center">
                <p className="font-display text-base font-bold text-zinc-900">
                  Tu catálogo en Firestore está vacío
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Carga tus 24 productos iniciales con un clic o agrega uno nuevo.
                </p>
                <div className="mt-4 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleSeedCatalog}
                    className="bg-black px-4 py-2 text-xs font-bold text-white"
                  >
                    Cargar 24 productos iniciales
                  </button>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="border border-black px-4 py-2 text-xs font-bold text-black"
                  >
                    Crear producto manual
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto border border-zinc-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                    <tr>
                      <th className="px-4 py-3">Producto / SKU</th>
                      <th className="px-3 py-3">Categoría</th>
                      <th className="px-3 py-3">Precio ($)</th>
                      <th className="px-3 py-3">Precio Ant. ($)</th>
                      <th className="px-3 py-3">Stock (uds)</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredProducts.map((p) => {
                      const row = getQuickRow(p);
                      const isDirty = Boolean(quickEdits[p.id]);
                      const isSaved = savedRowId === p.id;

                      return (
                        <tr key={p.id} className="hover:bg-zinc-50/70">
                          <td className="px-4 py-3">
                            <p className="font-bold text-zinc-900">{p.name}</p>
                            <p className="font-mono-nums text-[11px] text-zinc-500">
                              {p.sku} · {row.stock > 0 ? 'Disponible' : 'Agotado'}
                            </p>
                          </td>
                          <td className="px-3 py-3 text-zinc-600">{p.category}</td>
                          <td className="px-3 py-3">
                            <input
                              type="number"
                              min={1}
                              value={row.price}
                              onChange={(e) => setQuickField(p, 'price', Number(e.target.value))}
                              className="h-8 w-24 border border-zinc-300 px-2 font-mono-nums font-bold text-[#E60023] focus:border-black focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="number"
                              min={1}
                              value={row.oldPrice}
                              onChange={(e) => setQuickField(p, 'oldPrice', Number(e.target.value))}
                              className="h-8 w-24 border border-zinc-300 px-2 font-mono-nums text-zinc-600 focus:border-black focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="number"
                              min={0}
                              value={row.stock}
                              onChange={(e) => setQuickField(p, 'stock', Number(e.target.value))}
                              className="h-8 w-20 border border-zinc-300 px-2 font-mono-nums font-semibold focus:border-black focus:outline-none"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleSaveQuickRow(p)}
                                className={`inline-flex h-8 items-center gap-1 px-2.5 text-[11px] font-bold ${
                                  isSaved
                                    ? 'bg-emerald-700 text-white'
                                    : isDirty
                                    ? 'bg-black text-white'
                                    : 'border border-zinc-300 bg-white text-zinc-700 hover:border-black'
                                }`}
                              >
                                <Save className="h-3 w-3" />
                                {isSaved ? 'Guardado' : 'Guardar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(p)}
                                aria-label={`Editar ${p.name}`}
                                className="flex h-8 w-8 items-center justify-center border border-zinc-300 text-zinc-700 hover:border-black"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p)}
                                aria-label={`Borrar ${p.name}`}
                                className="flex h-8 w-8 items-center justify-center border border-zinc-200 text-zinc-500 hover:border-red-300 hover:text-[#E60023]"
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
          </div>
        )}

        {/* SECTION 2: PEDIDOS */}
        {activeSection === 'pedidos' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-zinc-200 bg-white p-4">
              <div>
                <h2 className="font-display text-base font-bold">Pedidos en Tiempo Real</h2>
                <p className="text-xs text-zinc-500">
                  Los pedidos de tus clientes aparecen aquí automáticamente desde Firebase.
                </p>
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value as typeof orderStatusFilter)}
                className="h-9 border border-zinc-300 bg-white px-3 text-xs font-semibold"
              >
                <option value="Todos">Todos los estados</option>
                <option value="Pendiente">Pendiente</option>
                <option value="Pagado">Pagado</option>
                <option value="Enviado">Enviado</option>
                <option value="Entregado">Entregado</option>
                <option value="Cancelado">Cancelado</option>
              </select>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="border border-dashed border-zinc-300 bg-white py-14 text-center">
                <ShoppingBag className="mx-auto h-10 w-10 text-zinc-300" />
                <p className="mt-3 font-display text-base font-bold text-zinc-800">
                  Aún no hay pedidos registrados
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Cuando un cliente complete su bolsa de compras, el pedido aparecerá aquí al instante.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOrders.map((order) => (
                  <div key={order.id} className="border border-zinc-200 bg-white p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-nums text-sm font-bold text-black">
                            #{order.orderNumber}
                          </span>
                          <span className="text-xs text-zinc-400">·</span>
                          <span className="text-xs text-zinc-500">
                            {new Date(order.createdAt).toLocaleString('es-MX')}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-bold text-zinc-900">{order.customerName}</p>
                        <p className="text-xs text-zinc-600">
                          Tel: {order.customerPhone} · {order.customerAddress} (CP {order.customerZip})
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            updateOrderStatusInFirestore(order.id, e.target.value as OrderStatus)
                          }
                          className="h-9 border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-bold text-zinc-900"
                        >
                          <option value="Pendiente">Pendiente</option>
                          <option value="Pagado">Pagado</option>
                          <option value="Enviado">Enviado</option>
                          <option value="Entregado">Entregado</option>
                          <option value="Cancelado">Cancelado</option>
                        </select>

                        <a
                          href={`https://wa.me/${order.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                            `Hola ${order.customerName}, confirmamos tu pedido #${order.orderNumber} en ${storeSettings.storeName} por $${order.total} MXN.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 bg-emerald-700 px-3 text-xs font-bold text-white hover:bg-emerald-800"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-zinc-700">
                          <span>
                            {item.quantity}x {item.name} ({item.colorName}, {item.size})
                          </span>
                          <span className="font-mono-nums font-semibold">
                            ${(item.price * item.quantity).toLocaleString('es-MX')}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between border-t border-zinc-100 pt-2 font-display text-sm font-bold text-zinc-900 tabular-nums">
                        <span>Total del pedido</span>
                        <span className="text-[#E60023]">${order.total.toLocaleString('es-MX')} MXN</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION 3: CONFIGURACIÓN */}
        {activeSection === 'configuracion' && (
          <form onSubmit={handleSaveConfig} className="space-y-6 border border-zinc-200 bg-white p-5 sm:p-6">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900">
                Configuración General de la Tienda
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Cualquier cambio guardado aquí actualiza la tienda en todos los celulares al instante.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-zinc-700">Nombre de la tienda</label>
                <input
                  required
                  type="text"
                  value={configDraft.storeName}
                  onChange={(e) => setConfigDraft({ ...configDraft, storeName: e.target.value })}
                  className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm font-bold focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  WhatsApp de la tienda (código país + número)
                </label>
                <input
                  type="text"
                  value={configDraft.whatsappNumber}
                  onChange={(e) => setConfigDraft({ ...configDraft, whatsappNumber: e.target.value })}
                  placeholder="525512345678"
                  className="mt-1 h-10 w-full border border-zinc-300 px-3 font-mono-nums text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-zinc-700">
                  Texto de barra superior negra
                </label>
                <input
                  type="text"
                  value={configDraft.promoBarText}
                  onChange={(e) => setConfigDraft({ ...configDraft, promoBarText: e.target.value })}
                  className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">Etiqueta del banner</label>
                <input
                  type="text"
                  value={configDraft.bannerBadge}
                  onChange={(e) => setConfigDraft({ ...configDraft, bannerBadge: e.target.value })}
                  className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">Título del banner principal</label>
                <input
                  type="text"
                  value={configDraft.bannerTitle}
                  onChange={(e) => setConfigDraft({ ...configDraft, bannerTitle: e.target.value })}
                  className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-zinc-700">Subtítulo del banner</label>
                <input
                  type="text"
                  value={configDraft.bannerSubtitle}
                  onChange={(e) => setConfigDraft({ ...configDraft, bannerSubtitle: e.target.value })}
                  className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-zinc-700">
                  URL de foto del banner principal
                </label>
                <input
                  type="text"
                  value={configDraft.bannerImage}
                  onChange={(e) => setConfigDraft({ ...configDraft, bannerImage: e.target.value })}
                  className="mt-1 h-10 w-full border border-zinc-300 px-3 font-mono-nums text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">Color principal (botones/marca)</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={configDraft.primaryColor}
                    onChange={(e) => setConfigDraft({ ...configDraft, primaryColor: e.target.value })}
                    className="h-10 w-14 cursor-pointer border border-zinc-300 p-0.5"
                  />
                  <input
                    type="text"
                    value={configDraft.primaryColor}
                    onChange={(e) => setConfigDraft({ ...configDraft, primaryColor: e.target.value })}
                    className="h-10 flex-1 border border-zinc-300 px-3 font-mono-nums text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">Color de acento (ofertas/precios)</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={configDraft.accentColor}
                    onChange={(e) => setConfigDraft({ ...configDraft, accentColor: e.target.value })}
                    className="h-10 w-14 cursor-pointer border border-zinc-300 p-0.5"
                  />
                  <input
                    type="text"
                    value={configDraft.accentColor}
                    onChange={(e) => setConfigDraft({ ...configDraft, accentColor: e.target.value })}
                    className="h-10 flex-1 border border-zinc-300 px-3 font-mono-nums text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  Mínimo para Envío Gratis ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={configDraft.freeShippingThreshold}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, freeShippingThreshold: Number(e.target.value) })
                  }
                  className="mt-1 h-10 w-full border border-zinc-300 px-3 font-mono-nums text-sm"
                />
              </div>
            </div>

            {configMessage && (
              <div
                className={`flex items-start gap-2 border px-4 py-3 text-xs font-medium ${
                  configMessage.type === 'error'
                    ? 'border-red-200 bg-red-50 text-[#E60023]'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {configMessage.type === 'error' ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{configMessage.text}</span>
              </div>
            )}

            <div className="flex justify-end border-t border-zinc-100 pt-4">
              <button
                type="submit"
                disabled={savingConfig}
                className="flex h-11 items-center gap-2 bg-black px-6 text-xs font-bold tracking-wide text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {savingConfig ? 'Guardando...' : 'Guardar Configuración en Firebase'}
              </button>
            </div>
          </form>
        )}
      </main>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setProductModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h2 className="font-display text-lg font-bold">
                {productForm.id ? 'Editar Producto' : 'Agregar Nuevo Producto'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1 text-zinc-500 hover:text-black"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProductModal} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700">Nombre</label>
                  <input
                    required
                    type="text"
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    className="mt-1 h-10 w-full border border-zinc-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">SKU</label>
                  <input
                    type="text"
                    value={productForm.sku}
                    onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                    className="mt-1 h-10 w-full border border-zinc-300 px-3 font-mono-nums text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Categoría</label>
                  <select
                    value={productForm.category}
                    onChange={(e) =>
                      setProductForm({ ...productForm, category: e.target.value as StoreCategory })
                    }
                    className="mt-1 h-10 w-full border border-zinc-300 bg-white px-2.5 text-sm"
                  >
                    <option value="Mujer">Mujer</option>
                    <option value="Hombre">Hombre</option>
                    <option value="Niños">Niños</option>
                    <option value="Zapatos">Zapatos</option>
                    <option value="Accesorios">Accesorios</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Precio Venta ($)</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: Number(e.target.value) })}
                    className="mt-1 h-10 w-full border border-zinc-300 px-3 font-mono-nums text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Precio Tachado ($)</label>
                  <input
                    type="number"
                    min={1}
                    value={productForm.oldPrice}
                    onChange={(e) =>
                      setProductForm({ ...productForm, oldPrice: Number(e.target.value) })
                    }
                    className="mt-1 h-10 w-full border border-zinc-300 px-3 font-mono-nums text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Stock (unidades)</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: Number(e.target.value) })}
                    className="mt-1 h-10 w-full border border-zinc-300 px-3 font-mono-nums text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Color principal</label>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="color"
                      value={productForm.colorHex}
                      onChange={(e) => setProductForm({ ...productForm, colorHex: e.target.value })}
                      className="h-10 w-12 border border-zinc-300 p-0.5"
                    />
                    <input
                      type="text"
                      value={productForm.colorName}
                      onChange={(e) => setProductForm({ ...productForm, colorName: e.target.value })}
                      className="h-10 flex-1 border border-zinc-300 px-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700">Tallas</label>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {ALL_SIZES.map((sz) => {
                      const active = productForm.sizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() =>
                            setProductForm({
                              ...productForm,
                              sizes: active
                                ? productForm.sizes.filter((s) => s !== sz)
                                : [...productForm.sizes, sz],
                            })
                          }
                          className={`h-8 w-11 border text-xs font-bold ${
                            active ? 'border-black bg-black text-white' : 'border-zinc-300 text-zinc-600'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700">Descripción</label>
                  <textarea
                    rows={3}
                    value={productForm.description}
                    onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                    className="mt-1 w-full border border-zinc-300 p-2.5 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700">
                    URLs de fotos (una por línea)
                  </label>
                  <textarea
                    rows={2}
                    value={productForm.imageUrl}
                    onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })}
                    placeholder="https://..."
                    className="mt-1 w-full border border-zinc-300 p-2.5 font-mono-nums text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-4 text-xs sm:col-span-2">
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={productForm.isFlashSale}
                      onChange={(e) =>
                        setProductForm({ ...productForm, isFlashSale: e.target.checked })
                      }
                    />
                    Oferta Flash
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={productForm.isBestSeller}
                      onChange={(e) =>
                        setProductForm({ ...productForm, isBestSeller: e.target.checked })
                      }
                    />
                    Más Vendido
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={productForm.isNew}
                      onChange={(e) => setProductForm({ ...productForm, isNew: e.target.checked })}
                    />
                    Novedad
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-zinc-100 pt-4">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="border border-zinc-300 px-4 py-2 text-xs font-bold text-zinc-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="bg-black px-5 py-2 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {savingProduct ? 'Guardando...' : 'Guardar en Firebase'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
