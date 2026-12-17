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
  stock: number;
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
  updatedAt?: string;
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
  updatedAt?: string;
}

export type OrderStatus = 'Pendiente' | 'Pagado' | 'Enviado' | 'Entregado' | 'Cancelado';

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  size: string;
  colorName: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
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
}
