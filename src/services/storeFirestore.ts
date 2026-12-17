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
        const stock = typeof data.stock === 'number' ? data.stock : data.inStock === false ? 0 : 10;
        return {
          ...(data as Product),
          id: d.id,
          stock,
          inStock: typeof data.inStock === 'boolean' ? data.inStock : stock > 0,
          images: Array.isArray(data.images) ? data.images : [],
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
  const price = Number.isFinite(rawPrice) ? Math.max(0, Math.round(rawPrice)) : 0;
  const rawOldPrice = Number(product.oldPrice);
  const oldPrice = Number.isFinite(rawOldPrice) ? Math.max(price, Math.round(rawOldPrice)) : price;
  const discount =
    oldPrice > price ? Math.round(((oldPrice - price) / oldPrice) * 100) : Math.max(0, Math.round(Number(product.discount) || 0));
  const rawStock = Number(product.stock);
  const stock = Number.isFinite(rawStock) ? Math.max(0, Math.round(rawStock)) : 0;

  return {
    id: String(product.id).trim(),
    sku: String(product.sku || `RG-${Date.now()}`).trim().slice(0, 64),
    name: String(product.name || 'Producto REYNA G').trim().slice(0, 160),
    brand: String(product.brand || 'REYNA G').trim().slice(0, 60),
    category: product.category,
    subcategory: product.subcategory || 'Vestidos',
    description: String(product.description || '').trim().slice(0, 1200),
    price,
    oldPrice,
    discount,
    stock,
    inStock: stock > 0 && product.inStock !== false,
    rating: Number.isFinite(Number(product.rating)) ? Number(product.rating) : 4.9,
    reviewsCount: Number.isFinite(Number(product.reviewsCount)) ? Math.max(0, Math.round(Number(product.reviewsCount))) : 0,
    soldLabel: String(product.soldLabel || 'Nuevo ingreso').slice(0, 40),
    sizes: Array.isArray(product.sizes) && product.sizes.length ? product.sizes.slice(0, 12) : ['XS', 'S', 'M', 'L', 'XL'],
    colors:
      Array.isArray(product.colors) && product.colors.length
        ? product.colors.slice(0, 12).map((c) => ({
            name: String(c?.name || 'Negro'),
            hex: String(c?.hex || '#18181B'),
          }))
        : [{ name: 'Negro', hex: '#18181B' }],
    images: Array.isArray(product.images) ? product.images.filter((img) => typeof img === 'string').slice(0, 10) : [],
    garmentType: product.garmentType || 'dress',
    isFlashSale: Boolean(product.isFlashSale),
    isBestSeller: Boolean(product.isBestSeller),
    isNew: Boolean(product.isNew),
    updatedAt: nowIso,
  };
}

function sanitizeStoreSettingsPayload(settings: StoreSettings, nowIso: string): StoreSettings {
  const hexRegex = /^#[0-9a-fA-F]{6}$/;
  const rawThreshold = Number(settings.freeShippingThreshold);
  return {
    storeName: String(settings.storeName || 'REYNA G').trim().slice(0, 60) || 'REYNA G',
    promoBarText: String(settings.promoBarText || '').slice(0, 180),
    bannerBadge: String(settings.bannerBadge || '').slice(0, 40),
    bannerTitle: String(settings.bannerTitle || '').slice(0, 120),
    bannerSubtitle: String(settings.bannerSubtitle || '').slice(0, 240),
    bannerImage: String(settings.bannerImage || '').slice(0, 500),
    primaryColor: hexRegex.test(settings.primaryColor) ? settings.primaryColor : '#111111',
    accentColor: hexRegex.test(settings.accentColor) ? settings.accentColor : '#E60023',
    whatsappNumber: String(settings.whatsappNumber || '').slice(0, 30),
    freeShippingThreshold: Number.isFinite(rawThreshold) ? Math.max(0, Math.round(rawThreshold)) : 1500,
    updatedAt: nowIso,
  };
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
    await setDoc(doc(db, 'config', 'store'), payload);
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
