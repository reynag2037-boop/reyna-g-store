export type StoreCategory = 'Mujer' | 'Hombre' | 'Niños' | 'Zapatos' | 'Accesorios';
export type StoreSubcategory = 'Vestidos' | 'Blusas' | 'Pantalones' | 'Conjuntos' | 'Zapatos' | 'Accesorios';
export type GarmentType =
  | 'dress'
  | 'wrap-dress'
  | 'blouse'
  | 'shirt'
  | 'pants'
  | 'set'
  | 'blazer-set'
  | 'kids-set'
  | 'heels'
  | 'sneakers'
  | 'bag'
  | 'earrings';

export interface ProductColor {
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: StoreCategory;
  subcategory: StoreSubcategory;
  description: string;
  price: number;
  oldPrice: number;
  discount: number;
  rating: number;
  reviewsCount: number;
  soldLabel: string;
  sizes: string[];
  colors: ProductColor[];
  inStock: boolean;
  isFlashSale?: boolean;
  isBestSeller?: boolean;
  isNew?: boolean;
  images: string[];
  garmentType: GarmentType;
  // Supplier sync metadata (optional, for products imported via Admin Link Importer)
  supplierMeta?: {
    sourceUrl: string;
    platform: 'Shopify' | 'Mercado Libre' | 'Amazon' | 'Proveedor';
    supplierBasePrice: number;
    profitMarginPct: number;
    lastCheckedAt: string;
    autoSyncEnabled: boolean;
  };
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  price: number;
  oldPrice: number;
  size: string;
  color: ProductColor;
  quantity: number;
  image?: string;
  garmentType: GarmentType;
}

export interface SyncAlert {
  id: string;
  productId: string;
  productName: string;
  timestamp: string;
  type: 'price' | 'stock' | 'ok';
  message: string;
}
