import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader, btnPrimary, btnSecondary, card, usePdfPreview } from '../../components/admin';
import { useAdmin } from '../../context/AdminContext';
import { formatPrice } from '../../data/products';
import { ORDER_STATUS_LABELS, ORDER_STATUS_TRANSITIONS, ORDER_STATUS_VALUES, PAYMENT_LABELS, isSale, type Order, type OrderStatus } from '../../services/orders.service';
import { ApiError } from '../../services/http';
import OrderSales from './OrderSales';
import { buildDeliveryNote, buildInvoice, buildReceipt, buildTicket, orderRef, salesReport } from '../../utils/salesPdf';

const TONE: Record<OrderStatus, string> = {
  PENDIENTE: 'bg-blue-50 text-blue-700', CONFIRMADO: 'bg-indigo-50 text-indigo-700', EMPACADO: 'bg-amber-50 text-amber-700',
  ENVIADO: 'bg-purple-50 text-purple-700', ENTREGADO: 'bg-emerald-50 text-emerald-700', CANCELADO: 'bg-red-50 text-red-700',
  EN_TRANSITO: 'bg-purple-50 text-purple-700', DEVUELTO: 'bg-red-50 text-red-700',
};
const FLOW: OrderStatus[] = ['PENDIENTE', 'CONFIRMADO', 'EMPACADO', 'ENVIADO', 'ENTREGADO'];
const field = 'w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F2A5F]';
const caption = 'mb-1 block text-xs font-medium text-gray-500';
const when = (value: string) => new Date(value).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
const blank = { number: '', customer: '', city: '', status: '', from: '', to: '' };

