import { useEffect, useState } from 'react';
import { btnPrimary, btnSecondary } from '../../components/admin';
import { useAdmin } from '../../context/AdminContext';
import { formatPrice } from '../../data/products';
import { ApiError } from '../../services/http';
import { PAYMENT_LABELS, type Order } from '../../services/orders.service';
import * as sales from '../../services/sales.service';

const input = 'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#0F2A5F]';
const caption = 'mb-1 block text-xs font-medium text-gray-500';
const STEPS: [string, string][] = [
  ['GENERANDO_GUIA', 'Generando guía'], ['GUIA_GENERADA', 'Guía generada'], ['RECOGIDA_PROGRAMADA', 'Recogida programada'], ['RECOGIDO', 'Recogido'],
  ['EN_TRANSITO', 'En tránsito'], ['EN_REPARTO', 'En reparto'], ['ENTREGADO', 'Entregado'], ['NOVEDAD', 'Con novedad'],
  ['DEVUELTO', 'Devuelto'], ['CANCELADO', 'Cancelado'],
];

const FINAL = ['ENTREGADO', 'DEVUELTO', 'CANCELADO'];

/** Pago, guía de envío y vendedor de un pedido. */
export default function OrderSales({ order, shippingOnly = false }: { order: Order; shippingOnly?: boolean }) {
  const { reloadOrders, currentUser } = useAdmin();
  const admin = currentUser?.role === 'ADMIN';
  const [carriers, setCarriers] = useState<sales.Carrier[]>([]);
  const [sellers, setSellers] = useState<{ id: string; first_name: string; last_name: string }[]>([]);
  const ship = order.shipment;
  const canShip = admin || currentUser?.role === 'PEDIDOS';
  const closed = !!ship && FINAL.includes(ship.status);
  const [guide, setGuide] = useState({ carrier: ship?.carrier ?? '', tracking_number: ship?.tracking_number ?? '', estimated_at: ship?.estimated_at ?? '' });
  const [event, setEvent] = useState({ status: '', description: '', location: '' });
  const [reference, setReference] = useState('');
  const [cost, setCost] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    sales.listCarriers().then(setCarriers).catch(() => {});
    if (admin) sales.listSellers().then(rows => setSellers(rows.filter(r => r.status !== 'RETIRADO'))).catch(() => {});
  }, [admin]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await action(); await reloadOrders(); return true; }
    catch (e) { setError(e instanceof ApiError ? e.message : 'No se pudo guardar.'); return false; }
    finally { setBusy(false); }
  };
  const open = !['CANCELADO', 'DEVUELTO'].includes(order.status);

  return (
    <div className={shippingOnly ? 'space-y-3' : 'grid gap-5 lg:grid-cols-2'}>
      {error && <p role="alert" className={`rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 ${shippingOnly ? '' : 'lg:col-span-2'}`}>{error}</p>}
      {!shippingOnly && <div className="space-y-3">
        <div>
          <p className={caption}>Pago · {PAYMENT_LABELS[order.paymentStatus]}</p>
          {admin && open && order.quotePending && (
            <form className="flex gap-2" onSubmit={e => { e.preventDefault(); run(() => sales.registerPayment(order.id, { shipping_cost: cost })); }}>
              <input aria-label="Valor del envío cotizado" required type="number" min={0} placeholder="Valor del envío cotizado" value={cost} onChange={e => setCost(e.target.value)} className={input} />
              <button disabled={busy} className={btnPrimary}>Fijar envío</button>
            </form>
          )}
          {admin && open && !order.quotePending && order.paymentStatus !== 'PAGADO' && (
            <form className="flex gap-2" onSubmit={e => {
              e.preventDefault();
              if (window.confirm(`¿Registrar que se recibieron ${formatPrice(order.total)}?`)) run(() => sales.registerPayment(order.id, { reference }));
            }}>
              <input aria-label="Referencia del pago" placeholder="Referencia o comprobante (opcional)" value={reference} onChange={e => setReference(e.target.value)} className={input} />
              <button disabled={busy} className={`${btnSecondary} whitespace-nowrap`}>Registrar pago</button>
            </form>
          )}
        </div>
        <div>
          <p className={caption}>Vendedor{order.discountCode && ` · código ${order.discountCode}`}</p>
          {admin ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <select aria-label="Vendedor" value={order.seller} disabled={busy} onChange={e => run(() => sales.assignSeller(order.id, e.target.value, order.channel))} className={input}>
                <option value="">Sin vendedor</option>
                {sellers.map(s => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
              </select>
              <select aria-label="Canal de venta" value={order.channel} disabled={busy} onChange={e => run(() => sales.assignSeller(order.id, order.seller, e.target.value))} className={input}>
                <option value="ONLINE">En línea</option><option value="TIENDA">En tienda</option>
              </select>
            </div>
          ) : <p className="text-sm text-gray-700">{order.sellerName || 'Sin vendedor'}</p>}
        </div>
      </div>}

      {!['PENDIENTE', 'CANCELADO'].includes(order.status) && (
        <div className="space-y-2">
          <p className={caption}>Guía de envío{ship && ` · ${ship.status_label}`}</p>
          {ship?.tracking_number && <p className="text-sm text-gray-700">{ship.carrier_name} · guía {ship.tracking_number}
            {ship.tracking_url && <> · <a href={ship.tracking_url} target="_blank" rel="noreferrer" className="font-semibold text-[#0F2A5F]">Rastrear ↗</a></>}</p>}
          {closed && <p className="text-xs text-gray-500">El envío está cerrado y ya no admite cambios.</p>}
          {canShip && !closed && <>
          <form className="grid gap-2 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); run(() => sales.saveShipment(order.id, { ...guide, carrier: guide.carrier || null, estimated_at: guide.estimated_at || null })); }}>
            <select aria-label="Transportadora" value={guide.carrier} onChange={e => setGuide({ ...guide, carrier: e.target.value })} className={input}>
              <option value="">Transportadora…</option>
              {carriers.filter(c => c.is_active || c.id === guide.carrier).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input aria-label="Número de guía" placeholder="Número de guía" value={guide.tracking_number} onChange={e => setGuide({ ...guide, tracking_number: e.target.value })} className={input} />
            <label><span className={caption}>Entrega estimada</span><input type="date" value={guide.estimated_at} onChange={e => setGuide({ ...guide, estimated_at: e.target.value })} className={input} /></label>
            <button disabled={busy} className={`${btnPrimary} self-end`}>Guardar guía</button>
          </form>
          <form className="grid gap-2 sm:grid-cols-2" onSubmit={async e => {
            e.preventDefault();
            if (await run(() => sales.saveShipment(order.id, event))) setEvent({ status: '', description: '', location: '' });
          }}>
            <select aria-label="Movimiento del envío" required value={event.status} onChange={e => setEvent({ ...event, status: e.target.value })} className={input}>
              <option value="">Nuevo movimiento…</option>
              {STEPS.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
            <input aria-label="Lugar" placeholder="Lugar (opcional)" value={event.location} onChange={e => setEvent({ ...event, location: e.target.value })} className={input} />
            <input aria-label="Detalle" placeholder="Detalle (opcional)" value={event.description} onChange={e => setEvent({ ...event, description: e.target.value })} className={input} />
            <button disabled={busy} className={btnSecondary}>Agregar movimiento</button>
          </form>
          </>}
          {ship && ship.events.length > 0 && (
            <ul className="space-y-1 text-xs text-gray-600">
              {ship.events.map((e, i) => <li key={i}>{new Date(e.date).toLocaleString('es-CO')} · {e.label}{e.location && ` · ${e.location}`}{e.description && ` — ${e.description}`}</li>)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
