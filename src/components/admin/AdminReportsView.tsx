import React, { useMemo, useState } from 'react';
import {
  FileText,
  Wallet,
  Percent,
  Download,
  Plus,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ReportCategory, ReportRecord } from '../../types/admin';
import { AdminViewMode, CurrencyCode, OrderRecord, Product } from '../../types/store';
import { MONTHLY_REVENUE_SERIES } from '../../data/adminSeed';
import {
  downloadCsvFile,
  formatCurrency,
  formatMexicoDate,
  getEstimatedCost,
  getStockStatus,
} from '../../utils/adminFormat';
import { KpiCard, StatusBadge } from './AdminUI';

interface AdminReportsViewProps {
  reports: ReportRecord[];
  products: Product[];
  orders: OrderRecord[];
  currency: CurrencyCode;
  lowStockThreshold: number;
  viewMode: AdminViewMode;
  onCreateReport: (report: ReportRecord) => Promise<void>;
}

export const AdminReportsView: React.FC<AdminReportsViewProps> = ({
  reports,
  products,
  orders,
  currency,
  lowStockThreshold,
  viewMode,
  onCreateReport,
}) => {
  const [tab, setTab] = useState<'Todos' | ReportCategory>('Todos');
  const [generating, setGenerating] = useState(false);

  const revenueSeries = MONTHLY_REVENUE_SERIES.slice(0, 7);
  const totalRevenue = useMemo(() => {
    const ordRev = orders
      .filter((o) => o.status !== 'Cancelado')
      .reduce((acc, o) => acc + (o.total || 0), 0);
    return ordRev > 0 ? ordRev : 513248.24;
  }, [orders]);

  const avgMargin = useMemo(() => {
    if (!products.length) return 32.8;
    const sum = products.reduce((acc, p) => {
      const cost = getEstimatedCost(p);
      return acc + (p.price > 0 ? ((p.price - cost) / p.price) * 100 : 0);
    }, 0);
    return Math.round((sum / products.length) * 10) / 10;
  }, [products]);

  const filtered = reports.filter((r) => (tab === 'Todos' ? true : r.category === tab));

  const downloadSalesCsv = () => {
    downloadCsvFile(
      'reyna-g-reporte-ventas.csv',
      ['Pedido', 'Cliente', 'Fecha', 'Subtotal', 'Descuento', 'Envío', 'Total', 'Estado'],
      orders.map((o) => [
        `#${o.orderNumber}`,
        o.customerName,
        formatMexicoDate(o.createdAt),
        o.subtotal,
        o.discountAmount,
        o.shippingCost,
        o.total,
        o.status,
      ])
    );
  };

  const downloadInventoryCsv = () => {
    downloadCsvFile(
      'reyna-g-inventario-valoracion.csv',
      ['SKU', 'Nombre', 'Categoría', 'Subcategoría', 'Proveedor', 'Precio Venta', 'Costo Compra', 'Margen %', 'Stock', 'Valor Stock', 'Estado'],
      products.map((p) => {
        const cost = getEstimatedCost(p);
        const margin = p.price > 0 ? (((p.price - cost) / p.price) * 100).toFixed(1) : '0';
        return [
          p.sku,
          p.name,
          p.category,
          p.subcategory,
          p.supplierName || '',
          p.price,
          cost,
          `${margin}%`,
          p.stock,
          p.price * p.stock,
          getStockStatus(p, lowStockThreshold),
        ];
      })
    );
  };

  const handleGenerateReport = async () => {
    setGenerating(true);
    try {
      const nextCat: ReportCategory = tab === 'Todos' ? 'Ventas' : tab;
      await onCreateReport({
        id: `rep-${Date.now()}`,
        name: `Reporte ${nextCat} · ${formatMexicoDate(new Date().toISOString())}`,
        category: nextCat,
        period: 'Últimos 30 días',
        createdAt: new Date().toISOString(),
        format: nextCat === 'Inventario' ? 'CSV' : 'CSV',
        status: 'Listo',
        rowsCount: nextCat === 'Inventario' ? products.length : orders.length,
      });
      if (nextCat === 'Inventario') downloadInventoryCsv();
      else downloadSalesCsv();
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#6B7280]">
          Resumen financiero e historial de exportaciones en tiempo real
        </p>
        <button
          type="button"
          disabled={generating}
          onClick={handleGenerateReport}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#111318] px-4 text-xs font-semibold text-white hover:bg-[#22242A] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {generating ? 'Generando...' : 'Generar reporte'}
        </button>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<FileText className="h-4 w-4" />}
          label="Reportes generados"
          value={reports.length.toLocaleString('es-MX')}
          delta="+16.20%"
          trend="up"
        />
        <KpiCard
          icon={<Wallet className="h-4 w-4" />}
          label="Ingresos reportados"
          value={formatCurrency(totalRevenue, currency)}
          delta="+22.40%"
          trend="up"
        />
        <KpiCard
          icon={<Percent className="h-4 w-4" />}
          label="Margen neto promedio"
          value={`${avgMargin}%`}
          delta="+4.15%"
          trend="up"
        />
        <KpiCard
          icon={<Download className="h-4 w-4" />}
          label="Exportaciones este mes"
          value="124"
          delta="+11.00%"
          trend="up"
        />
      </div>

      {/* Chart + Quick Export */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#111318]">
                Ingresos vs. Gastos
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">Resumen financiero mensual ({currency})</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-[#374151]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#111318]" />
                Ingresos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#729397]" />
                Gastos
              </span>
            </div>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueSeries} barGap={4}>
                <CartesianGrid stroke="#F3F4F6" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#6B7280', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#9CA3AF', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111318',
                    border: 'none',
                    borderRadius: '10px',
                    color: '#FFF',
                    fontSize: '12px',
                  }}
                  formatter={(val: unknown, name: unknown) => [
                    formatCurrency(Number(val), currency),
                    name === 'ingresos' ? 'Ingresos' : 'Gastos',
                  ]}
                />
                <Bar dataKey="ingresos" fill="#111318" radius={[6, 6, 0, 0]} maxBarSize={22} />
                <Bar dataKey="gastos" fill="#729397" radius={[6, 6, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-4">
          <h2 className="font-display text-base font-bold text-[#111318]">
            Exportación rápida
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Descarga tus datos reales en formato .CSV
          </p>

          <div className="mt-4 space-y-3">
            {[
              {
                title: 'Reporte mensual de ventas',
                meta: `CSV · ${orders.length} pedidos`,
                color: 'bg-[#FEE2E2] text-[#B91C1C]',
                onClick: downloadSalesCsv,
              },
              {
                title: 'Inventario y valoración',
                meta: `CSV · ${products.length} productos`,
                color: 'bg-[#E6F7EE] text-[#0F7A4A]',
                onClick: downloadInventoryCsv,
              },
              {
                title: 'Resumen fiscal y márgenes',
                meta: `CSV · Margen ${avgMargin}%`,
                color: 'bg-[#DBEAFE] text-[#1D4ED8]',
                onClick: downloadInventoryCsv,
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] p-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.color}`}>
                    <FileSpreadsheet className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#111318]">{item.title}</p>
                    <p className="text-[11px] text-[#9CA3AF]">{item.meta}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={item.onClick}
                  aria-label={`Descargar ${item.title}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] text-[#374151] hover:bg-[#F4F5F7]"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Report History */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="font-display text-base font-bold text-[#111318]">
            Historial de reportes
          </h2>
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F4F5F7] p-1">
            {(['Todos', 'Ventas', 'Inventario', 'Finanzas'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  tab === t ? 'bg-white text-[#111318] shadow-sm' : 'text-[#6B7280]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {viewMode === 'mobile' ? (
          <div className="divide-y divide-[#F3F4F6] border-t border-[#F3F4F6] px-4">
            {filtered.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#111318]">{r.name}</p>
                  <p className="text-[11px] text-[#6B7280]">
                    {r.category} · {r.period} · {r.format}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={r.status} />
                  <button
                    type="button"
                    onClick={r.category === 'Inventario' ? downloadInventoryCsv : downloadSalesCsv}
                    className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#374151]"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-[#F3F4F6]">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-[#F9FAFB] font-semibold text-[#6B7280]">
                <tr>
                  <th className="px-5 py-3">Nombre del reporte</th>
                  <th className="px-3 py-3">Categoría</th>
                  <th className="px-3 py-3">Período</th>
                  <th className="px-3 py-3">Fecha de creación</th>
                  <th className="px-3 py-3">Formato</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-5 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-5 py-3 font-semibold text-[#111318]">{r.name}</td>
                    <td className="px-3 py-3 text-[#6B7280]">{r.category}</td>
                    <td className="px-3 py-3 text-[#6B7280]">{r.period}</td>
                    <td className="px-3 py-3 text-[#6B7280]">{formatMexicoDate(r.createdAt)}</td>
                    <td className="px-3 py-3 font-mono-nums font-semibold text-[#374151]">
                      {r.format}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={
                          r.category === 'Inventario' ? downloadInventoryCsv : downloadSalesCsv
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[11px] font-semibold text-[#374151] hover:bg-[#F4F5F7]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Descargar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
