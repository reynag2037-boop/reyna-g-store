import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirebaseConfigured, OperationType } from '../firebase';
import {
  CategoryRecord,
  ConversationRecord,
  CustomerRecord,
  ReportRecord,
  SupplierRecord,
} from '../types/admin';
import { AdminViewMode, Product, StoreSettings } from '../types/store';
import {
  SEED_CATEGORIES,
  SEED_CONVERSATIONS,
  SEED_CUSTOMERS,
  SEED_REPORTS,
  SEED_SUPPLIERS,
} from '../data/adminSeed';

export function subscribeToSuppliers(
  onData: (items: SupplierRecord[], fromFirestore: boolean) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onData(SEED_SUPPLIERS, false);
    return () => {};
  }
  const q = query(collection(db, 'suppliers'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(SEED_SUPPLIERS, false);
        return;
      }
      const list = snap.docs.map((d) => ({ ...(d.data() as SupplierRecord), id: d.id }));
      onData(list, true);
    },
    () => {
      onData(SEED_SUPPLIERS, false);
    }
  );
}

export async function saveSupplierToFirestore(supplier: SupplierRecord): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `suppliers/${supplier.id}`;
  try {
    await setDoc(doc(db, 'suppliers', supplier.id), {
      ...supplier,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSupplierFromFirestore(id: string): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `suppliers/${id}`;
  try {
    await deleteDoc(doc(db, 'suppliers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeToCategories(
  onData: (items: CategoryRecord[], fromFirestore: boolean) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onData(SEED_CATEGORIES, false);
    return () => {};
  }
  const q = query(collection(db, 'categories'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(SEED_CATEGORIES, false);
        return;
      }
      const list = snap.docs.map((d) => {
        const data = d.data() as Partial<CategoryRecord>;
        return {
          id: d.id,
          name: data.name || d.id,
          subcategories: Array.isArray(data.subcategories) ? data.subcategories : [],
          updatedAt: data.updatedAt,
        };
      });
      onData(list, true);
    },
    () => {
      onData(SEED_CATEGORIES, false);
    }
  );
}

export async function saveCategoryToFirestore(category: CategoryRecord): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `categories/${category.id}`;
  try {
    await setDoc(doc(db, 'categories', category.id), {
      ...category,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeToCustomers(
  onData: (items: CustomerRecord[], fromFirestore: boolean) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onData(SEED_CUSTOMERS, false);
    return () => {};
  }
  const q = query(collection(db, 'customers'), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(SEED_CUSTOMERS, false);
        return;
      }
      const list = snap.docs.map((d) => ({ ...(d.data() as CustomerRecord), id: d.id }));
      onData(list, true);
    },
    () => {
      onData(SEED_CUSTOMERS, false);
    }
  );
}

export async function saveCustomerToFirestore(customer: CustomerRecord): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `customers/${customer.id}`;
  try {
    await setDoc(doc(db, 'customers', customer.id), {
      ...customer,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCustomerFromFirestore(id: string): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `customers/${id}`;
  try {
    await deleteDoc(doc(db, 'customers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeToConversations(
  onData: (items: ConversationRecord[], fromFirestore: boolean) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onData(SEED_CONVERSATIONS, false);
    return () => {};
  }
  const q = query(collection(db, 'conversations'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(SEED_CONVERSATIONS, false);
        return;
      }
      const list = snap.docs.map((d) => {
        const data = d.data() as ConversationRecord;
        return {
          ...data,
          id: d.id,
          messages: Array.isArray(data.messages) ? data.messages : [],
        };
      });
      onData(list, true);
    },
    () => {
      onData(SEED_CONVERSATIONS, false);
    }
  );
}

export async function saveConversationToFirestore(conv: ConversationRecord): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `conversations/${conv.id}`;
  try {
    await setDoc(doc(db, 'conversations', conv.id), conv);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeToReports(
  onData: (items: ReportRecord[], fromFirestore: boolean) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onData(SEED_REPORTS, false);
    return () => {};
  }
  const q = query(collection(db, 'reports'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(SEED_REPORTS, false);
        return;
      }
      const list = snap.docs.map((d) => ({ ...(d.data() as ReportRecord), id: d.id }));
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list, true);
    },
    () => {
      onData(SEED_REPORTS, false);
    }
  );
}

export async function saveReportToFirestore(report: ReportRecord): Promise<void> {
  if (!db) throw new Error('Firebase no está configurado.');
  const path = `reports/${report.id}`;
  try {
    await setDoc(doc(db, 'reports', report.id), report);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function persistAdminViewMode(
  currentSettings: StoreSettings,
  mode: AdminViewMode
): Promise<void> {
  if (!db) return;
  try {
    await setDoc(
      doc(db, 'config', 'store'),
      {
        storeName: currentSettings.storeName || 'REYNA G',
        primaryColor: currentSettings.primaryColor || '#111111',
        accentColor: currentSettings.accentColor || '#E60023',
        freeShippingThreshold: Number(currentSettings.freeShippingThreshold) || 1500,
        adminViewMode: mode,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Non-fatal preference persistence
  }
}

// Seeds ONLY empty auxiliary collections — NEVER overwrites or deletes existing products or orders!
export async function restoreEmptyDemoCollections(
  fallbackProducts: Product[]
): Promise<{ seeded: string[]; skipped: string[] }> {
  if (!db) throw new Error('Firebase no está configurado.');
  const seeded: string[] = [];
  const skipped: string[] = [];
  const now = new Date().toISOString();

  const checkAndSeed = async <T extends { id: string }>(
    colName: string,
    items: T[]
  ): Promise<void> => {
    const snap = await getDocs(query(collection(db!, colName), limit(1)));
    if (!snap.empty) {
      skipped.push(colName);
      return;
    }
    const batch = writeBatch(db!);
    for (const item of items) {
      batch.set(doc(db!, colName, item.id), { ...item, updatedAt: now });
    }
    await batch.commit();
    seeded.push(colName);
  };

  await checkAndSeed('suppliers', SEED_SUPPLIERS);
  await checkAndSeed('categories', SEED_CATEGORIES);
  await checkAndSeed('customers', SEED_CUSTOMERS);
  await checkAndSeed('conversations', SEED_CONVERSATIONS);
  await checkAndSeed('reports', SEED_REPORTS);

  // Only seed products if products collection is 100% empty
  const prodSnap = await getDocs(query(collection(db, 'products'), limit(1)));
  if (prodSnap.empty) {
    const batch = writeBatch(db);
    for (const p of fallbackProducts) {
      batch.set(doc(db, 'products', p.id), { ...p, updatedAt: now });
    }
    await batch.commit();
    seeded.push('products');
  } else {
    skipped.push('products');
  }

  return { seeded, skipped };
}
