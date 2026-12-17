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

export async function saveProductToFirestore(product: Product): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `products/${product.id}`;
  try {
    const cleanStock = Math.max(0, Math.round(product.stock));
    const payload: Product = {
      ...product,
      stock: cleanStock,
      inStock: cleanStock > 0 && product.inStock,
      updatedAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'products', product.id), payload);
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
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    for (const p of products) {
      const ref = doc(db, 'products', p.id);
      batch.set(ref, {
        ...p,
        updatedAt: now,
      });
    }
    const configRef = doc(db, 'config', 'store');
    batch.set(configRef, { ...DEFAULT_STORE_SETTINGS, updatedAt: now }, { merge: true });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products');
  }
}

export async function saveStoreSettingsToFirestore(settings: StoreSettings): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = 'config/store';
  try {
    await setDoc(doc(db, 'config', 'store'), {
      ...settings,
      updatedAt: new Date().toISOString(),
    });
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
