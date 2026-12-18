import React, { useMemo, useState } from 'react';
import {
  Plus,
  ExternalLink,
  MapPin,
  Phone,
  Mail,
  Edit3,
  Trash2,
  Package,
  X,
  Save,
} from 'lucide-react';
import { SupplierRecord } from '../../types/admin';
import { Product } from '../../types/store';
import { isSafeHttpUrl } from '../../utils/adminFormat';
import { ConfirmDialog } from './AdminUI';

interface AdminSuppliersViewProps {
  suppliers: SupplierRecord[];
  products: Product[];
  globalSearch: string;
  onSaveSupplier: (supplier: SupplierRecord) => Promise<void>;
  onDeleteSupplier: (id: string) => Promise<void>;
  onViewSupplierProducts: (supplierId: string) => void;
}

const EMPTY_SUPPLIER: Omit<SupplierRecord, 'id'> = {
  name: '',
  contactName: '',
  phone: '',
  email: '',
  city: '',
  catalogUrl: '',
  notes: '',
};

export const AdminSuppliersView: React.FC<AdminSuppliersViewProps> = ({
  suppliers,
  products,
  globalSearch,
  onSaveSupplier,
  onDeleteSupplier,
  onViewSupplierProducts,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<SupplierRecord, 'id'>>({ ...EMPTY_SUPPLIER });
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<SupplierRecord | null>(null);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) =>
      `${s.name} ${s.contactName} ${s.city} ${s.email} ${s.notes}`.toLowerCase().includes(q)
    );
  }, [suppliers, globalSearch]);

  const countBySupplier = (sup: SupplierRecord) =>
    products.filter(
      (p) => p.supplierId === sup.id || (p.supplierName && p.supplierName.toLowerCase() === sup.name.toLowerCase())
    ).length;

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_SUPPLIER });
    setModalOpen(true);
  };

  const openEdit = (s: SupplierRecord) => {
    setEditingId(s.id);
    setForm({
      name: s.name,
      contactName: s.contactName,
      phone: s.phone,
      email: s.email,
      city: s.city,
      catalogUrl: s.catalogUrl,
      notes: s.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await onSaveSupplier({
        id: editingId || `sup-${Date.now()}`,
        ...form,
        name: form.name.trim(),
        catalogUrl: isSafeHttpUrl(form.catalogUrl) ? form.catalogUrl.trim() : '',
        createdAt: editingId ? undefined : new Date().toISOString(),
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#6B7280]">
            Administra quién te surte cada producto, sus enlaces de catálogo y notas de compra
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#111318] px-4 text-xs font-semibold text-white hover:bg-[#22242A]"
        >
          <Plus className="h-4 w-4" />
          Agregar proveedor
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D1D5DB] bg-white py-14 text-center">
          <p className="font-display text-sm font-bold text-[#111318]">
            Aún no hay proveedores registrados
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            Agrega tu primer proveedor para vincular sus productos y links de catálogo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((s) => {
            const totalProds = countBySupplier(s);
            const hasUrl = isSafeHttpUrl(s.catalogUrl);

            return (
              <div
                key={s.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-base font-bold text-[#111318]">
                        {s.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6B7280]">
                        Contacto: {s.contactName || 'Sin asignar'}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DBEAFE] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] whitespace-nowrap shrink-0">
                      <Package className="h-3 w-3" />
                      {totalProds} prod.
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-[#4B5563]">
                    {s.phone && (
                      <p className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-[#9CA3AF]" />
                        <span>{s.phone}</span>
                      </p>
                    )}
                    {s.email && (
                      <p className="flex items-center gap-2 truncate">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                        <span className="truncate">{s.email}</span>
                      </p>
                    )}
                    {s.city && (
                      <p className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-[#9CA3AF]" />
                        <span>{s.city}</span>
                      </p>
                    )}
                  </div>

                  {s.notes && (
                    <p className="mt-3 rounded-xl bg-[#F9FAFB] p-3 text-[11px] leading-relaxed text-[#6B7280]">
                      {s.notes}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F4F6] pt-3.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewSupplierProducts(s.id)}
                      className="rounded-lg bg-[#111318] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#22242A]"
                    >
                      Ver productos
                    </button>
                    {hasUrl && (
                      <a
                        href={s.catalogUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#F4F5F7]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Ver link
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      aria-label="Editar proveedor"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F4F5F7]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(s)}
                      aria-label="Eliminar proveedor"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#6B7280] hover:border-[#FECACA] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Supplier Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="font-display text-base font-bold text-[#111318]">
                {editingId ? 'Editar proveedor' : 'Nuevo proveedor'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F4F5F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="font-semibold text-[#374151]">Nombre / Empresa *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 focus:border-[#111318] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#374151]">Contacto</label>
                  <input
                    value={form.contactName}
                    onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#374151]">Teléfono / WhatsApp</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 focus:outline-none"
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
                  <label className="font-semibold text-[#374151]">Ciudad / Dirección</label>
                  <input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold text-[#374151]">Link / URL del catálogo</label>
                  <input
                    type="url"
                    value={form.catalogUrl}
                    onChange={(e) => setForm({ ...form, catalogUrl: e.target.value })}
                    placeholder="https://..."
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold text-[#374151]">
                    Notas (mínimo de compra, días de entrega)
                  </label>
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] p-3 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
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
                  {saving ? 'Guardando...' : 'Guardar proveedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Eliminar proveedor"
        description={`¿Eliminar "${pendingDelete?.name || ''}"? Los productos vinculados seguirán intactos.`}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (pendingDelete) {
            await onDeleteSupplier(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
};