export default function AdminOrders() {
  const { orders, updateOrderStatus, products } = useAdmin();
  const { open, viewer } = usePdfPreview();
  const [params] = useSearchParams();
  const [filters, setFilters] = useState(() => ({ ...blank, customer: params.get('q') ?? '' }));
  useEffect(() => { const q = params.get('q'); if (q !== null) setFilters(f => ({ ...f, customer: q })); }, [params]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const has = (value: string, query: string) => value.toLowerCase().includes(query.trim().toLowerCase());
  const filtered = orders
    .filter(o =>
      has(`${orderRef(o)} ${o.id}`, filters.number)
      && has(`${o.customerName} ${o.customerEmail} ${o.customerPhone}`, filters.customer)
      && has(o.city, filters.city)
      && (!filters.status || o.status === filters.status)
      && (!filters.from || o.date >= filters.from)
      && (!filters.to || o.date <= filters.to))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const count = (...states: OrderStatus[]) => orders.filter(o => states.includes(o.status)).length;
  const stats: [string, string | number][] = [
    ['Por procesar', count('PENDIENTE', 'CONFIRMADO', 'EMPACADO')],
    ['Enviados', count('ENVIADO')],
    ['Entregados', count('ENTREGADO')],
    ['Ventas (sin cancelados ni devueltos)', formatPrice(orders.filter(o => isSale(o)).reduce((sum, o) => sum + o.total, 0))],
  ];
  const exempt = () => new Set(products.filter(p => p.categoryId === 'libros').map(p => p.variantId));
  const set = (key: keyof typeof blank, value: string) => setFilters(f => ({ ...f, [key]: value }));
  const input = (key: keyof typeof blank, name: string, placeholder = '', type = 'text') => (
    <label><span className={caption}>{name}</span>
      <input type={type} value={filters[key]} placeholder={placeholder} onChange={e => set(key, e.target.value)} className={field} /></label>
  );

  const change = async (order: Order, status: OrderStatus) => {
    const warning = status === 'CANCELADO' ? '\nEsta acción no se puede deshacer.' : '';
    if (!window.confirm(`¿Marcar el pedido ${orderRef(order)} como "${ORDER_STATUS_LABELS[status]}"?${warning}`)) return;
    setBusy(true); setError('');
    try {
      await updateOrderStatus(order.id, status);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo actualizar el estado del pedido.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <PageHeader title="Pedidos" subtitle={`${filtered.length} de ${orders.length} pedidos`}>
        <button onClick={() => open(() => salesReport(filtered, 'Pedidos filtrados'))} className={btnSecondary}>Exportar PDF</button>
      </PageHeader>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([name, value]) => (
          <div key={name} className={`${card} p-4`}><p className="text-xs text-gray-500">{name}</p><p className="mt-1 text-2xl font-semibold text-gray-900">{value}</p></div>
        ))}
      </div>

      <div className={`${card} mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3`}>
        {input('number', 'Número de pedido', 'Número o ID…')}
        {input('customer', 'Cliente', 'Nombre, correo o teléfono…')}
        {input('city', 'Ciudad', 'Ciudad de envío…')}
        <label><span className={caption}>Estado</span>
          <select value={filters.status} onChange={e => set('status', e.target.value)} className={field}>
            <option value="">Todos los estados</option>
            {ORDER_STATUS_VALUES.map(s => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]} ({count(s)})</option>)}
          </select></label>
        {input('from', 'Fecha desde', '', 'date')}
        {input('to', 'Fecha hasta', '', 'date')}
        {Object.values(filters).some(Boolean) && <button onClick={() => setFilters(blank)} className="justify-self-start text-xs font-semibold text-[#0F2A5F]">Limpiar filtros</button>}
      </div>

      <div className="space-y-3">
        {!filtered.length && <div className={`${card} px-4 py-14 text-center text-sm text-gray-500`}>{orders.length ? 'Ningún pedido coincide con los filtros.' : 'Todavía no hay pedidos.'}</div>}
        {filtered.map(order => {
          const isOpen = expanded === order.id;
          const step = FLOW.indexOf(order.status === 'EN_TRANSITO' ? 'ENVIADO' : order.status);
          const next = ORDER_STATUS_TRANSITIONS[order.status];
          const place = [order.address, order.city, 'Colombia'].filter(Boolean).join(', ');
          return (
            <article key={order.id} className={`${card} overflow-hidden`}>
              <div className="grid items-center gap-3 px-4 py-4 md:grid-cols-[1.2fr_1fr_1.2fr_auto]">
                <div>
                  <p className="text-sm font-semibold text-gray-900">Pedido #{orderRef(order)}
                    <span className={`ml-2 rounded-md px-2 py-0.5 text-xs ${TONE[order.status]}`}>{ORDER_STATUS_LABELS[order.status]}</span>
                    <span className={`ml-1 rounded-md px-2 py-0.5 text-xs ${order.paymentStatus === 'PAGADO' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>{PAYMENT_LABELS[order.paymentStatus]}</span></p>
                  <p className="text-xs text-gray-500">{when(order.createdAt)}</p>
                </div>
                <div className="min-w-0"><p className="truncate text-sm text-gray-900">{order.customerName}</p><p className="truncate text-xs text-gray-500">{order.customerEmail}</p></div>
                <div className="min-w-0"><p className="truncate text-sm text-gray-900">{order.address}</p><p className="truncate text-xs text-gray-500">{order.city}</p></div>
                <div className="flex items-center justify-between gap-3 md:justify-end">
                  <div className="text-right"><p className="text-base font-bold text-gray-900">{formatPrice(order.total)}</p><p className="text-[11px] text-gray-500">{order.paymentMethod}</p></div>
                  <button aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : order.id)} className={btnSecondary}>{isOpen ? 'Menos' : 'Ver más'}</button>
                </div>
              </div>

              {isOpen && (
                <div className="space-y-5 border-t border-gray-100 px-4 py-4">
                  <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
                    <div>
                      <p className={caption}>Productos ({order.items.length})</p>
                      <ul className="divide-y divide-gray-100 text-sm">
                        {order.items.map((item, i) => (
                          <li key={i} className="flex justify-between gap-3 py-2"><span>{item.qty} × {item.name}</span><span className="whitespace-nowrap font-medium">{formatPrice(item.price * item.qty)}</span></li>
                        ))}
                        {order.shippingCost > 0 && <li className="flex justify-between py-2 text-gray-500"><span>Envío</span><span>{formatPrice(order.shippingCost)}</span></li>}
                        {order.discountAmount > 0 && <li className="flex justify-between py-2 text-emerald-700"><span>Descuento</span><span>- {formatPrice(order.discountAmount)}</span></li>}
                        <li className="flex justify-between py-2 font-bold"><span>Total</span><span>{formatPrice(order.total)}</span></li>
                      </ul>
                    </div>
                    <div>
                      <p className={caption}>Entrega</p>
                      <div className="rounded-lg bg-gray-50 p-3 text-sm">
                        <p className="font-medium text-gray-900">{order.customerName}</p>
                        {order.customerPhone && <a href={`tel:${order.customerPhone}`} className="block text-[#0F2A5F]">{order.customerPhone}</a>}
                        <p className="text-gray-700">{order.address}, {order.city}</p>
                        <p className="text-xs text-gray-500">{order.deliveryMethod}</p>
                        {order.deliveryEstimate && <p className="text-xs text-gray-500">{order.deliveryEstimate}</p>}
                        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-[#0F2A5F] underline">Ver en Google Maps</a>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className={caption}>Flujo del pedido</p>
                    <div className="flex flex-wrap gap-2">
                      {FLOW.map((status, i) => {
                        const current = status === order.status, done = step > i, available = next.includes(status);
                        return (
                          <button key={status} disabled={!available || busy} onClick={() => change(order, status)}
                            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                              current ? 'border-[#0F2A5F] bg-[#0F2A5F] text-white' : done ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : available ? 'border-[#0F2A5F] text-[#0F2A5F] hover:bg-[#EEF1F8]' : 'border-gray-200 text-gray-300'}`}>
                            {done && '✓ '}{ORDER_STATUS_LABELS[status]}
                          </button>
                        );
                      })}
                      {(['EN_TRANSITO', 'DEVUELTO'] as const).map(s => next.includes(s) && <button key={s} disabled={busy} onClick={() => change(order, s)} className={btnSecondary}>{ORDER_STATUS_LABELS[s]}</button>)}
                      {next.includes('CANCELADO') && <button disabled={busy} onClick={() => change(order, 'CANCELADO')} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">Cancelar pedido</button>}
                    </div>
                  </div>

                  <OrderSales order={order} />

                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => open(() => buildInvoice(order, exempt()))} className={btnPrimary}>Ver comprobante</button>
                    <button onClick={() => open(() => buildReceipt(order))} className={btnSecondary}>Recibo</button>
                    <button onClick={() => open(() => buildTicket(order))} className={btnSecondary}>Tirilla 80 mm</button>
                    <button onClick={() => open(() => buildDeliveryNote(order))} className={btnSecondary}>Remisión</button>
                  </div>

                  {order.history.length > 0 && (
                    <details>
                      <summary className="cursor-pointer text-xs font-semibold text-gray-600">Historial de actividad</summary>
                      <ul className="mt-2 space-y-1 text-xs text-gray-600">
                        {order.history.map((h, i) => <li key={i}>{when(h.date)} · {ORDER_STATUS_LABELS[h.status]}{h.note && ` — ${h.note}`}</li>)}
                      </ul>
                    </details>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {viewer}
    </div>
  );
}
