import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  ShoppingCart,
  Package,
  Settings,
  ExternalLink,
  LogOut,
  Search,
  Bell,
  Smartphone,
  Monitor,
  Menu,
  X,
  Lock,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ArrowLeft,
} from 'lucide-react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase';
import { ADMIN_EMAIL, ADMIN_EMAILS, FIREBASE_CONFIG } from '../firebaseConfig';
import { SEED_CATEGORIES } from '../data/adminSeed';
import {
  deleteProductFromFirestore,
  saveProductToFirestore,
  saveStoreSettingsToFirestore,
  subscribeToOrders,
  updateOrderStatusInFirestore,
} from '../services/storeFirestore';
import {
  persistAdminViewMode,
  saveCategoryToFirestore,
  subscribeToCategories,
} from '../services/adminFirestore';
import {
  AdminViewMode,
  OrderRecord,
  OrderStatus,
  Product,
  StoreSettings,
} from '../types/store';
import { AdminSection, CategoryRecord } from '../types/admin';
import { getInitials, getStockStatus, isSafeImageSrc } from '../utils/adminFormat';
import { AdminDashboardView } from './admin/AdminDashboardView';
import { AdminOrdersView } from './admin/AdminOrdersView';
import { AdminProductsView } from './admin/AdminProductsView';
import { ProductFormModal } from './admin/ProductFormModal';
import { AdminSettingsView } from './admin/AdminSettingsView';

interface AdminPortalProps {
  products: Product[];
  storeSettings: StoreSettings;
  firestoreRulesMissing?: boolean;
  onBackToStore: () => void;
}

const SECTION_META: Record<AdminSection, { title: string; label: string }> = {
  panel: { title: 'Panel', label: 'Panel' },
  pedidos: { title: 'Pedidos', label: 'Pedidos' },
  productos: { title: 'Productos', label: 'Productos' },
  configuracion: { title: 'Configuración', label: 'Configuración' },
};

const MAIN_NAV: Array<{ id: AdminSection; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'panel', label: 'Panel', icon: LayoutGrid },
  { id: 'pedidos', label: 'Pedidos', icon: ShoppingCart },
  { id: 'productos', label: 'Productos', icon: Package },
];

const PREF_NAV: Array<{ id: AdminSection; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'configuracion', label: 'Configuración', icon: Settings },
];

function mapAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('invalid-credential') ||
    msg.includes('wrong-password') ||
    msg.includes('user-not-found')
  ) {
    return 'Correo o contraseña incorrectos.';
  }
  if (msg.includes('too-many-requests')) {
    return 'Demasiados intentos fallidos. Espera unos minutos e intenta de nuevo.';
  }
  if (msg.includes('operation-not-allowed')) {
    return 'Activa el proveedor "Correo electrónico/Contraseña" en Firebase Console → Authentication.';
  }
  if (msg.includes('invalid-email')) {
    return 'El formato del correo electrónico no es válido.';
  }
  return 'No se pudo iniciar sesión. Verifica tu configuración de Firebase y tus credenciales.';
}

