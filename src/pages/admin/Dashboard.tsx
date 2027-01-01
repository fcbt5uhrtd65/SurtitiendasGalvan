import { useNavigate } from 'react-router';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { btnPrimary, btnSecondary, card, PageHeader, usePdfPreview } from '../../components/admin';
import { Gift, Grid, Truck, User } from '../../components/Icons';
import { useAdmin } from '../../context/AdminContext';
import { formatPrice } from '../../data/products';
import { ORDER_STATUS_LABELS, ORDER_STATUS_VALUES, isSale, type OrderStatus } from '../../services/orders.service';
import { localDate } from '../../utils/date';
import { orderRef, salesReport } from '../../utils/salesPdf';

const NAVY = '#0f2a5f';

const STATUS_DOT: Record<OrderStatus, string> = {
  EN_TRANSITO: 'bg-purple-500', DEVUELTO: 'bg-red-500',
  PENDIENTE: 'bg-amber-500',
  CONFIRMADO: 'bg-sky-500',
  EMPACADO: 'bg-indigo-500',
  ENVIADO: 'bg-violet-500',
  ENTREGADO: 'bg-emerald-500',
  CANCELADO: 'bg-red-500',
};

/** Fechas locales de `count` días, terminando hace `offset` días. */
function dayRange(count: number, offset = 0) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - offset - (count - 1 - i));
    return { label: d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' }), date: localDate(d) };
  });
}

