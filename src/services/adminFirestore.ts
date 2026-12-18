import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirebaseConfigured, OperationType } from '../firebase';
import { CategoryRecord } from '../types/admin';
import { AdminViewMode, StoreSettings } from '../types/store';
import { SEED_CATEGORIES } from '../data/adminSeed';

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