function formatAdminError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string };
    if (parsed?.error) {
      return `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
    }
  } catch {
    // Plain error
  }
  return raw || fallback;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  products,
  storeSettings,
  firestoreRulesMissing = false,
  onBackToStore,
}) => {
  // Firebase Authentication state
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Navigation & layout state
  const [activeSection, setActiveSection] = useState<AdminSection>('panel');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Dual View Mode: [ 📱 Móvil | 💻 Computadora ] synced to Firestore (zero localStorage)
  const [viewMode, setViewMode] = useState<AdminViewMode>(() => {
    if (storeSettings.adminViewMode === 'mobile' || storeSettings.adminViewMode === 'desktop') {
      return storeSettings.adminViewMode;
    }
    return typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'desktop';
  });

  useEffect(() => {
    if (storeSettings.adminViewMode === 'mobile' || storeSettings.adminViewMode === 'desktop') {
      setViewMode(storeSettings.adminViewMode);
    }
  }, [storeSettings.adminViewMode]);

  // Firestore collections (real data only — empty orders stay [])
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>(SEED_CATEGORIES);

  // Product modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3400);
  };

  // Listen to Firebase Auth state and authorize allowed emails or UIDs in Firestore "admins"
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }
    const firebaseAuth = auth;
    let cancelled = false;
    let checkSeq = 0;

    const isAuthorizedAdmin = async (user: User): Promise<boolean> => {
      const actual = (user.email || '').trim().toLowerCase();
      const allowed = ADMIN_EMAILS.map((e) => e.trim().toLowerCase());
      if (actual && allowed.includes(actual)) {
        return true;
      }
      if (!db) {
        return false;
      }
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        return adminSnap.exists();
      } catch {
        return false;
      }
    };

    const unsub = onAuthStateChanged(firebaseAuth, async (user) => {
      const seq = ++checkSeq;
      if (user) {
        const authorized = await isAuthorizedAdmin(user);
        if (cancelled || seq !== checkSeq) return;
        if (!authorized) {
          await signOut(firebaseAuth);
          if (cancelled || seq !== checkSeq) return;
          setCurrentUser(null);
          setAuthError('Acceso denegado: esta cuenta no tiene permisos de administrador.');
        } else {
          setAuthError(null);
          setCurrentUser(user);
        }
      } else {
        setCurrentUser(null);
      }
      if (!cancelled && seq === checkSeq) {
        setAuthReady(true);
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  // Subscribe to real Firestore orders and categories once authenticated
  useEffect(() => {
    if (!authReady || !currentUser) {
      setOrders([]);
      return;
    }
    const unsubOrders = subscribeToOrders(
      (list) => setOrders(list),
      () => setOrders([])
    );
    const unsubCategories = subscribeToCategories((list) => setCategories(list));

    return () => {
      unsubOrders();
      unsubCategories();
    };
  }, [authReady, currentUser]);

  const currency = storeSettings.currency || 'MXN';
  const lowStockThreshold = storeSettings.lowStockThreshold ?? 20;

  const lowStockProducts = useMemo(
    () => products.filter((p) => getStockStatus(p, lowStockThreshold) !== 'En stock'),
    [products, lowStockThreshold]
  );

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'Pendiente' || o.status === 'Procesando').length,
    [orders]
  );

  const totalAlerts =
    (storeSettings.notifyLowStock !== false ? lowStockProducts.length : 0) + pendingOrdersCount;

  const handleToggleViewMode = async (mode: AdminViewMode) => {
    setViewMode(mode);
    await persistAdminViewMode(storeSettings, mode);
    showToast(`Vista cambiada a modo ${mode === 'mobile' ? 'Móvil' : 'Computadora'}`);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!isFirebaseConfigured || !auth) {
      setAuthError(
        'Falta pegar tu configuración de Firebase en src/firebaseConfig.ts (apiKey, authDomain, projectId, etc.).'
      );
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
    if (auth) await signOut(auth);
    setCurrentUser(null);
  };

  // --- CRUD Handlers ---
  const handleSaveProduct = async (product: Product) => {
    try {
      await saveProductToFirestore(product);
      showToast(`Producto "${product.name}" guardado en Firebase.`);
    } catch (err) {
      const msg = formatAdminError(err, 'No se pudo guardar el producto.');
      showToast(msg, 'err');
      throw new Error(msg);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      await deleteProductFromFirestore(product.id);
      showToast(`Producto "${product.name}" eliminado.`);
    } catch (err) {
      showToast(formatAdminError(err, 'No se pudo eliminar el producto.'), 'err');
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await updateOrderStatusInFirestore(orderId, status);
      showToast(`Estado del pedido actualizado a "${status}".`);
    } catch (err) {
      showToast(formatAdminError(err, 'No se pudo actualizar el pedido.'), 'err');
    }
  };

  const handleCreateCategory = async (name: string): Promise<CategoryRecord> => {
    const slug = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const record: CategoryRecord = {
      id: `cat-${slug || Date.now()}`,
      name: name.trim(),
      subcategories: [],
    };
    await saveCategoryToFirestore(record);
    setCategories((prev) => (prev.some((c) => c.id === record.id) ? prev : [...prev, record]));
    showToast(`Categoría "${record.name}" creada.`);
    return record;
  };

  const handleCreateSubcategory = async (categoryId: string, subName: string) => {
    const target = categories.find((c) => c.id === categoryId);
    if (!target) return;
    if (target.subcategories.includes(subName)) return;
    const updated: CategoryRecord = {
      ...target,
      subcategories: [...target.subcategories, subName],
    };
    await saveCategoryToFirestore(updated);
    setCategories((prev) => prev.map((c) => (c.id === categoryId ? updated : c)));
    showToast(`Subcategoría "${subName}" agregada.`);
  };

  const adminDisplayName = storeSettings.adminName || 'Reyna G';
  const adminDisplayRole = storeSettings.adminRole || 'Administradora';
  const hasAdminPhoto = isSafeImageSrc(storeSettings.adminPhoto);

  // Loading auth screen
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5F7]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#111318] border-t-transparent" />
      </div>
    );
  }

  // Private Firebase Login Gate
  if (!currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5F7] px-4 py-10">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-xl">
          <div className="bg-[#111318] px-7 py-8 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white font-display text-base font-extrabold text-[#111318]">
                R
              </div>
              <div>
                <p className="font-display text-lg font-bold tracking-tight">Reyna G</p>
                <p className="text-[11px] text-[#9CA3AF]">Panel de Administrador</p>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-2 text-xs text-[#D1D5DB]">
              <Lock className="h-3.5 w-3.5 text-[#9CA3AF]" />
              <span>Acceso privado protegido por Firebase Authentication</span>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 p-7">
            {!isFirebaseConfigured && (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FEF3C7] p-3 text-xs text-[#92400E]">
                Pega tu configuración de Firebase en{' '}
                <code className="font-mono font-bold">src/firebaseConfig.ts</code> para activar el
                inicio de sesión.
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#374151]">
                Correo electrónico
              </label>
              <input
                required
                type="email"
                autoComplete="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="correo@ejemplo.com"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E7EB] px-3.5 text-sm focus:border-[#111318] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151]">Contraseña</label>
              <input
                required
                type="password"
                autoComplete="current-password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E7EB] px-3.5 text-sm focus:border-[#111318] focus:outline-none"
              />
            </div>

            {authError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEE2E2] p-3 text-xs text-[#B91C1C]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="h-11 w-full rounded-xl bg-[#111318] text-xs font-bold text-white transition-colors hover:bg-[#22242A] disabled:opacity-60"
            >
              {authLoading ? 'Verificando acceso...' : 'Entrar al panel'}
            </button>

            <div className="border-t border-[#F3F4F6] pt-4 text-center">
              <button
                type="button"
                onClick={onBackToStore}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#111318]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Volver a mi sitio web
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const navigate = (section: AdminSection) => {
    setActiveSection(section);
    setSidebarOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#111318] text-[#9CA3AF]">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between px-5 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white font-display text-sm font-extrabold text-[#111318]">
            R
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            Reyna G
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Cerrar menú"
          className="rounded-lg p-1 text-[#9CA3AF] hover:bg-[#22242A] hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Essential Menu Only */}
      <div className="flex-1 space-y-6 overflow-y-auto px-3 pb-4">
        <div>
          <p className="px-3 pb-2 text-[10px] font-semibold tracking-wider text-[#6B7280]">
            MENÚ PRINCIPAL
          </p>
          <nav className="space-y-1">
            {MAIN_NAV.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[#22242A] text-white'
                      : 'text-[#9CA3AF] hover:bg-[#1B1E26] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#1F232D] pt-5">
          <p className="px-3 pb-2 text-[10px] font-semibold tracking-wider text-[#6B7280]">
            PREFERENCIAS
          </p>
          <nav className="space-y-1">
            {PREF_NAV.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[#22242A] text-white'
                      : 'text-[#9CA3AF] hover:bg-[#1B1E26] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Links */}
      <div className="space-y-1 border-t border-[#1F232D] p-3">
        <button
          type="button"
          onClick={onBackToStore}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-[#9CA3AF] transition-colors hover:bg-[#1B1E26] hover:text-white"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span>Visitar mi sitio web</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-[#FCA5A5] transition-colors hover:bg-[#2A1B1E] hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Salir</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F5F7] text-[#111318]">
      {/* Fixed Desktop Sidebar */}
      <aside className="hidden w-[240px] shrink-0 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/55 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <aside className="h-full w-[250px] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[240px]">
        {/* Crisp White Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#E5E7EB] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] text-[#111318] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="truncate font-display text-lg font-bold text-[#111318] sm:text-xl">
              {SECTION_META[activeSection].title}
            </h1>
          </div>

          {/* Global Search */}
          <div className="hidden max-w-md flex-1 md:block">
            <div className="relative">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#9CA3AF]" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Buscar producto, SKU o pedido..."
                className="h-9 w-full rounded-xl border border-transparent bg-[#F4F5F7] pl-10 pr-4 text-xs text-[#111318] placeholder:text-[#9CA3AF] focus:border-[#E5E7EB] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Right Controls: View Mode Toggle + Notifications + Profile */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Dual View Mode Switch (Saved in Firestore, ZERO localStorage) */}
            <div
              className="inline-flex items-center rounded-xl border border-[#E5E7EB] bg-[#F4F5F7] p-0.5"
              role="group"
              aria-label="Modo de visualización"
            >
              <button
                type="button"
                onClick={() => handleToggleViewMode('mobile')}
                title="Modo Móvil (tarjetas grandes)"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'mobile'
                    ? 'bg-[#111318] text-white'
                    : 'text-[#6B7280] hover:text-[#111318]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Móvil</span>
              </button>
              <button
                type="button"
                onClick={() => handleToggleViewMode('desktop')}
                title="Modo Computadora (tabla completa)"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'desktop'
                    ? 'bg-[#111318] text-white'
                    : 'text-[#6B7280] hover:text-[#111318]'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Computadora</span>
              </button>
            </div>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notificaciones"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F9FAFB]"
              >
                <Bell className="h-4 w-4" />
                {totalAlerts > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B91C1C] px-1 text-[10px] font-bold text-white tabular-nums">
                    {totalAlerts > 9 ? '9+' : totalAlerts}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-xl">
                  <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-2.5">
                    <p className="font-display text-xs font-bold text-[#111318]">
                      Notificaciones ({totalAlerts})
                    </p>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-[#6B7280] hover:text-[#111318]"
                    >
                      Cerrar
                    </button>
                  </div>
                  <div className="mt-2.5 space-y-2 text-xs">
                    {storeSettings.notifyLowStock !== false && lowStockProducts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('productos');
                        }}
                        className="w-full rounded-xl bg-[#FEF3C7] p-2.5 text-left text-[#92400E]"
                      >
                        <strong>{lowStockProducts.length}</strong> producto(s) con stock bajo o agotado
                      </button>
                    )}
                    {pendingOrdersCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('pedidos');
                        }}
                        className="w-full rounded-xl bg-[#DBEAFE] p-2.5 text-left text-[#1D4ED8]"
                      >
                        <strong>{pendingOrdersCount}</strong> pedido(s) pendiente(s) por atender
                      </button>
                    )}
                    {totalAlerts === 0 && (
                      <p className="py-4 text-center text-[#6B7280]">Todo al día.</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 hover:bg-[#F4F5F7]"
              >
                {hasAdminPhoto ? (
                  <img
                    src={storeSettings.adminPhoto}
                    alt={adminDisplayName}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-full border border-[#E5E7EB] object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111318] text-[11px] font-bold text-white">
                    {getInitials(adminDisplayName)}
                  </div>
                )}
                <div className="hidden text-left leading-tight md:block">
                  <p className="text-xs font-bold text-[#111318]">{adminDisplayName}</p>
                  <p className="text-[10px] text-[#6B7280]">{adminDisplayRole}</p>
                </div>
                <ChevronDown className="hidden h-3.5 w-3.5 text-[#6B7280] md:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-[#E5E7EB] bg-white p-2 text-xs shadow-xl">
                  <div className="border-b border-[#F3F4F6] px-3 py-2">
                    <p className="font-bold text-[#111318]">{adminDisplayName}</p>
                    <p className="truncate text-[11px] text-[#6B7280]">{currentUser.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('configuracion');
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#374151] hover:bg-[#F4F5F7]"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    Configuración
                  </button>
                  <button
                    type="button"
                    onClick={onBackToStore}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#374151] hover:bg-[#F4F5F7]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Visitar mi sitio web
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Salir
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Global Search */}
        <div className="border-b border-[#E5E7EB] bg-white px-4 py-2.5 md:hidden">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#9CA3AF]" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Buscar producto, SKU o pedido..."
              className="h-9 w-full rounded-xl bg-[#F4F5F7] pl-9 pr-3 text-xs focus:outline-none"
            />
          </div>
        </div>

        {/* Workspace Canvas */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {firestoreRulesMissing && (
            <div className="mb-5 rounded-2xl border border-[#FDE68A] bg-[#FEF3C7] p-4 text-xs leading-relaxed text-[#92400E]">
              <p className="font-bold">
                Publica las reglas actualizadas de Firestore en "{FIREBASE_CONFIG.projectId}"
              </p>
              <p className="mt-1">
                Copia <code className="font-mono font-bold">firestore.rules</code> en{' '}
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

          {activeSection === 'panel' && (
            <AdminDashboardView
              products={products}
              orders={orders}
              currency={currency}
              lowStockThreshold={lowStockThreshold}
              viewMode={viewMode}
              onNavigate={navigate}
            />
          )}

          {activeSection === 'pedidos' && (
            <AdminOrdersView
              orders={orders}
              currency={currency}
              viewMode={viewMode}
              globalSearch={globalSearch}
              onUpdateStatus={handleUpdateOrderStatus}
            />
          )}

          {activeSection === 'productos' && (
            <AdminProductsView
              products={products}
              categories={categories}
              currency={currency}
              lowStockThreshold={lowStockThreshold}
              viewMode={viewMode}
              globalSearch={globalSearch}
              onOpenCreate={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              onOpenEdit={(p) => {
                setEditingProduct(p);
                setProductModalOpen(true);
              }}
              onQuickSave={handleSaveProduct}
              onDelete={handleDeleteProduct}
            />
          )}

          {activeSection === 'configuracion' && (
            <AdminSettingsView
              storeSettings={storeSettings}
              adminEmail={storeSettings.adminEmail || ADMIN_EMAIL}
              onSaveSettings={async (next) => {
                await saveStoreSettingsToFirestore({ ...next, adminViewMode: viewMode });
              }}
            />
          )}
        </main>
      </div>

      {/* Add / Edit Product Modal */}
      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        categories={categories}
        currency={currency}
        lowStockThreshold={lowStockThreshold}
        storeName={storeSettings.storeName || 'REYNA G'}
        onClose={() => setProductModalOpen(false)}
        onSaveProduct={handleSaveProduct}
        onCreateCategory={handleCreateCategory}
        onCreateSubcategory={handleCreateSubcategory}
      />

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[80] max-w-sm">
          <div
            className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xl ${
              toast.type === 'ok'
                ? 'border-[#A7F3D0] bg-[#111318] text-white'
                : 'border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C]'
            }`}
          >
            {toast.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}
    </div>
  );
};
