import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  Wallet,
  PieChart as PieChartIcon,
  ShoppingBag,
  FileText,
  MoreHorizontal,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { AdminViewMode, CurrencyCode, OrderRecord, Product } from '../../types/store';
import { AdminSection } from '../../types/admin';
import { MONTHLY_REVENUE_SERIES } from '../../data/adminSeed';
import {
  downloadCsvFile,
  formatCompactCurrency,
  formatCurrency,
  formatRelativeMexicoTime,
  getEstimatedCost,
  getEstimatedSold,
  getStockStatus,
} from '../../utils/adminFormat';
import { KpiCard, ProductThumb, StatusBadge } from './AdminUI';

interface AdminDashboardViewProps {
  products: Product[];
  orders: OrderRecord[];
  currency: CurrencyCode;
  lowStockThreshold: number;
  viewMode: AdminViewMode;
  onNavigate: (section: AdminSection) => void;
}

const DONUT_DATA = [
  { name: 'Respuesta rápida', value: 90, color: '#111318' },
  { name: 'Restante', value: 10, color: '#E5E7EB' },
];

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  products,
  orders,
  currency,
  lowStockThreshold,
  viewMode,
  onNavigate,
}) => {
  const [period, setPeriod] = useState<'Semanal' | 'Mensual' | 'Anual'>('Mensual');
  const [rangeLabel, setRangeLabel] = useState('Últimos 30 días (GMT-6)');

  const stats = useMemo(() => {
    const ordersRevenue = orders
      .filter((o) => o.status !== 'Cancelado')
      .reduce((acc, o) => acc + (Number(o.total) || 0), 0);
    const catalogSoldRevenue = products.reduce(
      (acc, p) => acc + p.price * Math.max(1, Math.min(20, Math.round(getEstimatedSold(p) / 40))),
      0
    );
    const totalRevenue = ordersRevenue > 0 ? ordersRevenue : catalogSoldRevenue;
    const totalCost = products.reduce(
      (acc, p) =>
        acc + getEstimatedCost(p) * Math.max(1, Math.min(20, Math.round(getEstimatedSold(p) / 40))),
      0
    );
    const profit = Math.max(Math.round(totalRevenue * 0.42), totalRevenue - totalCost);
    const mult = period === 'Semanal' ? 0.25 : period === 'Anual' ? 12 : 1;

    return {
      profit: profit * mult,
      revenue: totalRevenue * mult,
      ordersValue: Math.max(orders.length * 14, products.length * 6) * (period === 'Semanal' ? 1 : period === 'Anual' ? 12 : 1),
      invoices: Math.max(orders.length, Math.round(products.length * 1.4)) * (period === 'Semanal' ? 1 : period === 'Anual' ? 12 : 1),
    };
  }, [orders, products, period]);

  const bestSelling = useMemo(() => {
    return [...products]
      .sort((a, b) => getEstimatedSold(b) - getEstimatedSold(a))
      .slice(0, 5);
  }, [products]);

  const recentOrders = useMemo(() => orders.slice(0, 5), [orders]);

  const handleExportCsv = () => {
    downloadCsvFile(
      `reyna-g-resumen-${period.toLowerCase()}.csv`,
      ['SKU', 'Producto', 'Categoría', 'Precio', 'Costo', 'Stock', 'Vendidos', 'Estado'],
      products.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.price,
        getEstimatedCost(p),
        p.stock,
        getEstimatedSold(p),
        getStockStatus(p, lowStockThreshold),
      ])
    );
  };

  const chartSeries = useMemo(() => {
    const scale = period === 'Semanal' ? 0.35 : period === 'Anual' ? 1.8 : 1;
    return MONTHLY_REVENUE_SERIES.map((pt) => ({
      ...pt,
      ingresos: Math.round(pt.ingresos * scale),
    }));
  }, [period]);

  return (
    <div className="space-y-6">
      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-medium text-[#111318]">
            <Calendar className="h-4 w-4 text-[#6B7280]" />
            <select
              value={rangeLabel}
              onChange={(e) => setRangeLabel(e.target.value)}
              className="bg-transparent text-xs font-semibold text-[#111318] focus:outline-none"
            >
              <option value="Últimos 7 días (GMT-6)">Últimos 7 días (GMT-6)</option>
              <option value="Últimos 30 días (GMT-6)">Últimos 30 días (GMT-6)</option>
              <option value="Últimos 90 días (GMT-6)">Últimos 90 días (GMT-6)</option>
              <option value="Todo el año 2026">Todo el año 2026</option>
            </select>
          </div>
          <span className="hidden text-xs text-[#6B7280] sm:inline">
            Hora local: Ciudad de México (GMT-6)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs">
            <span className="text-[#6B7280]">Período:</span>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as 'Semanal' | 'Mensual' | 'Anual')}
              className="bg-transparent font-semibold text-[#111318] focus:outline-none"
            >
              <option value="Semanal">Semanal</option>
              <option value="Mensual">Mensual</option>
              <option value="Anual">Anual</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl bg-[#111318] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#22242A] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<Wallet className="h-4 w-4" />}
          label="Ganancia total"
          value={formatCurrency(stats.profit, currency)}
          delta="+23.45%"
          trend="up"
        />
        <KpiCard
          icon={<PieChartIcon className="h-4 w-4" />}
          label="Ingresos totales"
          value={formatCurrency(stats.revenue, currency)}
          delta="+14.80%"
          trend="up"
        />
        <KpiCard
          icon={<ShoppingBag className="h-4 w-4" />}
          label="Total de pedidos"
          value={stats.ordersValue.toLocaleString('es-MX')}
          delta="+18.40%"
          trend="up"
        />
        <KpiCard
          icon={<FileText className="h-4 w-4" />}
          label="Total de facturas"
          value={stats.invoices.toLocaleString('es-MX')}
          delta="-2.10%"
          trend="down"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Donut Card: Rendimiento de ventas */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#111318]">
                Rendimiento de ventas
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Desempeño operativo de los últimos 30 días
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analitica')}
              aria-label="Ver analítica detallada"
              className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F4F5F7]"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 items-center gap-6 sm:grid-cols-2">
            <div className="relative mx-auto h-48 w-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={DONUT_DATA}
                    dataKey="value"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={84}
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                  >
                    {DONUT_DATA.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-3xl font-bold text-[#111318] tabular-nums">
                  90%
                </span>
                <span className="mt-0.5 text-[11px] font-semibold text-[#0F7A4A]">
                  ▲ +12.5%
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {[
                { label: 'Respuesta rápida', pct: 90 },
                { label: 'Entrega rápida', pct: 75 },
                { label: 'Opiniones', pct: 60 },
              ].map((bar) => (
                <div key={bar.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#6B7280]">{bar.label}</span>
                    <span className="font-bold text-[#111318] tabular-nums">{bar.pct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                    <div
                      className="h-full rounded-full bg-[#111318]"
                      style={{ width: `${bar.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Line Chart Card: Analítica de ventas */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#111318]">
                Analítica de ventas
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Evolución de ingresos mensuales ({currency})
              </p>
            </div>
            <span className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1 text-xs font-semibold text-[#374151]">
              {period}
            </span>
          </div>

          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#F3F4F6" strokeDasharray="3 3" vertical={false} />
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
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111318',
                    border: 'none',
                    borderRadius: '10px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    padding: '8px 12px',
                  }}
                  labelStyle={{ color: '#9CA3AF', marginBottom: '2px' }}
                  formatter={(val: unknown) => [formatCurrency(Number(val), currency), 'Ingresos']}
                />
                <Line
                  type="monotone"
                  dataKey="ingresos"
                  stroke="#111318"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#FFFFFF', stroke: '#111318', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#111318', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Best Selling + Recent Orders */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-8">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="font-display text-base font-bold text-[#111318]">
              Productos más vendidos
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('productos')}
              className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#374151] hover:bg-[#F4F5F7]"
            >
              Ver catálogo
            </button>
          </div>

          {viewMode === 'mobile' ? (
            <div className="divide-y divide-[#F3F4F6] px-4 pb-4">
              {bestSelling.map((p) => {
                const st = getStockStatus(p, lowStockThreshold);
                return (
                  <div key={p.id} className="flex items-center gap-3 py-3.5">
                    <ProductThumb image={p.images?.[0]} name={p.name} tagColor={p.tagColor} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#111318]">{p.name}</p>
                      <p className="mt-0.5 text-xs text-[#6B7280] tabular-nums">
                        {formatCompactCurrency(p.price, currency)} · Costo{' '}
                        {formatCompactCurrency(getEstimatedCost(p), currency)} · Stock {p.stock}
                      </p>
                    </div>
                    <StatusBadge status={st} />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-y border-[#F3F4F6] bg-[#F9FAFB] font-semibold text-[#6B7280]">
                  <tr>
                    <th className="px-5 py-3">Producto</th>
                    <th className="px-3 py-3">Precio</th>
                    <th className="px-3 py-3">Costo</th>
                    <th className="px-3 py-3">Vendidos</th>
                    <th className="px-3 py-3">En stock</th>
                    <th className="px-5 py-3 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {bestSelling.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <ProductThumb
                            image={p.images?.[0]}
                            name={p.name}
                            tagColor={p.tagColor}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="max-w-[210px] truncate font-semibold text-[#111318]">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-[#9CA3AF]">{p.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#111318] tabular-nums">
                        {formatCompactCurrency(p.price, currency)}
                      </td>
                      <td className="px-3 py-3 text-[#6B7280] tabular-nums">
                        {formatCompactCurrency(getEstimatedCost(p), currency)}
                      </td>
                      <td className="px-3 py-3 text-[#374151] tabular-nums">
                        {getEstimatedSold(p)} pzs
                      </td>
                      <td className="px-3 py-3 text-[#374151] tabular-nums">{p.stock} pzs</td>
                      <td className="px-5 py-3 text-right">
                        <StatusBadge status={getStockStatus(p, lowStockThreshold)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#111318]">Pedidos recientes</h2>
            <button
              type="button"
              onClick={() => onNavigate('pedidos')}
              className="text-xs font-semibold text-[#6B7280] hover:text-[#111318]"
            >
              Ver todo
            </button>
          </div>

          <div className="mt-4 divide-y divide-[#F3F4F6]">
            {recentOrders.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#6B7280]">
                Aún no hay pedidos registrados.
              </p>
            ) : (
              recentOrders.map((ord) => (
                <div key={ord.id} className="flex items-center gap-3 py-3">
                  <ProductThumb
                    image={ord.items?.[0]?.image}
                    name={ord.items?.[0]?.name || ord.customerName}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#111318]">
                      {ord.items?.[0]?.name || ord.customerName}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF]">
                      {formatRelativeMexicoTime(ord.createdAt)}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#111318] tabular-nums whitespace-nowrap shrink-0">
                    {formatCurrency(ord.total, currency)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
