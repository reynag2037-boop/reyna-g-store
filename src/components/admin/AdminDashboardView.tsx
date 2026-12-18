import React, { useMemo, useState } from 'react';
import {
  Download,
  Wallet,
  TrendingUp,
  ShoppingBag,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { AdminViewMode, CurrencyCode, OrderRecord, Product } from '../../types/store';
import { AdminSection } from '../../types/admin';
import {
  downloadCsvFile,
  formatCompactCurrency,
  formatCurrency,
  formatRelativeMexicoTime,
  getEstimatedCost,
  getStockStatus,
  MEXICO_TZ,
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

type DashboardPeriod = 'Hoy' | 'Semana' | 'Mes';

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function getMexicoDateParts(iso: string): { year: number; month: number; day: number } | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: MEXICO_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value) - 1;
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
    return { year, month, day };
  } catch {
    return { year: date.getFullYear(), month: date.getMonth(), day: date.getDate() };
  }
}

function isOrderInPeriod(order: OrderRecord, period: DashboardPeriod): boolean {
  const d = new Date(order.createdAt);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  if (period === 'Hoy') {
    const a = getMexicoDateParts(order.createdAt);
    const b = getMexicoDateParts(now.toISOString());
    return Boolean(a && b && a.year === b.year && a.month === b.month && a.day === b.day);
  }
  const diffDays = (now.getTime() - d.getTime()) / 86400000;
  if (period === 'Semana') return diffDays >= -1 && diffDays <= 7;
  return diffDays >= -1 && diffDays <= 30;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  products,
  orders,
  currency,
  lowStockThreshold,
  viewMode,
  onNavigate,
}) => {
  const [period, setPeriod] = useState<DashboardPeriod>('Mes');

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const validOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Cancelado'),
    [orders]
  );

  const periodOrders = useMemo(
    () => validOrders.filter((o) => isOrderInPeriod(o, period)),
    [validOrders, period]
  );

  const stats = useMemo(() => {
    let revenue = 0;
    let cost = 0;

    periodOrders.forEach((ord) => {
      revenue += Number(ord.total) || 0;
      (ord.items || []).forEach((item) => {
        const prod = productById.get(item.productId);
        const unitCost = prod ? getEstimatedCost(prod) : 0;
        cost += unitCost * (Number(item.quantity) || 0);
      });
    });

    const profit = revenue > 0 ? Math.max(0, revenue - cost) : 0;
    return {
      profit,
      revenue,
      ordersCount: periodOrders.length,
    };
  }, [periodOrders, productById]);

  const monthlySeries = useMemo(() => {
    const totals = new Array<number>(12).fill(0);
    const currentYear = getMexicoDateParts(new Date().toISOString())?.year ?? new Date().getFullYear();

    validOrders.forEach((ord) => {
      const parts = getMexicoDateParts(ord.createdAt);
      if (parts && parts.year === currentYear && parts.month >= 0 && parts.month < 12) {
        totals[parts.month] += Number(ord.total) || 0;
      }
    });

    return MONTHS.map((month, idx) => ({
      month,
      ventas: Math.round(totals[idx] * 100) / 100,
    }));
  }, [validOrders]);

  const hasAnySales = validOrders.length > 0 && validOrders.some((o) => (Number(o.total) || 0) > 0);

  const bestSelling = useMemo(() => {
    const tally = new Map<
      string,
      { key: string; name: string; sku: string; image?: string; price: number; cost: number; sold: number; stock: number; status: string; tagColor?: string }
    >();

    validOrders.forEach((ord) => {
      (ord.items || []).forEach((item) => {
        const prod = productById.get(item.productId);
        const key = item.productId || item.name;
        const existing = tally.get(key);
        const qty = Math.max(0, Number(item.quantity) || 0);
        if (existing) {
          existing.sold += qty;
        } else {
          tally.set(key, {
            key,
            name: prod?.name || item.name,
            sku: prod?.sku || '—',
            image: prod?.images?.[0] || item.image,
            price: prod?.price ?? (Number(item.price) || 0),
            cost: prod ? getEstimatedCost(prod) : 0,
            sold: qty,
            stock: prod?.stock ?? 0,
            status: prod ? getStockStatus(prod, lowStockThreshold) : 'En stock',
            tagColor: prod?.tagColor,
          });
        }
      });
    });

    return Array.from(tally.values())
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 5);
  }, [validOrders, productById, lowStockThreshold]);

  const recentOrders = useMemo(() => orders.slice(0, 5), [orders]);

  const handleExportCsv = () => {
    downloadCsvFile(
      `reyna-g-resumen-${period.toLowerCase()}.csv`,
      ['Período', 'Ganancia total', 'Ingresos totales', 'Total de pedidos'],
      [[period, stats.profit, stats.revenue, stats.ordersCount]]
    );
  };

  return (
    <div className="space-y-6">
      {/* Period Selector + Export CSV */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white p-1">
          {(['Hoy', 'Semana', 'Mes'] as DashboardPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                period === p
                  ? 'bg-[#111318] text-white'
                  : 'text-[#6B7280] hover:text-[#111318]'
              }`}
            >
              {p}
            </button>
          ))}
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

      {/* 3 Simple KPIs (Real data only, $0 when no sales) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          icon={<Wallet className="h-4 w-4" />}
          label="Ganancia total"
          value={formatCurrency(stats.profit, currency)}
          subtitle={`Período: ${period}`}
        />
        <KpiCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="Ingresos totales"
          value={formatCurrency(stats.revenue, currency)}
          subtitle={`Período: ${period}`}
        />
        <KpiCard
          icon={<ShoppingBag className="h-4 w-4" />}
          label="Total de pedidos"
          value={stats.ordersCount.toLocaleString('es-MX')}
          subtitle={`Período: ${period}`}
        />
      </div>

      {/* Single Simple Line Chart: Ventas (Ene - Dic) */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#111318]">Ventas</h2>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Resumen mensual de enero a diciembre ({currency})
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#9CA3AF]">
            Ciudad de México (GMT-6)
          </span>
        </div>

        <div className="relative mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlySeries} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#F3F4F6" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#6B7280', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={hasAnySales ? [0, 'auto'] : [0, 1000]}
                tick={{ fill: '#9CA3AF', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `$${Number(v).toLocaleString('es-MX')}`}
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
                formatter={(val: unknown) => [formatCurrency(Number(val), currency), 'Ventas']}
              />
              <Line
                type="monotone"
                dataKey="ventas"
                stroke="#111318"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#111318', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#111318', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>

          {!hasAnySales && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
              <div className="flex max-w-sm flex-col items-center rounded-2xl border border-[#E5E7EB] bg-white/95 px-6 py-5 text-center shadow-sm">
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#6B7280]">
                  <BarChart3 className="h-5 w-5" />
                </div>
                <p className="text-xs font-medium leading-relaxed text-[#374151]">
                  Aún no hay ventas. Cuando hagas tu primera venta, aquí verás tus gráficas.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Best Selling + Recent Orders */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-7">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="font-display text-base font-bold text-[#111318]">
              Productos más vendidos
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('productos')}
              className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#374151] hover:bg-[#F4F5F7]"
            >
              Ver productos
            </button>
          </div>

          {bestSelling.length === 0 ? (
            <div className="border-t border-[#F3F4F6] px-6 py-12 text-center text-xs text-[#6B7280]">
              Aún no hay ventas. Cuando hagas tu primera venta, aquí verás tus productos más vendidos.
            </div>
          ) : viewMode === 'mobile' ? (
            <div className="divide-y divide-[#F3F4F6] border-t border-[#F3F4F6] px-4 pb-4">
              {bestSelling.map((p) => (
                <div key={p.key} className="flex items-center gap-3 py-3.5">
                  <ProductThumb image={p.image} name={p.name} tagColor={p.tagColor} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#111318]">{p.name}</p>
                    <p className="mt-0.5 text-xs text-[#6B7280] tabular-nums">
                      {formatCompactCurrency(p.price, currency)} · {p.sold} vendidos · Stock {p.stock}
                    </p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto border-t border-[#F3F4F6]">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="bg-[#F9FAFB] font-semibold text-[#6B7280]">
                  <tr>
                    <th className="px-5 py-3">Producto</th>
                    <th className="px-3 py-3">Precio</th>
                    <th className="px-3 py-3">Vendidos</th>
                    <th className="px-3 py-3">Stock</th>
                    <th className="px-5 py-3 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {bestSelling.map((p) => (
                    <tr key={p.key} className="hover:bg-[#F9FAFB]">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <ProductThumb
                            image={p.image}
                            name={p.name}
                            tagColor={p.tagColor}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="max-w-[200px] truncate font-semibold text-[#111318]">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-[#9CA3AF]">{p.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#111318] tabular-nums">
                        {formatCompactCurrency(p.price, currency)}
                      </td>
                      <td className="px-3 py-3 text-[#374151] tabular-nums">{p.sold} pzs</td>
                      <td className="px-3 py-3 text-[#374151] tabular-nums">{p.stock} pzs</td>
                      <td className="px-5 py-3 text-right">
                        <StatusBadge status={p.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-5">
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
              <p className="py-10 text-center text-xs text-[#6B7280]">Sin pedidos aún</p>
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
