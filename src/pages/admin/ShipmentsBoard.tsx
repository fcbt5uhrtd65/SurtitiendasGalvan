import { useState } from 'react';
import { PageHeader, btnSecondary, card } from '../../components/admin';
import { useAdmin } from '../../context/AdminContext';
import { formatPrice } from '../../data/products';
import type { Order } from '../../services/orders.service';
import { orderRef } from '../../utils/orderRef';
import OrderSales from './OrderSales';

type Group = 'por_despachar' | 'en_camino' | 'novedad' | 'entregado' | 'cerrado';

const GROUPS: [Group, string, string][] = [
  ['por_despachar', 'Por despachar', 'text-[#8a6100]'],
  ['en_camino', 'En camino', 'text-navy'],
  ['novedad', 'Con novedad', 'text-brand-red'],
  ['entregado', 'Entregados', 'text-[#17663f]'],
  ['cerrado', 'Devueltos o cancelados', 'text-gray-500'],
];

/** En qué montón cae un envío. El estado del pedido manda cuando ya se cerró. */
function groupOf(order: Order): Group {
  const status = order.shipment?.status ?? 'PENDIENTE';
  if (status === 'CANCELADO' || status === 'DEVUELTO' || order.status === 'CANCELADO' || order.status === 'DEVUELTO') return 'cerrado';
  if (status === 'ENTREGADO' || order.status === 'ENTREGADO') return 'entregado';
  if (status === 'NOVEDAD') return 'novedad';
  if (['RECOGIDO', 'EN_TRANSITO', 'EN_REPARTO'].includes(status) || order.status === 'ENVIADO' || order.status === 'EN_TRANSITO') return 'en_camino';
  return 'por_despachar';
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const day = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
const today = () => new Date().toLocaleDateString('en-CA');

export default function ShipmentsBoard() {
  const { orders, reloadOrders } = useAdmin();
  const [group, setGroup] = useState<Group>('por_despachar');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState('');

  // Solo domicilios ya confirmados: lo de recoger en tienda no lleva guía.
  const rows = orders.filter(o => !/tienda/i.test(o.deliveryMethod) && o.status !== 'PENDIENTE');
  const words = plain(search).split(/\s+/).filter(Boolean);
  // Al buscar se mira en todos los estados.
  const list = rows.filter(o => words.length
    ? words.every(w => plain([orderRef(o), o.customerName, o.city, o.address, o.shipment?.tracking_number, o.shipment?.carrier_name].join(' ')).includes(w))
    : groupOf(o) === group);
  const late = (o: Order) => !!o.shipment?.estimated_at && o.shipment.estimated_at < today() && !['entregado', 'cerrado'].includes(groupOf(o));

  return (
    <>
      <PageHeader title="Envíos" subtitle="Registra la guía de cada pedido y anota por dónde va. El cliente lo ve en Mis pedidos.">
        <button className={btnSecondary} onClick={() => reloadOrders().catch(() => {})}>Actualizar</button>
      </PageHeader>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {GROUPS.map(([key, name, tone]) => (
          <button key={key} type="button" aria-pressed={!words.length && group === key} onClick={() => { setGroup(key); setSearch(''); }}
            className={`${card} p-4 text-left ${!words.length && group === key ? 'outline outline-2 outline-navy' : ''}`}>
            <span className={`block text-2xl font-bold ${tone}`}>{rows.filter(o => groupOf(o) === key).length}</span>
            <span className="text-xs text-gray-500">{name}</span>
          </button>
        ))}
      </div>

      <input type="search" aria-label="Buscar envíos" value={search} onChange={e => setSearch(e.target.value)}
        placeholder="Buscar por pedido, cliente, ciudad o número de guía…" className="mb-4 h-11 w-full rounded-xl px-4 text-sm outline-none" />

      <div className="space-y-3">
        {!list.length && <p className={`${card} px-4 py-12 text-center text-sm text-gray-500`}>{words.length ? 'Ningún envío coincide.' : 'No hay envíos en este estado.'}</p>}
        {list.map(order => (
          <article key={order.id} className={`${card} p-4`}>
            <div className="grid items-center gap-3 md:grid-cols-[1fr_1.4fr_1.2fr_auto]">
              <div>
                <p className="text-sm font-semibold text-gray-900">Pedido #{orderRef(order)}</p>
                <p className="text-xs text-gray-500">{order.customerName} · {formatPrice(order.total)}</p>
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm text-gray-900">{order.city}</p>
                <p className="truncate text-xs text-gray-500">{order.address}</p>
              </div>
              <div>
                <p className="text-sm text-gray-900">{order.shipment?.status_label ?? 'Sin guía'}
                  {late(order) && <span className="ml-2 rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">Atrasado</span>}</p>
                <p className="text-xs text-gray-500">
                  {order.shipment?.tracking_number ? `${order.shipment.carrier_name} ${order.shipment.tracking_number}` : 'Falta la transportadora'}
                  {order.shipment?.estimated_at && ` · llega ${day(order.shipment.estimated_at)}`}
                </p>
              </div>
              <button className={btnSecondary} aria-expanded={openId === order.id} onClick={() => setOpenId(openId === order.id ? '' : order.id)}>
                {openId === order.id ? 'Cerrar' : 'Gestionar'}
              </button>
            </div>
            {openId === order.id && <div className="mt-4"><OrderSales order={order} shippingOnly /></div>}
          </article>
        ))}
      </div>
    </>
  );
}
