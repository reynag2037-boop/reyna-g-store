import React, { useState } from 'react';
import {
  ShoppingCart,
  Receipt,
  Users,
  TrendingDown,
  Download,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { CurrencyCode, OrderRecord, Product } from '../../types/store';
import {
  ANALYTICS_CATEGORY_DISTRIBUTION,
  MONTHLY_REVENUE_SERIES,
  TRAFFIC_SOURCES,
} from '../../data/adminSeed';
import { downloadCsvFile, formatCurrency } from '../../utils/adminFormat';
import { KpiCard } from './AdminUI';

interface AdminAnalyticsViewProps {
  products: Product[];
  orders: OrderRecord[];
  currency: CurrencyCode;
}

export const AdminAnalyticsView: React.FC<AdminAnalyticsViewProps> = ({
  orders,
  currency,
}) => {
  const [period, setPeriod] = useState<'Mensual' | 'Trimestral' | 'Anual'>('Mensual');
  const avgOrder =
    orders.length > 0
      ? orders.reduce((s, o) => s + (o.total || 0), 0) / orders.length
      : 842.5;
  const totalSales =
    orders.reduce((s, o) => s + (o.total || 0), 0) || 45216.21;

  const handleExport = () => {
    downloadCsvFile(
      'reyna-g-analitica.csv',
      ['Mes', 'Visitas', 'Ventas', 'Ingresos'],
      MONTHLY_REVENUE_SERIES.map((m) => [m.month, m.visitas, m.ventas, m.ingresos])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-medium text-[#111318]">
          <Calendar className="h-4 w-4 text-[#6B7280]" />
          <span>Comparativa {period.toLowerCase()} (GMT-6)</span>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as 'Mensual' | 'Trimestral' | 'Anual')}
            className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#111318] focus:outline-none"
          >
            <option value="Mensual">Mensual</option>
            <option value="Trimestral">Trimestral</option>
            <option value="Anual">Anual</option>
          </select>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl bg-[#111318] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#22242A] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<ShoppingCart className="h-4 w-4" />}
          label="Tasa de conversión"
          value="3.24%"
          delta="+12.15%"
          trend="up"
        />
        <KpiCard
          icon={<Receipt className="h-4 w-4" />}
          label="Valor promedio de pedido"
          value={formatCurrency(avgOrder, currency)}
          delta="+8.35%"
          trend="up"
        />
        <KpiCard
          icon={<Users className="h-4 w-4" />}
          label="Visitantes únicos"
          value="124,518"
          delta="+15.45%"
          trend="up"
        />
        <KpiCard
          icon={<TrendingDown className="h-4 w-4" />}
          label="Tasa de rebote"
          value="42.18%"
          delta="-3.26%"
          trend="down"
        />
      </div>

      {/* Dual Axis Smooth Line Chart */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#111318]">
              Tráfico vs. Ventas
            </h2>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Comparativa mensual de visitas y pedidos completados
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-[#374151]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#111318]" />
              Visitas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#2A9D8F]" />
              Ventas
            </span>
          </div>
        </div>

        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={MONTHLY_REVENUE_SERIES} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#F3F4F6" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#6B7280', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: '#9CA3AF', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${Math.round(v / 1000)}k`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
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
                }}
                formatter={(val: unknown, name: unknown) =>
                  name === 'ventas'
                    ? [formatCurrency(Number(val), currency), 'Ventas']
                    : [Number(val).toLocaleString('es-MX'), 'Visitas']
                }
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="visitas"
                stroke="#111318"
                strokeWidth={2.2}
                dot={false}
                activeDot={{ r: 5, fill: '#111318' }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="ventas"
                stroke="#2A9D8F"
                strokeWidth={2.2}
                dot={false}
                activeDot={{ r: 5, fill: '#2A9D8F' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom Split: Traffic Sources + Sales by Category */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-6">
          <h2 className="font-display text-base font-bold text-[#111318]">
            Fuentes de tráfico
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Principales canales de adquisición
          </p>

          <div className="mt-5 space-y-4">
            {TRAFFIC_SOURCES.map((src) => (
              <div key={src.label} className="grid grid-cols-12 items-center gap-3 text-xs">
                <span className="col-span-5 font-medium text-[#374151] sm:col-span-4">
                  {src.label}
                </span>
                <div className="col-span-4 h-2.5 overflow-hidden rounded-full bg-[#F3F4F6] sm:col-span-5">
                  <div
                    className="h-full rounded-full bg-[#1B2235]"
                    style={{ width: `${src.pct * 2}%` }}
                  />
                </div>
                <span className="col-span-3 text-right font-semibold text-[#111318] tabular-nums">
                  {src.pct}% · <span className="font-normal text-[#6B7280]">{src.visits.toLocaleString('es-MX')}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-6">
          <h2 className="font-display text-base font-bold text-[#111318]">
            Ventas por categoría
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Distribución de pedidos por departamento
          </p>

          <div className="mt-5 grid grid-cols-1 items-center gap-6 sm:grid-cols-2">
            <div className="relative mx-auto h-48 w-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={ANALYTICS_CATEGORY_DISTRIBUTION}
                    dataKey="value"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={84}
                    paddingAngle={2}
                  >
                    {ANALYTICS_CATEGORY_DISTRIBUTION.map((c) => (
                      <Cell key={c.name} fill={c.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown) => [`${val}%`, 'Participación']}
                    contentStyle={{
                      backgroundColor: '#111318',
                      border: 'none',
                      borderRadius: '8px',
                      color: '#FFF',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] text-[#6B7280]">Total</span>
                <span className="font-display text-base font-bold text-[#111318] tabular-nums">
                  {formatCurrency(totalSales, currency)}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {ANALYTICS_CATEGORY_DISTRIBUTION.map((item) => (
                <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate font-medium text-[#374151]">{item.name}</span>
                  </div>
                  <span className="font-semibold text-[#111318] tabular-nums whitespace-nowrap">
                    ({item.value}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
