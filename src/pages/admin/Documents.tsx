import { useState } from 'react';
import { useAdmin } from '../../context/AdminContext';
import { btnPrimary, btnSecondary, card, PageHeader, usePdfPreview } from '../../components/admin';
import { formatPrice } from '../../data/products';
import { BUSINESS } from '../../data/company';
import { ORDER_STATUS_LABELS } from '../../services/orders.service';
import { buildDeliveryNote, buildReceipt, buildReport, buildTicket, orderRef, salesReport } from '../../utils/salesPdf';

export default function Documents() {
  const { orders, products, customers } = useAdmin();
  const { open, viewer } = usePdfPreview();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');

  const inPeriod = orders.filter(o => (!from || o.date >= from) && (!to || o.date <= to));
  const q = search.trim().toLowerCase();
  const rows = inPeriod
    .filter(o => !q || orderRef(o).toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date));
  const period = from || to ? `Del ${from || 'inicio'} al ${to || 'hoy'}` : 'Todas las fechas';

  const inventory = () => buildReport({
    title: 'Inventario',
    subtitle: 'Existencias actuales',
    filename: 'inventario.pdf',
    summary: [
      ['Referencias', String(products.length)],
      ['Sin existencias', String(products.filter(p => p.stock === 0).length)],
      ['Stock bajo (1 a 5)', String(products.filter(p => p.stock > 0 && p.stock <= 5).length)],
      ['Valor a precio de venta', formatPrice(products.reduce((s, p) => s + p.price * p.stock, 0))],
    ],
    columns: [{ title: 'Producto', width: 105 }, { title: 'Marca', width: 50 }, { title: 'Categoría', width: 42 }, { title: 'Precio', width: 30, align: 'right' }, { title: 'Stock', width: 20, align: 'right' }],
    rows: [...products].sort((a, b) => a.stock - b.stock).map(p => [p.name, p.brand, p.category, formatPrice(p.price), String(p.stock)]),
  });

  const directory = () => buildReport({
    title: 'Clientes',
    subtitle: 'Directorio y compras',
    filename: 'clientes.pdf',
    summary: [
      ['Registrados', String(customers.length)],
      ['Con compras', String(customers.filter(c => c.totalOrders > 0).length)],
      ['Total comprado', formatPrice(customers.reduce((s, c) => s + c.totalSpent, 0))],
    ],
    columns: [{ title: 'Nombre', width: 60 }, { title: 'Correo', width: 75 }, { title: 'Ciudad', width: 42 }, { title: 'Pedidos', width: 25, align: 'right' }, { title: 'Total', width: 45, align: 'right' }],
    rows: [...customers].sort((a, b) => b.totalSpent - a.totalSpent).map(c => [c.name, c.email, c.city, String(c.totalOrders), formatPrice(c.totalSpent)]),
  });

  const reports = [
    { title: 'Ventas', text: `${inPeriod.length} pedidos · ${period.toLowerCase()}`, build: () => salesReport(inPeriod, period) },
    { title: 'Inventario', text: `${products.length} referencias y su stock`, build: inventory },
    { title: 'Clientes', text: `${customers.length} clientes y sus compras`, build: directory },
  ];

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <PageHeader title="Recibos y reportes" subtitle="Documentos en PDF para entregar, imprimir o archivar." />

      {!BUSINESS.nit && (
        <p className="mb-5 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Falta el NIT y los datos del negocio. Complétalos en <code className="font-mono">src/data/company.ts</code> para que salgan en los PDF.
        </p>
      )}

      <div className="mb-4 flex flex-wrap items-end gap-3">
        {([['Desde', from, setFrom], ['Hasta', to, setTo]] as const).map(([label, value, set]) => (
          <label key={label} className="text-xs font-semibold text-gray-600">
            {label}
            <input type="date" value={value} onChange={e => set(e.target.value)} className="mt-1 block rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-normal" />
          </label>
        ))}
        {(from || to) && <button onClick={() => { setFrom(''); setTo(''); }} className={btnSecondary}>Quitar fechas</button>}
      </div>

      <div className="mb-8 grid gap-4 md:grid-cols-3">
        {reports.map(r => (
          <div key={r.title} className={`${card} flex items-center justify-between gap-3 p-5`}>
            <div>
              <h2 className="text-base font-semibold text-gray-900">Reporte de {r.title.toLowerCase()}</h2>
              <p className="mt-1 text-xs text-gray-500">{r.text}</p>
            </div>
            <button onClick={() => open(r.build)} className={btnPrimary}>PDF</button>
          </div>
        ))}
      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
          <h2 className="text-base font-semibold text-gray-900">Recibos por pedido</h2>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar pedido o cliente" className="rounded-md border border-gray-300 px-3 py-2 text-sm" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-gray-50 text-left text-[11px] uppercase tracking-wider text-gray-500">
              <tr>{['Pedido', 'Fecha', 'Cliente', 'Estado', 'Total', 'Documentos'].map(h => <th key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map(o => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-mono text-xs font-semibold">{orderRef(o)}</td>
                  <td className="px-5 py-3 text-gray-600">{o.date}</td>
                  <td className="px-5 py-3 text-gray-900">{o.customerName}</td>
                  <td className="px-5 py-3 text-gray-600">{ORDER_STATUS_LABELS[o.status]}</td>
                  <td className="px-5 py-3 font-semibold text-gray-900">{formatPrice(o.total)}</td>
                  <td className="px-5 py-3">
                    <div className="flex gap-1.5">
                      <button onClick={() => open(() => buildReceipt(o))} className={btnSecondary}>Recibo</button>
                      <button onClick={() => open(() => buildTicket(o))} className={btnSecondary}>Tirilla</button>
                      <button onClick={() => open(() => buildDeliveryNote(o))} className={btnSecondary}>Remisión</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-14 text-center text-sm text-gray-500">No hay pedidos en este período.</p>}
        </div>
      </div>
      {viewer}
    </div>
  );
}