function Stat({ label, value, note, trend }: {
  label: string; value: string; note: string; trend?: number;
}) {
  return (
    <div className="border-b border-r border-[#e8ebf2] px-5 py-4 xl:border-b-0">
      <p className="text-[10px] uppercase tracking-[0.14em] text-stone">{label}</p>
      <p className="mt-1 truncate text-xl font-semibold text-navy md:text-2xl">{value}</p>
      <p className="mt-1 text-xs text-gray-500">
        {trend !== undefined && (
          <span className={`mr-1.5 font-semibold ${trend >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
            {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}%
          </span>
        )}
        {note}
      </p>
    </div>
  );
}

function CardTitle({ title, note, action, onAction }: { title: string; note?: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-5">
      <div>
        <h2>{title}</h2>
        {note && <p className="mt-0.5 text-xs text-gray-500">{note}</p>}
      </div>
      {action && <button onClick={onAction} className="whitespace-nowrap text-xs font-semibold text-[#0f2a5f] hover:underline">{action}</button>}
    </div>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="px-5 py-10 text-center text-sm text-gray-400">{children}</p>
);

export default function Dashboard() {
  const navigate = useNavigate();
  const { open, viewer } = usePdfPreview();
  const { orders, customers, products, currentUser } = useAdmin();

  const valid = orders.filter(isSale);
  const sum = (list: typeof orders) => list.reduce((s, o) => s + o.total, 0);

  const week = dayRange(7);
  const chart = week.map(({ label, date }) => ({ label, ventas: sum(valid.filter(o => o.date === date)) }));
  const weekTotal = chart.reduce((s, d) => s + d.ventas, 0);
  const previousDates = new Set(dayRange(7, 7).map(d => d.date));
  const previousTotal = sum(valid.filter(o => previousDates.has(o.date)));
  // Sin ventas en la semana anterior no hay con qué comparar.
  const trend = previousTotal > 0 ? Math.round(((weekTotal - previousTotal) / previousTotal) * 100) : undefined;

  const pending = orders.filter(o => o.status === 'PENDIENTE' || o.status === 'CONFIRMADO' || o.status === 'EMPACADO');
  const lowStock = products.filter(p => p.isActive !== false && p.stock <= 5).sort((a, b) => a.stock - b.stock);
  const recent = [...orders].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);

  const byStatus = ORDER_STATUS_VALUES.map(status => ({ status, count: orders.filter(o => o.status === status).length }));
  const maxStatus = Math.max(1, ...byStatus.map(s => s.count));

  const sold: Record<string, { name: string; revenue: number; qty: number }> = {};
  valid.forEach(o => o.items.forEach(item => {
    sold[item.productId] ??= { name: item.name, revenue: 0, qty: 0 };
    sold[item.productId].revenue += item.price * item.qty;
    sold[item.productId].qty += item.qty;
  }));
  const top = Object.values(sold).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  const maxTop = Math.max(1, ...top.map(p => p.revenue));

  const firstName = currentUser?.name?.split(/[ @]/)[0] || 'equipo';
  const isAdmin = currentUser?.role === 'ADMIN';

  const shortcuts = [
    { label: 'Productos', hint: `${products.length} en el catálogo`, to: '/admin/products', tint: 'bg-[#dfe5f5] text-navy', icon: <Grid size={20} /> },
    { label: 'Pedidos', hint: `${pending.length} por procesar`, to: '/admin/orders', tint: 'bg-[#ffdee4] text-brand-red', icon: <Truck size={20} /> },
    ...(isAdmin ? [
      { label: 'Descuentos', hint: 'Códigos y promociones', to: '/admin/descuentos', tint: 'bg-[#fdf0c4] text-[#8a6100]', icon: <Gift size={20} /> },
      { label: 'Empleados', hint: 'Recursos Humanos', to: '/admin/rrhh/empleados', tint: 'bg-[#e8dff9] text-[#5b3fa8]', icon: <User size={20} /> },
    ] : [
      { label: 'Clientes', hint: `${customers.length} registrados`, to: '/admin/customers', tint: 'bg-[#fdf0c4] text-[#8a6100]', icon: <User size={20} /> },
      { label: 'Recibos', hint: 'PDF y reportes', to: '/admin/documents', tint: 'bg-[#e8dff9] text-[#5b3fa8]', icon: <Gift size={20} /> },
    ]),
  ];

  const active = products.filter(p => p.isActive !== false);
  const soldOut = active.filter(p => p.stock <= 0).length;
  const running = active.filter(p => p.stock > 0 && p.stock <= 5).length;
  const samplePhotos = active.filter(p => !p.image.startsWith('/')).length;
  const tasks = [
    { count: pending.length, text: 'pedidos por preparar y enviar', to: '/admin/orders', urgent: true },
    { count: soldOut, text: 'productos agotados', to: '/admin/products', urgent: true },
    { count: running, text: 'productos por agotarse', to: '/admin/products', urgent: false },
    { count: samplePhotos, text: 'productos sin foto propia', to: '/admin/products', urgent: false },
  ].filter(t => t.count > 0);

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:p-8">
      <PageHeader title={`Hola, ${firstName}`} subtitle="Así va la tienda hoy.">
        <button onClick={() => open(() => salesReport(orders, 'Todas las fechas'))} className={btnSecondary}>Reporte de ventas PDF</button>
        <button onClick={() => navigate('/admin/products')} className={btnPrimary}>Gestionar productos</button>
      </PageHeader>

      <nav aria-label="Accesos rápidos" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {shortcuts.map(item => (
          <button key={item.label} type="button" onClick={() => navigate(item.to)} className={`${card} group flex items-center gap-3 p-4 text-left transition-transform hover:-translate-y-0.5`}>
            <span className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl ${item.tint}`}>{item.icon}</span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-ink group-hover:text-navy">{item.label}</span>
              <span className="block truncate text-xs text-stone">{item.hint}</span>
            </span>
          </button>
        ))}
      </nav>

      <section className={`${card} p-5`}>
        <h2>Para hacer hoy</h2>
        {tasks.length === 0 ? <p className="mt-3 text-sm text-stone">Todo al día. No hay nada pendiente.</p> : (
          <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {tasks.map(task => (
              <li key={task.text}>
                <button type="button" onClick={() => navigate(task.to)} className="flex w-full items-center gap-3 rounded-xl bg-cream p-3 text-left hover:shadow-md">
                  <span className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-bold text-white ${task.urgent ? 'bg-brand-red' : 'bg-navy'}`}>{task.count}</span>
                  <span className="flex-1 text-sm text-ink">{task.text}</span>
                  <span aria-hidden className="text-stone">→</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={`${card} grid grid-cols-2 overflow-hidden xl:grid-cols-4`}>
        <Stat label="Ventas (7 días)" value={formatPrice(weekTotal)} trend={trend}
          note={trend === undefined ? 'sin semana anterior' : 'vs. 7 días antes'} />
        <Stat label="Por procesar" value={String(pending.length)} note={`${formatPrice(sum(pending))} en pedidos`} />
        <Stat label="Ticket promedio" value={formatPrice(valid.length ? Math.round(sum(valid) / valid.length) : 0)} note={`${valid.length} pedidos válidos`} />
        <Stat label="Clientes" value={String(customers.length)} note={`${customers.filter(c => c.totalOrders > 0).length} con compras`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <section className={`${card} lg:col-span-2`}>
          <CardTitle title="Ventas de los últimos 7 días" note={`Total ${formatPrice(weekTotal)}`} />
          <div className="px-3 pb-3 pt-4">
            {weekTotal === 0 ? <p className="flex h-[230px] items-center justify-center text-sm text-gray-400">Sin ventas en los últimos 7 días.</p> : (
            <ResponsiveContainer width="100%" height={230}>
              <AreaChart data={chart} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#f2f4f7" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#667085' }} axisLine={false} tickLine={false} />
                <YAxis width={44} tick={{ fontSize: 11, fill: '#667085' }} axisLine={false} tickLine={false}
                  domain={[0, (max: number) => Math.max(max, 10000)]}
                  tickFormatter={v => (v === 0 ? '$0' : `$${Math.round(v / 1000)}k`)} />
                <Tooltip formatter={v => [formatPrice(Number(v)), 'Ventas']} cursor={{ stroke: '#c7cfe0' }}
                  contentStyle={{ border: 'none', borderRadius: 10, fontSize: 12, boxShadow: '0 8px 24px rgb(16 24 40 / 0.14)' }} />
                <Area type="monotone" dataKey="ventas" stroke={NAVY} strokeWidth={2} fill={NAVY} fillOpacity={0.07}
                  activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>)}
          </div>
        </section>

        <section className={card}>
          <CardTitle title="Pedidos por estado" note={`${orders.length} en total`} />
          <ul className="space-y-3.5 p-5">
            {byStatus.map(({ status, count }) => (
              <li key={status}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-gray-600">{ORDER_STATUS_LABELS[status]}</span>
                  <span className="font-semibold text-gray-900">{count}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#f2f4f7]">
                  <div className="h-full rounded-full bg-[#0f2a5f]" style={{ width: `${(count / maxStatus) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <section className={`${card} overflow-hidden lg:col-span-2`}>
          <CardTitle title="Pedidos recientes" action="Ver todos" onAction={() => navigate('/admin/orders')} />
          {recent.length === 0 ? <Empty>Aún no hay pedidos.</Empty> : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead>
                  <tr><th>Pedido</th><th>Cliente</th><th>Estado</th><th className="!text-right">Total</th></tr>
                </thead>
                <tbody>
                  {recent.map(o => (
                    <tr key={o.id} className="hover:bg-gray-50">
                      <td>
                        <p className="font-medium text-gray-900">{orderRef(o)}</p>
                        <p className="text-xs text-gray-500">{o.date}</p>
                      </td>
                      <td className="text-gray-700">{o.customerName}</td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-gray-700">
                          <span className={`h-2 w-2 rounded-full ${STATUS_DOT[o.status]}`} />
                          {ORDER_STATUS_LABELS[o.status]}
                        </span>
                      </td>
                      <td className="text-right font-semibold text-gray-900">{formatPrice(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={card}>
          <CardTitle title="Inventario por reponer" note={`${lowStock.length} productos con 5 unidades o menos`}
            action="Ver" onAction={() => navigate('/admin/products')} />
          {lowStock.length === 0 ? <Empty>Todo el inventario está al día.</Empty> : (
            <ul className="divide-y divide-[#f2f4f7] px-5 py-2">
              {lowStock.slice(0, 6).map(p => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <img src={p.image} alt="" className="h-9 w-9 flex-shrink-0 rounded-lg object-cover ring-1 ring-gray-100" />
                  <p className="min-w-0 flex-1 truncate text-[13px] text-gray-800">{p.name}</p>
                  <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ${p.stock === 0 ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>
                    {p.stock === 0 ? 'Agotado' : `Quedan ${p.stock}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={card}>
        <CardTitle title="Productos más vendidos" note="Por ingresos" />
        {top.length === 0 ? <Empty>Sin ventas registradas.</Empty> : (
          <ul className="space-y-3 p-5">
            {top.map(p => (
              <li key={p.name} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]">
                <p className="truncate text-[13px] text-gray-800">{p.name} <span className="text-gray-400">· {p.qty} u.</span></p>
                <div className="order-last col-span-2 h-1.5 overflow-hidden rounded-full bg-[#f2f4f7] sm:order-none sm:col-span-1">
                  <div className="h-full rounded-full bg-[#0f2a5f]" style={{ width: `${(p.revenue / maxTop) * 100}%` }} />
                </div>
                <p className="text-right text-[13px] font-semibold text-gray-900">{formatPrice(p.revenue)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      {viewer}
    </div>
  );
}
