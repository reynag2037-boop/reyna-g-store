import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirebaseConfigured, OperationType } from '../firebase';
import { DEFAULT_STORE_SETTINGS, INITIAL_PRODUCTS } from '../data/products';
import { OrderRecord, OrderStatus, Product, StoreSettings } from '../types/store';

function isPermissionDenied(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  const msg = err instanceof Error ? err.message : String(err);
  return code === 'permission-denied' || msg.includes('Missing or insufficient permissions');
}

export function subscribeToStoreSettings(
  onData: (settings: StoreSettings, permissionsBlocked?: boolean) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onData(DEFAULT_STORE_SETTINGS, false);
    return () => {};
  }

  const ref = doc(db, 'config', 'store');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData({ ...DEFAULT_STORE_SETTINGS, ...(snap.data() as Partial<StoreSettings>) }, false);
      } else {
        onData(DEFAULT_STORE_SETTINGS, false);
      }
    },
    (err) => {
      // Fallback smoothly to default store settings until Firestore rules are published in Firebase Console
      onData(DEFAULT_STORE_SETTINGS, isPermissionDenied(err));
    }
  );
}

export function subscribeToProducts(
  onData: (products: Product[], fromFirestore: boolean, permissionsBlocked?: boolean) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onData(INITIAL_PRODUCTS, false, false);
    return () => {};
  }

  const q = query(collection(db, 'products'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData([], true, false);
        return;
      }
      const list: Product[] = snapshot.docs.map((d) => {
        const data = d.data() as Partial<Product>;
        const rawStock = typeof data.stock === 'number' ? data.stock : 0;
        const gallery =
          Array.isArray(data.imagenes) && data.imagenes.length > 0
            ? data.imagenes.filter((u): u is string => typeof u === 'string')
            : Array.isArray(data.images)
            ? data.images.filter((u): u is string => typeof u === 'string')
            : [];
        const disponible =
          typeof data.disponible === 'boolean'
            ? data.disponible
            : typeof data.inStock === 'boolean'
            ? data.inStock
            : true;
        return {
          ...(data as Product),
          id: d.id,
          stock: rawStock,
          inStock: disponible,
          disponible,
          images: gallery,
          imagenes: gallery,
          sizes: Array.isArray(data.sizes) && data.sizes.length ? data.sizes : ['XS', 'S', 'M', 'L', 'XL'],
          colors:
            Array.isArray(data.colors) && data.colors.length
              ? data.colors
              : [{ name: 'Negro', hex: '#18181B' }],
        };
      });
      onData(list, true, false);
    },
    (err) => {
      // Fallback smoothly to initial catalog until Firestore rules are published in Firebase Console
      onData(INITIAL_PRODUCTS, false, isPermissionDenied(err));
    }
  );
}

export function subscribeToOrders(
  onData: (orders: OrderRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onData([]);
    return () => {};
  }

  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: OrderRecord[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<OrderRecord, 'id'>),
        id: d.id,
      }));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

