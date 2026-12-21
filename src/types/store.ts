export type StoreCategory = 'Ropa de mujer' | 'Mujer' | 'Hombre' | 'Niños' | 'Zapatos' | 'Accesorios' | 'Hogar y cocina';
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
  category: string;
  subcategory: string;
  description: string;
  price: number;
  oldPrice: number;
  costPrice?: number;
  discount: number;
  stock: number;
  minStock?: number;
  soldCount?: number;
  supplierId?: string;
  supplierName?: string;
  supplierUrl?: string;
  supplierPhone?: string;
  tagColor?: string;
  status?: string;
  rating: number;
  reviewsCount: number;
  soldLabel: string;
  sizes: string[];
  colors: ProductColor[];
  inStock: boolean;
  disponible?: boolean;
  isFlashSale?: boolean;
  isBestSeller?: boolean;
  isNew?: boolean;
  images: string[];
  imagenes?: string[];
  garmentType: GarmentType;
  // Optional filter attributes for "Ropa de mujer"
  color?: string;
  talla?: string;
  material?: string;
  temporada?: string;
  tipoImpresion?: string;
  elasticidadTela?: string;
  transparencia?: string;
  tipoCorte?: string;
  estiloCuello?: string;
  estampado?: string;
  instruccionesCuidado?: string;
  metodoTejido?: string;
  // Modular optional attributes for "Hogar y cocina" (and extensible categories)
  attributes?: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
}

export type RopaDeMujerFilterKey =
  | 'color'
  | 'talla'
  | 'material'
  | 'temporada'
  | 'tipoImpresion'
  | 'elasticidadTela'
  | 'transparencia'
  | 'tipoCorte'
  | 'estiloCuello'
  | 'estampado'
  | 'instruccionesCuidado'
  | 'metodoTejido';

export type RopaDeMujerFilters = Partial<Record<RopaDeMujerFilterKey, string>> & {
  minRating?: number;
};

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

export type AdminViewMode = 'mobile' | 'desktop';
export type CurrencyCode = 'MXN' | 'USD' | 'EUR';

export interface StoreSettings {
  storeName: string;
  promoBarText: string;
  bannerBadge: string;
  bannerTitle: string;
  bannerSubtitle: string;
  bannerImage: string;
  primaryColor: string;
  accentColor: string;
  whatsappNumber: string;
  freeShippingThreshold: number;
  // Extended admin preferences (optional for backwards compatibility with existing Firestore doc)
  adminViewMode?: AdminViewMode;
  adminName?: string;
  adminRole?: string;
  adminEmail?: string;
  adminPhone?: string;
  adminPhoto?: string;
  language?: string;
  currency?: CurrencyCode;
  timezone?: string;
  lowStockThreshold?: number;
  notifyLowStock?: boolean;
  notifyDailySummary?: boolean;
  notifyCustomerMessages?: boolean;
  businessRfc?: string;
  businessAddress?: string;
  billingEmail?: string;
  invoiceSeries?: string;
  updatedAt?: string;
}

export type OrderStatus = 'Pendiente' | 'Procesando' | 'Pagado' | 'Enviado' | 'Entregado' | 'Completado' | 'Cancelado';

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  size: string;
  colorName: string;
  image?: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  customerAddress: string;
  customerZip: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  notes?: string;
}
