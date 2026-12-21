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
import { AdminViewMode, Product, StoreSettings } from '../types/store';
import {
  HOGAR_Y_COCINA_CATEGORY_NAME,
  ROPA_DE_MUJER_CATEGORY_NAME,
  SEED_CATEGORIES,
} from '../data/adminSeed';

export function normalizeCategoryKey(value: string): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function isRopaDeMujerCategory(name?: string): boolean {
  const key = normalizeCategoryKey(name || '');
  return key === normalizeCategoryKey(ROPA_DE_MUJER_CATEGORY_NAME) || key === 'mujer';
}

export function isHogarYCocinaCategory(name?: string): boolean {
  const key = normalizeCategoryKey(name || '');
  return key === normalizeCategoryKey(HOGAR_Y_COCINA_CATEGORY_NAME) || key === 'hogar y cosina';
}

const ROPA_DE_MUJER_SUBCATEGORY_ALIASES: Record<string, string[]> = {
  'vestidos de mujer': ['vestidos', 'vestido'],
  'blusas y camisas para mujer': ['blusas', 'blusa', 'camisas', 'camisa'],
  'pantalones para mujer': ['pantalones', 'pantalon'],
  'set de dos piezas para mujer': ['conjuntos', 'conjunto', 'set'],
  'faldas para mujer': ['faldas', 'falda'],
  'abrigos y chaquetas de mujer': ['abrigos', 'abrigo', 'chaquetas', 'chaqueta', 'chamarras', 'chamarra'],
  'jeans para mujer': ['jeans', 'mezclilla'],
  'playeras de mujer': ['playeras', 'playera', 'camisetas', 'camiseta'],
  'tops y playeras sin mangas de mujer': ['tops', 'top'],
  'sueteres para mujer': ['sueteres', 'sueter'],
  'sudaderas mujer': ['sudaderas', 'sudadera'],
  'shorts para mujer': ['shorts', 'short'],
  'blazers de mujer': ['blazers', 'blazer'],
  'bodys para mujer': ['bodys', 'body'],
  'monos para mujer': ['monos', 'mono'],
};

export function matchesRopaDeMujerSubcategory(
  productSubcategory: string,
  selectedSubcategory: string
): boolean {
  const prodKey = normalizeCategoryKey(productSubcategory);
  const selKey = normalizeCategoryKey(selectedSubcategory);
  if (!selKey || selKey === 'ver todo') return true;
  if (prodKey === selKey) return true;
  const aliases = ROPA_DE_MUJER_SUBCATEGORY_ALIASES[selKey];
  if (aliases && aliases.includes(prodKey)) return true;
  return false;
}

export function slugifyCategoryId(name: string): string {
  const slug = normalizeCategoryKey(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `cat-${slug || Date.now()}`;
}

function appendUniqueStrings(target: string[], incoming: string[]): void {
  const seen = new Set(target.map(normalizeCategoryKey));
  for (const raw of incoming) {
    const cleaned = (raw || '').trim();
    if (!cleaned) continue;
    const key = normalizeCategoryKey(cleaned);
    if (seen.has(key)) continue;
    seen.add(key);
    target.push(cleaned);
  }
}

/**
 * Combines default categories, Firestore categories, and categories found on
 * loaded products into a single deduplicated list so base categories never disappear.
 */
export function mergeCategories(
  defaults: CategoryRecord[],
  firestoreItems: CategoryRecord[],
  products: Product[] = []
): CategoryRecord[] {
  const map = new Map<string, CategoryRecord>();
  const order: string[] = [];

  const upsert = (cat: { id?: string; name: string; subcategories?: string[]; updatedAt?: string }) => {
    const name = (cat.name || '').trim();
    if (!name) return;
    const key = normalizeCategoryKey(name);
    if (!key) return;
    const existing = map.get(key);
    if (existing) {
      const mergedSubs = [...existing.subcategories];
      appendUniqueStrings(mergedSubs, Array.isArray(cat.subcategories) ? cat.subcategories : []);
      map.set(key, {
        ...existing,
        // Preserve Firestore document id if present so updates target the real doc
        id: existing.id || cat.id || slugifyCategoryId(name),
        subcategories: mergedSubs,
        updatedAt: cat.updatedAt || existing.updatedAt,
      });
    } else {
      const subs: string[] = [];
      appendUniqueStrings(subs, Array.isArray(cat.subcategories) ? cat.subcategories : []);
      map.set(key, {
        id: cat.id || slugifyCategoryId(name),
        name,
        subcategories: subs,
        updatedAt: cat.updatedAt,
      });
      order.push(key);
    }
  };

  // 1. Default base categories (always visible)
  defaults.forEach(upsert);
  // 2. Custom categories from Firestore (map legacy "Mujer" onto "Ropa de mujer" and fix "Hogar y cosina" typo)
  firestoreItems.forEach((cat) => {
    if (isRopaDeMujerCategory(cat.name) && normalizeCategoryKey(cat.name) === 'mujer') {
      // Skip legacy short subcategories from duplicating under Ropa de mujer
      return;
    }
    if (isHogarYCocinaCategory(cat.name)) {
      upsert({ ...cat, name: HOGAR_Y_COCINA_CATEGORY_NAME });
      return;
    }
    upsert(cat);
  });
  // 3. Any categories/subcategories already used in loaded products
  products.forEach((p) => {
    if (!p?.category?.trim()) return;
    const isHogar = isHogarYCocinaCategory(p.category);
    const isMujer = isRopaDeMujerCategory(p.category);
    upsert({
      name: isMujer
        ? ROPA_DE_MUJER_CATEGORY_NAME
        : isHogar
        ? HOGAR_Y_COCINA_CATEGORY_NAME
        : p.category,
      // Keep Hogar y cocina & Ropa de mujer strictly to their official subcategories (+ custom ones saved in Firestore)
      subcategories: !isHogar && !isMujer && p.subcategory?.trim() ? [p.subcategory] : [],
    });
  });

  return order.map((key) => map.get(key)!);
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
      // Always merge Firestore docs with default base categories
      onData(mergeCategories(SEED_CATEGORIES, list), true);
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
