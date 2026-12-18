import React, { useEffect, useState } from 'react';
import { Save, Database, CheckCircle2, AlertCircle } from 'lucide-react';
import { CurrencyCode, StoreSettings } from '../../types/store';

interface AdminSettingsViewProps {
  storeSettings: StoreSettings;
  adminEmail: string;
  onSaveSettings: (settings: StoreSettings) => Promise<void>;
  onRestoreDemoIfEmpty: () => Promise<{ seeded: string[]; skipped: string[] }>;
}

type SettingsTab =
  | 'Perfil'
  | 'Empresa y tienda'
  | 'Notificaciones'
  | 'Seguridad'
  | 'Facturación';

export const AdminSettingsView: React.FC<AdminSettingsViewProps> = ({
  storeSettings,
  adminEmail,
  onSaveSettings,
  onRestoreDemoIfEmpty,
}) => {
  const [subTab, setSubTab] = useState<SettingsTab>('Perfil');
  const [draft, setDraft] = useState<StoreSettings>(storeSettings);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setDraft(storeSettings);
  }, [storeSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveSettings(draft);
      setFeedback({
        type: 'ok',
        text: 'Cambios guardados en Firebase Firestore y aplicados en tiempo real.',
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

  const handleRestoreDemo = async () => {
    setSeeding(true);
    setFeedback(null);
    try {
      const result = await onRestoreDemoIfEmpty();
      if (result.seeded.length === 0) {
        setFeedback({
          type: 'ok',
          text: 'Todas tus colecciones ya tienen datos reales. No se sobrescribió ningún registro.',
        });
      } else {
        setFeedback({
          type: 'ok',
          text: `Se completaron solo colecciones vacías: ${result.seeded.join(', ')}. Tus datos existentes se mantuvieron intactos.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al verificar colecciones vacías.',
      });
    } finally {
      setSeeding(false);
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

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Sub-tabs */}
      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white p-1.5">
        <div className="flex min-w-max items-center gap-1">
          {(
            ['Perfil', 'Empresa y tienda', 'Notificaciones', 'Seguridad', 'Facturación'] as SettingsTab[]
          ).map((t) => (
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
              <h2 className="font-display text-base font-bold text-[#111318]">
                Información del perfil
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Actualiza los datos personales de tu cuenta administradora
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Nombre completo</label>
                <input
                  value={draft.adminName ?? 'Reyna G'}
                  onChange={(e) => setDraft({ ...draft, adminName: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Cargo / Rol</label>
                <input
                  value={draft.adminRole ?? 'Administradora'}
                  onChange={(e) => setDraft({ ...draft, adminRole: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Correo electrónico</label>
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
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs focus:border-[#111318] focus:outline-none"
                />
              </div>
            </div>

            <div className="border-t border-[#F3F4F6] pt-5">
              <h3 className="font-display text-sm font-bold text-[#111318]">
                Preferencias regionales
              </h3>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Configura el idioma, moneda principal y zona horaria del panel
              </p>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">Idioma</label>
                  <select
                    value={draft.language ?? 'Español (Latinoamérica)'}
                    onChange={(e) => setDraft({ ...draft, language: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs"
                  >
                    <option value="Español (Latinoamérica)">Español (Latinoamérica)</option>
                    <option value="Español (México)">Español (México)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">
                    Moneda principal
                  </label>
                  <select
                    value={draft.currency ?? 'MXN'}
                    onChange={(e) =>
                      setDraft({ ...draft, currency: e.target.value as CurrencyCode })
                    }
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold"
                  >
                    <option value="MXN">MXN ($) — Peso mexicano</option>
                    <option value="USD">USD ($) — Dólar estadounidense</option>
                    <option value="EUR">EUR (€) — Euro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">Zona horaria</label>
                  <select
                    value={draft.timezone ?? 'GMT-6 (Ciudad de México)'}
                    onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs"
                  >
                    <option value="GMT-6 (Ciudad de México)">GMT-6 (Ciudad de México)</option>
                    <option value="GMT-7 (Hermosillo)">GMT-7 (Hermosillo)</option>
                    <option value="GMT-5 (Cancún)">GMT-5 (Cancún)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {subTab === 'Empresa y tienda' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#111318]">
                Empresa y tienda pública
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Estos datos actualizan tu tienda pública Reyna G en tiempo real
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  Nombre del negocio
                </label>
                <input
                  value={draft.storeName}
                  onChange={(e) => setDraft({ ...draft, storeName: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">WhatsApp tienda</label>
                <input
                  value={draft.whatsappNumber}
                  onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#374151]">
                  Barra superior promocional
                </label>
                <input
                  value={draft.promoBarText}
                  onChange={(e) => setDraft({ ...draft, promoBarText: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  Título del banner principal
                </label>
                <input
                  value={draft.bannerTitle}
                  onChange={(e) => setDraft({ ...draft, bannerTitle: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs"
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
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#374151]">
                  URL de imagen banner principal
                </label>
                <input
                  value={draft.bannerImage}
                  onChange={(e) => setDraft({ ...draft, bannerImage: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {subTab === 'Notificaciones' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#111318]">
                Notificaciones rápidas
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Configura alertas inmediatas y resúmenes automáticos
              </p>
            </div>

            <div className="divide-y divide-[#F3F4F6]">
              <ToggleRow
                title="Alertas de stock bajo"
                subtitle={`Recibe un aviso cuando un producto tenga menos de ${draft.lowStockThreshold ?? 20} unidades`}
                checked={draft.notifyLowStock ?? true}
                onChange={(v) => setDraft({ ...draft, notifyLowStock: v })}
              />
              <ToggleRow
                title="Resumen diario de ventas"
                subtitle="Prepara un reporte automático al cierre del día (GMT-6)"
                checked={draft.notifyDailySummary ?? true}
                onChange={(v) => setDraft({ ...draft, notifyDailySummary: v })}
              />
              <ToggleRow
                title="Mensajes de clientes"
                subtitle="Notificaciones en tiempo real en la bandeja de entrada"
                checked={draft.notifyCustomerMessages ?? true}
                onChange={(v) => setDraft({ ...draft, notifyCustomerMessages: v })}
              />
            </div>

            <div className="max-w-xs border-t border-[#F3F4F6] pt-4">
              <label className="block text-xs font-semibold text-[#374151]">
                Umbral global de stock bajo (unidades)
              </label>
              <input
                type="number"
                min={1}
                value={draft.lowStockThreshold ?? 20}
                onChange={(e) =>
                  setDraft({ ...draft, lowStockThreshold: Math.max(1, Number(e.target.value) || 20) })
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs"
              />
            </div>
          </div>
        )}

        {subTab === 'Seguridad' && (
          <div className="space-y-4 text-xs">
            <h2 className="font-display text-base font-bold text-[#111318]">
              Seguridad y acceso con Firebase
            </h2>
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 leading-relaxed text-[#4B5563]">
              <p className="font-bold text-[#111318]">Cuenta administradora autorizada</p>
              <p className="mt-1 font-mono-nums">{adminEmail}</p>
              <p className="mt-2">
                El inicio de sesión está protegido por Firebase Authentication y las reglas de
                seguridad de Cloud Firestore. Ningún otro usuario puede leer pedidos, clientes,
                proveedores ni modificar tu catálogo.
              </p>
            </div>

            <div className="border-t border-[#F3F4F6] pt-4">
              <p className="font-bold text-[#111318]">Datos de demostración (modo seguro)</p>
              <p className="mt-1 text-[#6B7280]">
                Este botón solo rellena colecciones vacías (proveedores, categorías, clientes,
                mensajes o reportes). Nunca borra ni sobrescribe tus productos ni pedidos reales.
              </p>
              <button
                type="button"
                disabled={seeding}
                onClick={handleRestoreDemo}
                className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#111318] hover:bg-[#F4F5F7] disabled:opacity-50"
              >
                <Database className="h-3.5 w-3.5" />
                {seeding ? 'Verificando colecciones...' : 'Restaurar datos de demostración'}
              </button>
            </div>
          </div>
        )}

        {subTab === 'Facturación' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#111318]">
                Datos de facturación (MX)
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Información fiscal para comprobantes y resúmenes de pedidos
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#374151]">RFC</label>
                <input
                  value={draft.businessRfc ?? ''}
                  onChange={(e) => setDraft({ ...draft, businessRfc: e.target.value })}
                  placeholder="XAXX010101000"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151]">Serie de factura</label>
                <input
                  value={draft.invoiceSeries ?? 'RG-2026'}
                  onChange={(e) => setDraft({ ...draft, invoiceSeries: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-mono-nums text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#374151]">Dirección fiscal</label>
                <input
                  value={draft.businessAddress ?? ''}
                  onChange={(e) => setDraft({ ...draft, businessAddress: e.target.value })}
                  placeholder="Calle, colonia, alcaldía, CDMX"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#374151]">
                  Correo para facturación
                </label>
                <input
                  type="email"
                  value={draft.billingEmail ?? adminEmail}
                  onChange={(e) => setDraft({ ...draft, billingEmail: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-xs"
                />
              </div>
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
