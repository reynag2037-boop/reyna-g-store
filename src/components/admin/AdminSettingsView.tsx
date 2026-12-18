import React, { useEffect, useState } from 'react';
import { Save, CheckCircle2, AlertCircle } from 'lucide-react';
import { CurrencyCode, StoreSettings } from '../../types/store';
import { getInitials, isSafeImageSrc } from '../../utils/adminFormat';

interface AdminSettingsViewProps {
  storeSettings: StoreSettings;
  adminEmail: string;
  onSaveSettings: (settings: StoreSettings) => Promise<void>;
}

type SettingsTab = 'Perfil' | 'Empresa y tienda' | 'Notificaciones';

export const AdminSettingsView: React.FC<AdminSettingsViewProps> = ({
  storeSettings,
  adminEmail,
  onSaveSettings,
}) => {
  const [subTab, setSubTab] = useState<SettingsTab>('Perfil');
  const [draft, setDraft] = useState<StoreSettings>(storeSettings);
  const [saving, setSaving] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setDraft(storeSettings);
  }, [storeSettings]);

  useEffect(() => {
    setPhotoFailed(false);
  }, [draft.adminPhoto]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveSettings(draft);
      setFeedback({
        type: 'ok',
        text: 'Cambios guardados en Firebase Firestore.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudieron guardar los cambios.',
      });
    } finally {
      setSaving(false);
    }
  };

  const ToggleRow: React.FC<{
    title: string;
    subtitle: string;
    checked: boolean;
    onChange: (val: boolean) => void;
  }> = ({ title, subtitle, checked, onChange }) => (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div>
        <p className="text-xs font-bold text-[#111318]">{title}</p>
        <p className="text-[11px] text-[#6B7280]">{subtitle}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-[#111318]' : 'bg-[#D1D5DB]'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'left-[22px]' : 'left-0.5'
          }`}
        />
      </button>
    </div>
  );

  const showPhoto = isSafeImageSrc(draft.adminPhoto) && !photoFailed;

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* 3 Tabs */}
      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white p-1.5">
        <div className="flex min-w-max items-center gap-1">
          {(['Perfil', 'Empresa y tienda', 'Notificaciones'] as SettingsTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSubTab(t)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === t
                  ? 'bg-[#F4F5F7] text-[#111318]'
                  : 'text-[#6B7280] hover:text-[#111318]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Main Card */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        {subTab === 'Perfil' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-base font-bold text-[#111318]">Perfil</h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Foto y datos de contacto de la cuenta administradora
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {showPhoto ? (
                <img
                  src={draft.adminPhoto}
                  alt={draft.adminName || 'Reyna G'}
                  referrerPolicy="no-referrer"
                  onError={() => setPhotoFailed(true)}
                  className="h-14 w-14 rounded-full border border-[#E5E7EB] object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#111318] font-display text-lg font-bold text-white">
                  {getInitials(draft.adminName || 'Reyna G')}
                </div>
              )}
              <div className="min-w-[220px] flex-1">
                <label className="block text-xs font-semibold text-[#374151]">
                  URL de foto de perfil (opcional)
                </label>
                <input
                  type="url"
                  value={draft.adminPhoto ?? ''}
                  onChange={(e) => setDraft({ ...draft, adminPhoto: e.target.value })}
                  placeholder="https://..."
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs focus:border-[#111318] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  Nombre completo
                </label>
                <input
                  value={draft.adminName ?? 'Reyna G'}
                  onChange={(e) => setDraft({ ...draft, adminName: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Correo</label>
                <input
                  type="email"
                  value={draft.adminEmail ?? adminEmail}
                  onChange={(e) => setDraft({ ...draft, adminEmail: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Teléfono</label>
                <input
                  value={draft.adminPhone ?? draft.whatsappNumber}
                  onChange={(e) => setDraft({ ...draft, adminPhone: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs focus:border-[#111318] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {subTab === 'Empresa y tienda' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#111318]">
                Empresa y tienda
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Nombre, moneda, idioma, zona horaria y datos de la tienda pública
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Nombre</label>
                <input
                  value={draft.storeName}
                  onChange={(e) => setDraft({ ...draft, storeName: e.target.value })}
                  placeholder="Reyna G"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs font-bold focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Moneda</label>
                <select
                  value={draft.currency ?? 'MXN'}
                  onChange={(e) =>
                    setDraft({ ...draft, currency: e.target.value as CurrencyCode })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold focus:border-[#111318] focus:outline-none"
                >
                  <option value="MXN">MXN ($) — Peso mexicano</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Idioma</label>
                <select
                  value={draft.language ?? 'Español'}
                  onChange={(e) => setDraft({ ...draft, language: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs focus:border-[#111318] focus:outline-none"
                >
                  <option value="Español">Español</option>
                  <option value="Español (México)">Español (México)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Zona horaria</label>
                <select
                  value={draft.timezone ?? 'GMT-6 (Ciudad de México)'}
                  onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs focus:border-[#111318] focus:outline-none"
                >
                  <option value="GMT-6 (Ciudad de México)">GMT-6 (Ciudad de México)</option>
                  <option value="GMT-7 (Hermosillo)">GMT-7 (Hermosillo)</option>
                  <option value="GMT-5 (Cancún)">GMT-5 (Cancún)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">WhatsApp tienda</label>
                <input
                  value={draft.whatsappNumber}
                  onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  Mínimo envío gratis ({draft.currency || 'MXN'})
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.freeShippingThreshold}
                  onChange={(e) =>
                    setDraft({ ...draft, freeShippingThreshold: Number(e.target.value) })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs focus:border-[#111318] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {subTab === 'Notificaciones' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#111318]">Notificaciones</h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Activa o desactiva las alertas principales de tu tienda
              </p>
            </div>

            <div className="divide-y divide-[#F3F4F6]">
              <ToggleRow
                title="Alertas de stock bajo"
                subtitle={`Avisa cuando un producto tenga menos de ${draft.lowStockThreshold ?? 20} piezas`}
                checked={draft.notifyLowStock ?? true}
                onChange={(v) => setDraft({ ...draft, notifyLowStock: v })}
              />
              <ToggleRow
                title="Resumen diario de ventas"
                subtitle="Prepara un resumen al cierre del día (GMT-6)"
                checked={draft.notifyDailySummary ?? true}
                onChange={(v) => setDraft({ ...draft, notifyDailySummary: v })}
              />
              <ToggleRow
                title="Mensajes de clientes"
                subtitle="Recibe avisos cuando un cliente te escriba"
                checked={draft.notifyCustomerMessages ?? true}
                onChange={(v) => setDraft({ ...draft, notifyCustomerMessages: v })}
              />
            </div>
          </div>
        )}

        {feedback && (
          <div
            className={`mt-5 flex items-start gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
              feedback.type === 'ok'
                ? 'border-[#A7F3D0] bg-[#E6F7EE] text-[#0F7A4A]'
                : 'border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C]'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-[#F3F4F6] pt-4">
          <button
            type="button"
            onClick={() => {
              setDraft(storeSettings);
              setFeedback(null);
            }}
            className="rounded-xl border border-[#E5E7EB] bg-white px-5 py-2.5 text-xs font-semibold text-[#374151] hover:bg-[#F4F5F7]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#111318] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#22242A] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </div>
    </form>
  );
};
