export type AdminSection = 'panel' | 'pedidos' | 'productos' | 'configuracion';

export interface CategoryRecord {
  id: string;
  name: string;
  subcategories: string[];
  updatedAt?: string;
}
