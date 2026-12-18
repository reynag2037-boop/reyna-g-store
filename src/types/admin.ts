export type AdminSection =
  | 'panel'
  | 'analitica'
  | 'pedidos'
  | 'productos'
  | 'proveedores'
  | 'mensajes'
  | 'clientes'
  | 'reportes'
  | 'ayuda'
  | 'configuracion';

export interface SupplierRecord {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  city: string;
  catalogUrl: string;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  subcategories: string[];
  updatedAt?: string;
}

export type CustomerStatus = 'Frecuente' | 'Activo' | 'Nuevo' | 'Inactivo';

export interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  ordersCount: number;
  totalSpent: number;
  lastOrderDate: string;
  status: CustomerStatus;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'agent';
  text: string;
  timestamp: string;
}

export type ConversationChannel = 'general' | 'soporte';

export interface ConversationRecord {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerSegment: string;
  customerOrdersCount: number;
  customerTotalSpent: number;
  linkedOrderNumber?: string;
  linkedOrderStatus?: string;
  linkedOrderItem?: string;
  linkedOrderTotal?: number;
  linkedOrderDate?: string;
  unreadCount: number;
  channel: ConversationChannel;
  online: boolean;
  lastMessage: string;
  lastMessageAt: string;
  messages: ChatMessage[];
}

export type ReportCategory = 'Ventas' | 'Inventario' | 'Finanzas';
export type ReportFormat = 'CSV' | 'PDF';
export type ReportStatus = 'Listo' | 'Procesando';

export interface ReportRecord {
  id: string;
  name: string;
  category: ReportCategory;
  period: string;
  createdAt: string;
  format: ReportFormat;
  status: ReportStatus;
  rowsCount?: number;
}
