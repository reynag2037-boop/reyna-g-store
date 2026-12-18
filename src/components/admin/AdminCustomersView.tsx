import React, { useMemo, useState } from 'react';
import {
  Users,
  UserPlus,
  Repeat,
  Wallet,
  Plus,
  Trash2,
  X,
  Save,
  MessageCircle,
} from 'lucide-react';
import { CustomerRecord, CustomerStatus } from '../../types/admin';
import { AdminViewMode, CurrencyCode } from '../../types/store';
import { formatCurrency, formatMexicoDate, getInitials } from '../../utils/adminFormat';
import { ConfirmDialog, KpiCard, PaginationBar, StatusBadge } from './AdminUI';

interface AdminCustomersViewProps {
  customers: CustomerRecord[];
  currency: CurrencyCode;
  viewMode: AdminViewMode;
  globalSearch: string;
  onSaveCustomer: (customer: CustomerRecord) => Promise<void>;
  onDeleteCustomer: (id: string) => Promise<void>;
}

type CustomerTab = 'Todos' | 'Frecuentes' | 'Nuevos' | 'Inactivos';

export const AdminCustomersView: React.FC<AdminCustomersViewProps> = ({
  customers,
  currency,
  viewMode,
  globalSearch,
  onSaveCustomer,
  onDeleteCustomer,
}) => {
  const [segmentFilter, setSegmentFilter] = useState('Todos');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [tab, setTab] = useState<CustomerTab>('Todos');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<CustomerRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    city: 'Ciudad de México',
    status: 'Nuevo' as CustomerStatus,
  });

  const pageSize = 6;

  const stats = useMemo(() => {
    const frequent = customers.filter((c) => c.status === 'Frecuente').length;
    const newer = customers.filter((c) => c.status === 'Nuevo').length;
    const avg =
      customers.length > 0
        ? customers.reduce((s, c) => s + (c.totalSpent || 0), 0) / customers.length
        : 0;
    return { total: customers.length, frequent, newer, avg };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return customers.filter((c) => {
      if (tab === 'Frecuentes' && c.status !== 'Frecuente') return false;
      if (tab === 'Nuevos' && c.status !== 'Nuevo') return false;
      if (tab === 'Inactivos' && c.status !== 'Inactivo') return false;
      if (segmentFilter !== 'Todos' && c.status !== segmentFilter) return false;
      if (statusFilter !== 'Todos' && c.status !== statusFilter) return false;
      if (q) {
        return `${c.name} ${c.email} ${c.phone} ${c.city}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [customers, tab, segmentFilter, statusFilter, globalSearch]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await onSaveCustomer({
        id: `cli-${Date.now()}`,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        ordersCount: 0,
        totalSpent: 0,
        lastOrderDate: new Date().toISOString(),
        status: form.status,
        createdAt: new Date().toISOString(),
      });
      setForm({ name: '', email: '', phone: '', city: 'Ciudad de México', status: 'Nuevo' });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={segmentFilter}
            onChange={(e) => {
              setSegmentFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#111318]"
          >
            <option value="Todos">Segmento: Todos</option>
            <option value="Frecuente">Frecuente</option>
            <option value="Activo">Activo</option>
            <option value="Nuevo">Nuevo</option>
            <option value="Inactivo">Inactivo</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#111318]"
          >
            <option value="Todos">Estado: Todos</option>
            <option value="Frecuente">Frecuente</option>
            <option value="Activo">Activo</option>
            <option value="Nuevo">Nuevo</option>
            <option value="Inactivo">Inactivo</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#111318] px-4 text-xs font-semibold text-white hover:bg-[#22242A]"
        >
          <Plus className="h-4 w-4" />
          Agregar cliente
        </button>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<Users className="h-4 w-4" />}
          label="Total de clientes"
          value={stats.total.toLocaleString('es-MX')}
          delta="+14.20%"
          trend="up"
        />
        <KpiCard
          icon={<UserPlus className="h-4 w-4" />}
          label="Nuevos clientes"
          value={stats.newer.toLocaleString('es-MX')}
          delta="+18.50%"
          trend="up"
        />
        <KpiCard
          icon={<Repeat className="h-4 w-4" />}
          label="Clientes frecuentes"
          value={stats.frequent.toLocaleString('es-MX')}
          delta="+6.60%"
          trend="up"
        />
        <KpiCard
          icon={<Wallet className="h-4 w-4" />}
          label="Gasto promedio"
          value={formatCurrency(stats.avg, currency)}
          delta="+9.40%"
          trend="up"
        />
      </div>

      {/* Directory Table */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="font-display text-base font-bold text-[#111318]">
            Directorio de clientes
          </h2>
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F4F5F7] p-1">
            {(['Todos', 'Frecuentes', 'Nuevos', 'Inactivos'] as CustomerTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  tab === t ? 'bg-white text-[#111318] shadow-sm' : 'text-[#6B7280]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {paged.length === 0 ? (
          <p className="border-t border-[#F3F4F6] py-12 text-center text-xs text-[#6B7280]">
            No se encontraron clientes.
          </p>
        ) : viewMode === 'mobile' ? (
          <div className="divide-y divide-[#F3F4F6] border-t border-[#F3F4F6] px-4">
            {paged.map((c) => (
              <div key={c.id} className="space-y-3 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#111318] text-xs font-bold text-white">
                    {getInitials(c.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#111318]">{c.name}</p>
                    <p className="truncate text-xs text-[#6B7280]">{c.email}</p>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
                <div className="flex items-center justify-between text-xs text-[#4B5563] tabular-nums">
                  <span>{c.phone}</span>
                  <span>
                    {c.ordersCount} pedidos ·{' '}
                    <strong className="text-[#111318]">
                      {formatCurrency(c.totalSpent, currency)}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#F3F4F6] pt-2 text-[11px] text-[#9CA3AF]">
                  <span>Última compra: {formatMexicoDate(c.lastOrderDate)}</span>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(c)}
                    className="font-semibold text-[#B91C1C]"
                  >
                    Eliminar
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
                  <th className="px-5 py-3">Cliente</th>
                  <th className="px-3 py-3">Teléfono</th>
                  <th className="px-3 py-3">Pedidos</th>
                  <th className="px-3 py-3">Gasto total</th>
                  <th className="px-3 py-3">Última compra</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {paged.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111318] text-[11px] font-bold text-white">
                          {getInitials(c.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#111318]">{c.name}</p>
                          <p className="text-[11px] text-[#9CA3AF]">{c.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[#374151] whitespace-nowrap">{c.phone}</td>
                    <td className="px-3 py-3 font-semibold text-[#111318] tabular-nums">
                      {c.ordersCount}
                    </td>
                    <td className="px-3 py-3 font-bold text-[#111318] tabular-nums whitespace-nowrap">
                      {formatCurrency(c.totalSpent, currency)}
                    </td>
                    <td className="px-3 py-3 text-[#6B7280] whitespace-nowrap">
                      {formatMexicoDate(c.lastOrderDate)}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {c.phone && (
                          <a
                            href={`https://wa.me/${c.phone.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            title="WhatsApp"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#0F7A4A] hover:bg-[#E6F7EE]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setPendingDelete(c)}
                          title="Eliminar"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#6B7280] hover:border-[#FECACA] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
          label="clientes"
          onPageChange={setPage}
        />
      </div>

      {/* Add Customer Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="font-display text-base font-bold text-[#111318]">
                Agregar nuevo cliente
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F4F5F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#374151]">Nombre completo *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-semibold text-[#374151]">Correo electrónico</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 focus:outline-none"
                />
              </div>
              <div>
                <label className="font-semibold text-[#374151]">Teléfono / WhatsApp</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+52 55..."
                  className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#374151]">Ciudad</label>
                  <input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#374151]">Segmento</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as CustomerStatus })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-2.5 focus:outline-none"
                  >
                    <option value="Nuevo">Nuevo</option>
                    <option value="Activo">Activo</option>
                    <option value="Frecuente">Frecuente</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-[#E5E7EB] px-4 py-2 font-semibold text-[#374151]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#111318] px-4 py-2 font-semibold text-white disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  Guardar cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Eliminar cliente"
        description={`¿Eliminar a "${pendingDelete?.name || ''}" del directorio?`}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (pendingDelete) {
            await onDeleteCustomer(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
};