function sanitizeProductPayload(product: Product, nowIso: string): Product {
  const rawPrice = Number(product.price);
  const price = Number.isFinite(rawPrice) ? Math.max(0, Math.round(rawPrice * 100) / 100) : 0;
  const rawOldPrice = Number(product.oldPrice);
  const oldPrice = Number.isFinite(rawOldPrice) ? Math.max(price, Math.round(rawOldPrice * 100) / 100) : price;
  const discount =
    oldPrice > price ? Math.round(((oldPrice - price) / oldPrice) * 100) : Math.max(0, Math.round(Number(product.discount) || 0));
  const rawStock = Number(product.stock);
  const stock = Number.isFinite(rawStock) ? Math.max(0, Math.round(rawStock)) : 0;
  const available =
    typeof product.disponible === 'boolean' ? product.disponible : product.inStock !== false;
  const gallerySource =
    Array.isArray(product.imagenes)
      ? product.imagenes
      : Array.isArray(product.images)
      ? product.images
      : [];
  const gallery = gallerySource
    .filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
    .slice(0, 15);

  const base: Product = {
    id: String(product.id).trim(),
    sku: String(product.sku || `RG-${Date.now()}`).trim().slice(0, 64),
    name: String(product.name || 'Producto Reyna G').trim().slice(0, 180),
    brand: String(product.brand || 'REYNA G').trim().slice(0, 60),
    category: String(product.category || 'Mujer').trim().slice(0, 80),
    subcategory: String(product.subcategory || 'General').trim().slice(0, 80),
    description: String(product.description || '').trim().slice(0, 1600),
    price,
    oldPrice,
    discount,
    stock,
    inStock: available,
    disponible: available,
    rating: Number.isFinite(Number(product.rating)) ? Number(product.rating) : 4.9,
    reviewsCount: Number.isFinite(Number(product.reviewsCount)) ? Math.max(0, Math.round(Number(product.reviewsCount))) : 0,
    soldLabel: String(product.soldLabel || 'Nuevo ingreso').slice(0, 40),
    sizes: Array.isArray(product.sizes) && product.sizes.length ? product.sizes.slice(0, 20) : ['XS', 'S', 'M', 'L', 'XL'],
    colors:
      Array.isArray(product.colors) && product.colors.length
        ? product.colors.slice(0, 20).map((c) => ({
            name: String(c?.name || 'Negro'),
            hex: String(c?.hex || '#18181B'),
          }))
        : [{ name: 'Negro', hex: '#18181B' }],
    images: gallery,
    imagenes: gallery,
    garmentType: product.garmentType || 'dress',
    isFlashSale: Boolean(product.isFlashSale),
    isBestSeller: Boolean(product.isBestSeller),
    isNew: Boolean(product.isNew),
    createdAt: product.createdAt || nowIso,
    updatedAt: nowIso,
  };

  if (typeof product.costPrice === 'number' && Number.isFinite(product.costPrice)) {
    base.costPrice = Math.max(0, Math.round(product.costPrice * 100) / 100);
  }
  if (typeof product.minStock === 'number' && Number.isFinite(product.minStock)) {
    base.minStock = Math.max(0, Math.round(product.minStock));
  }
  if (typeof product.soldCount === 'number' && Number.isFinite(product.soldCount)) {
    base.soldCount = Math.max(0, Math.round(product.soldCount));
  }
  if (product.supplierId) base.supplierId = String(product.supplierId).slice(0, 128);
  if (product.supplierName) base.supplierName = String(product.supplierName).slice(0, 120);
  if (product.supplierUrl) base.supplierUrl = String(product.supplierUrl).slice(0, 500);
  if (product.supplierPhone) base.supplierPhone = String(product.supplierPhone).slice(0, 40);
  if (product.tagColor) base.tagColor = String(product.tagColor).slice(0, 20);
  if (product.status) base.status = String(product.status).slice(0, 40);
  if (product.color?.trim()) base.color = String(product.color).trim().slice(0, 60);
  if (product.talla?.trim()) base.talla = String(product.talla).trim().slice(0, 40);
  if (product.material?.trim()) base.material = String(product.material).trim().slice(0, 120);
  if (product.temporada?.trim()) base.temporada = String(product.temporada).trim().slice(0, 80);
  if (product.tipoImpresion?.trim()) base.tipoImpresion = String(product.tipoImpresion).trim().slice(0, 80);
  if (product.elasticidadTela?.trim()) base.elasticidadTela = String(product.elasticidadTela).trim().slice(0, 80);
  if (product.transparencia?.trim()) base.transparencia = String(product.transparencia).trim().slice(0, 80);
  if (product.tipoCorte?.trim()) base.tipoCorte = String(product.tipoCorte).trim().slice(0, 80);
  if (product.estiloCuello?.trim()) base.estiloCuello = String(product.estiloCuello).trim().slice(0, 80);
  if (product.estampado?.trim()) base.estampado = String(product.estampado).trim().slice(0, 80);
  if (product.instruccionesCuidado?.trim()) base.instruccionesCuidado = String(product.instruccionesCuidado).trim().slice(0, 120);
  if (product.metodoTejido?.trim()) base.metodoTejido = String(product.metodoTejido).trim().slice(0, 80);
  if (product.attributes && typeof product.attributes === 'object') {
    const cleanAttrs: Record<string, string> = {};
    let count = 0;
    for (const [k, v] of Object.entries(product.attributes)) {
      if (count >= 40) break;
      const cleanKey = String(k || '').trim().slice(0, 80);
      const cleanVal = String(v ?? '').trim().slice(0, 160);
      if (!cleanKey || !cleanVal) continue;
      cleanAttrs[cleanKey] = cleanVal;
      count += 1;
    }
    if (count > 0) base.attributes = cleanAttrs;
  }

  return base;
}

