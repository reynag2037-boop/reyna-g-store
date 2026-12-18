import React, { useMemo, useState } from 'react';
import {
  ShoppingBag,
  CheckCircle2,
  Clock,
  XCircle,
  Download,
  Eye,
  X,
  MessageCircle,
} from 'lucide-react';
import { AdminViewMode, CurrencyCode, OrderRecord, OrderStatus } from '../../types/store';
import {
  downloadCsvFile,
  formatCurrency,
  formatMexicoDate,
  formatMexicoTime,
} from '../../utils/adminFormat';
import { KpiCard, PaginationBar, ProductThumb, StatusBadge } from './AdminUI';

interface AdminOrdersViewProps {
  orders: OrderRecord[];
  currency: CurrencyCode;
  viewMode: AdminViewMode;
  globalSearch: string;
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<void>;
}

type OrderTab = 'Todos' | 'Completados' | 'Pendientes' | 'Cancelados';

export const AdminOrdersView: React.FC<AdminOrdersViewProps> = ({
  orders,
  currency,
  viewMode,
  globalSearch,
  onUpdateStatus,
}) => {
  const [tab, setTab] = useState<OrderTab>('Todos');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const pageSize = 6;

  const counts = useMemo(() => {
    const completed = orders.filter((o) =>
      ['Completado', 'Entregado', 'Pagado'].includes(o.status)
    ).length;
    const pending = orders.filter((o) =>
      ['Pendiente', 'Procesando', 'Enviado'].includes(o.status)
    ).length;
    const cancelled = orders.filter((o) => o.status === 'Cancelado').length;
    return { total: orders.length, completed, pending, cancelled };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab === 'Completados' && !['Completado', 'Entregado', 'Pagado'].includes(o.status)) return false;
      if (tab === 'Pendientes' && !['Pendiente', 'Procesando', 'Enviado'].includes(o.status)) return false;
      if (tab === 'Cancelados' && o.status !== 'Cancelado') return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.items?.map((i) => i.name).join(' ')}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [orders, tab, globalSearch]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleExport = () => {
    downloadCsvFile(
      'reyna-g-pedidos.csv',
      ['ID Pedido', 'Cliente', 'Teléfono', 'Dirección', 'Artículos', 'Fecha', 'Total', 'Estado'],
      filtered.map((o) => [
        `#${o.orderNumber}`,
        o.customerName,
        o.customerPhone,
        o.customerAddress,
        o.items?.map((i) => `${i.quantity}x ${i.name}`).join(' | '),
        formatMexicoDate(o.createdAt),
        o.total,
        o.status,
      ])
    );
  };

  const handleChangeStatus = async (id: string, status: OrderStatus) => {
    setUpdatingId(id);
    try {
      await onUpdateStatus(id, status);
      setSelectedOrder((curr) => (curr && curr.id === id ? { ...curr, status } : curr));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#6B7280]">
          Pedidos sincronizados en tiempo real con Firebase Firestore
        </p>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 rounded-xl bg-[#111318] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#22242A] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Exportar CSV
        </button>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<ShoppingBag className="h-4 w-4" />}
          label="Total de pedidos"
          value={counts.total.toLocaleString('es-MX')}
          delta="+18.40%"
          trend="up"
        />
        <KpiCard
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="Pedidos completados"
          value={counts.completed.toLocaleString('es-MX')}
          delta="+9.15%"
          trend="up"
        />
        <KpiCard
          icon={<Clock className="h-4 w-4" />}
          label="Pedidos pendientes"
          value={counts.pending.toLocaleString('es-MX')}
          delta="+4.20%"
          trend="warn"
        />
        <KpiCard
          icon={<XCircle className="h-4 w-4" />}
          label="Pedidos cancelados"
          value={counts.cancelled.toLocaleString('es-MX')}
          delta="-2.10%"
          trend="down"
        />
      </div>

      {/* Orders Card */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="font-display text-base font-bold text-[#111318]">Lista de pedidos</h2>
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F4F5F7] p-1">
            {(['Todos', 'Completados', 'Pendientes', 'Cancelados'] as OrderTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === t
                    ? 'bg-white text-[#111318] shadow-sm'
                    : 'text-[#6B7280] hover:text-[#111318]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {paged.length === 0 ? (
          <div className="border-t border-[#F3F4F6] py-14 text-center text-xs text-[#6B7280]">
            No hay pedidos en esta categoría todavía.
          </div>
        ) : viewMode === 'mobile' ? (
          <div className="divide-y divide-[#F3F4F6] border-t border-[#F3F4F6] px-4">
            {paged.map((o) => (
              <div key={o.id} className="space-y-3 py-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono-nums text-sm font-bold text-[#111318]">
                      #{o.orderNumber}
                    </p>
                    <p className="text-xs font-medium text-[#374151]">{o.customerName}</p>
                    <p className="text-[11px] text-[#9CA3AF]">
                      {formatMexicoDate(o.createdAt)} · {formatMexicoTime(o.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={o.status} />
                </div>

                <div className="flex items-center gap-3 rounded-xl bg-[#F9FAFB] p-2.5">
                  <ProductThumb
                    image={o.items?.[0]?.image}
                    name={o.items?.[0]?.name || 'Producto'}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#111318]">
                      {o.items?.[0]?.name || 'Artículo'}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">
                      {o.items?.length || 1} artículo(s)
                    </p>
                  </div>
                  <span className="font-display text-sm font-bold text-[#111318] tabular-nums">
                    {formatCurrency(o.total, currency)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={o.status}
                    disabled={updatingId === o.id}
                    onChange={(e) => handleChangeStatus(o.id, e.target.value as OrderStatus)}
                    className="h-9 flex-1 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs font-semibold text-[#111318]"
                  >
                    {['Pendiente', 'Procesando', 'Pagado', 'Enviado', 'Entregado', 'Completado', 'Cancelado'].map(
                      (st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      )
                    )}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(o)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#111318] px-3.5 text-xs font-semibold text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Detalle
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-[#F3F4F6]">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="bg-[#F9FAFB] font-semibold text-[#6B7280]">
                <tr>
                  <th className="px-5 py-3">ID Pedido</th>
                  <th className="px-3 py-3">Cliente</th>
                  <th className="px-3 py-3">Producto</th>
                  <th className="px-3 py-3">Fecha</th>
                  <th className="px-3 py-3">Total</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {paged.map((o) => (
                  <tr key={o.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-5 py-3 font-mono-nums font-semibold text-[#111318]">
                      #{o.orderNumber}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-[#111318]">{o.customerName}</p>
                      <p className="text-[11px] text-[#9CA3AF]">{o.customerPhone}</p>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <ProductThumb
                          image={o.items?.[0]?.image}
                          name={o.items?.[0]?.name || 'Producto'}
                          size="sm"
                        />
                        <span className="max-w-[180px] truncate font-medium text-[#374151]">
                          {o.items?.[0]?.name || 'Pedido Reyna G'}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[#6B7280] whitespace-nowrap">
                      {formatMexicoDate(o.createdAt)}
                    </td>
                    <td className="px-3 py-3 font-bold text-[#111318] tabular-nums whitespace-nowrap">
                      {formatCurrency(o.total, currency)}
                    </td>
                    <td className="px-3 py-3">
                      <select
                        value={o.status}
                        disabled={updatingId === o.id}
                        onChange={(e) => handleChangeStatus(o.id, e.target.value as OrderStatus)}
                        className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111318] focus:outline-none"
                      >
                        {['Pendiente', 'Procesando', 'Pagado', 'Enviado', 'Entregado', 'Completado', 'Cancelado'].map(
                          (st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          )
                        )}
                      </select>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(o)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[11px] font-semibold text-[#374151] hover:bg-[#F4F5F7]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Ver detalle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalItems={filtered.length}
          label="pedidos"
          onPageChange={setPage}
        />
      </div>

      {/* Order Detail Drawer */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-[60] flex justify-end bg-black/45"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
              <div>
                <p className="font-mono-nums text-base font-bold text-[#111318]">
                  Pedido #{selectedOrder.orderNumber}
                </p>
                <p className="text-xs text-[#6B7280]">
                  {formatMexicoDate(selectedOrder.createdAt)} · {formatMexicoTime(selectedOrder.createdAt)} (GMT-6)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F4F5F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#6B7280]">Estado actual</span>
                <StatusBadge status={selectedOrder.status} />
              </div>

              <div className="space-y-1.5 border-t border-[#F3F4F6] pt-4">
                <p className="font-display text-sm font-bold text-[#111318]">Datos del cliente</p>
                <p className="font-semibold text-[#111318]">{selectedOrder.customerName}</p>
                <p className="text-[#6B7280]">Teléfono: {selectedOrder.customerPhone}</p>
                <p className="text-[#6B7280]">
                  Dirección: {selectedOrder.customerAddress} (CP {selectedOrder.customerZip || '—'})
                </p>
              </div>

              <div className="space-y-2 border-t border-[#F3F4F6] pt-4">
                <p className="font-display text-sm font-bold text-[#111318]">Artículos</p>
                {selectedOrder.items?.map((it, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#F9FAFB] p-3"
                  >
                    <div>
                      <p className="font-semibold text-[#111318]">{it.name}</p>
                      <p className="text-[11px] text-[#6B7280]">
                        {it.quantity}x · Talla {it.size} · {it.colorName}
                      </p>
                    </div>
                    <span className="font-bold text-[#111318] tabular-nums">
                      {formatCurrency(it.price * it.quantity, currency)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-[#F3F4F6] pt-4 tabular-nums">
                <div className="flex justify-between text-[#6B7280]">
                  <span>Subtotal</span>
                  <span>{formatCurrency(selectedOrder.subtotal, currency)}</span>
                </div>
                {selectedOrder.discountAmount > 0 && (
                  <div className="flex justify-between text-[#0F7A4A]">
                    <span>Descuento ({selectedOrder.couponCode || 'Cupón'})</span>
                    <span>-{formatCurrency(selectedOrder.discountAmount, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#6B7280]">
                  <span>Envío</span>
                  <span>
                    {selectedOrder.shippingCost === 0
                      ? 'Gratis'
                      : formatCurrency(selectedOrder.shippingCost, currency)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#E5E7EB] pt-2 font-display text-base font-bold text-[#111318]">
                  <span>Total</span>
                  <span>{formatCurrency(selectedOrder.total, currency)}</span>
                </div>
              </div>

              <div className="border-t border-[#F3F4F6] pt-4">
                <label className="block font-semibold text-[#374151]">Cambiar estado</label>
                <select
                  value={selectedOrder.status}
                  onChange={(e) =>
                    handleChangeStatus(selectedOrder.id, e.target.value as OrderStatus)
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs font-semibold text-[#111318]"
                >
                  {['Pendiente', 'Procesando', 'Pagado', 'Enviado', 'Entregado', 'Completado', 'Cancelado'].map(
                    (st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div className="border-t border-[#E5E7EB] px-6 py-4">
              <a
                href={`https://wa.me/${selectedOrder.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                  `Hola ${selectedOrder.customerName}, sobre tu pedido #${selectedOrder.orderNumber} en Reyna G por ${formatCurrency(selectedOrder.total, currency)}.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0F7A4A] text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <MessageCircle className="h-4 w-4" />
                Contactar por WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