function sanitizeStoreSettingsPayload(settings: StoreSettings, nowIso: string): StoreSettings {
  const hexRegex = /^#[0-9a-fA-F]{6}$/;
  const rawThreshold = Number(settings.freeShippingThreshold);
  const rawLowStock = Number(settings.lowStockThreshold);
  const currency = settings.currency === 'USD' || settings.currency === 'EUR' ? settings.currency : 'MXN';
  const adminViewMode = settings.adminViewMode === 'mobile' || settings.adminViewMode === 'desktop' ? settings.adminViewMode : undefined;

  const payload: StoreSettings = {
    storeName: String(settings.storeName || 'REYNA G').trim().slice(0, 80) || 'REYNA G',
    promoBarText: String(settings.promoBarText || '').slice(0, 180),
    bannerBadge: String(settings.bannerBadge || '').slice(0, 40),
    bannerTitle: String(settings.bannerTitle || '').slice(0, 120),
    bannerSubtitle: String(settings.bannerSubtitle || '').slice(0, 240),
    bannerImage: String(settings.bannerImage || '').slice(0, 500),
    primaryColor: hexRegex.test(settings.primaryColor) ? settings.primaryColor : '#111111',
    accentColor: hexRegex.test(settings.accentColor) ? settings.accentColor : '#E60023',
    whatsappNumber: String(settings.whatsappNumber || '').slice(0, 30),
    freeShippingThreshold: Number.isFinite(rawThreshold) ? Math.max(0, Math.round(rawThreshold)) : 1500,
    currency,
    language: String(settings.language || 'Español (Latinoamérica)').slice(0, 40),
    timezone: String(settings.timezone || 'GMT-6 (Ciudad de México)').slice(0, 60),
    lowStockThreshold: Number.isFinite(rawLowStock) ? Math.max(0, Math.round(rawLowStock)) : 20,
    notifyLowStock: settings.notifyLowStock ?? true,
    notifyDailySummary: settings.notifyDailySummary ?? true,
    notifyCustomerMessages: settings.notifyCustomerMessages ?? true,
    updatedAt: nowIso,
  };

  if (adminViewMode) payload.adminViewMode = adminViewMode;
  if (settings.adminName !== undefined) payload.adminName = String(settings.adminName).slice(0, 80);
  if (settings.adminRole !== undefined) payload.adminRole = String(settings.adminRole).slice(0, 80);
  if (settings.adminEmail !== undefined) payload.adminEmail = String(settings.adminEmail).slice(0, 120);
  if (settings.adminPhone !== undefined) payload.adminPhone = String(settings.adminPhone).slice(0, 30);
  if (settings.adminPhoto !== undefined) payload.adminPhoto = String(settings.adminPhoto).slice(0, 500);
  if (settings.businessRfc !== undefined) payload.businessRfc = String(settings.businessRfc).slice(0, 30);
  if (settings.businessAddress !== undefined) payload.businessAddress = String(settings.businessAddress).slice(0, 200);
  if (settings.billingEmail !== undefined) payload.billingEmail = String(settings.billingEmail).slice(0, 120);
  if (settings.invoiceSeries !== undefined) payload.invoiceSeries = String(settings.invoiceSeries).slice(0, 20);

  return payload;
}

export async function saveProductToFirestore(product: Product): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `products/${product.id}`;
  try {
    const payload = sanitizeProductPayload(product, new Date().toISOString());
    await setDoc(doc(db, 'products', payload.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateProductInFirestore(
  productId: string,
  patch: Partial<Product>
): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedInitialCatalogToFirestore(products: Product[]): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const now = new Date().toISOString();

  try {
    const batch = writeBatch(db);
    for (const p of products) {
      const payload = sanitizeProductPayload(p, now);
      batch.set(doc(db, 'products', payload.id), payload);
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products');
  }

  try {
    const configPayload = sanitizeStoreSettingsPayload(DEFAULT_STORE_SETTINGS, now);
    await setDoc(doc(db, 'config', 'store'), configPayload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'config/store');
  }
}

export async function saveStoreSettingsToFirestore(settings: StoreSettings): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = 'config/store';
  try {
    const payload = sanitizeStoreSettingsPayload(settings, new Date().toISOString());
    await setDoc(doc(db, 'config', 'store'), payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createCustomerOrderInFirestore(
  orderData: Omit<OrderRecord, 'id'>
): Promise<string> {
  const orderId = `ord-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;
  if (!db) {
    return orderId;
  }
  const path = `orders/${orderId}`;
  try {
    await setDoc(doc(db, 'orders', orderId), orderData);
    return orderId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
