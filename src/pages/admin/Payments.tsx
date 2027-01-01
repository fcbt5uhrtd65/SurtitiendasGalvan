import { useEffect, useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card, usePdfPreview } from '../../components/admin';
import { useAdmin } from '../../context/AdminContext';
import { formatPrice } from '../../data/products';
import { ApiError } from '../../services/http';
import * as sales from '../../services/sales.service';
import { buildPaymentsReport } from '../../utils/paymentsPdf';
import { buildInvoice } from '../../utils/salesPdf';

const field = 'h-11 rounded-xl px-3 text-sm outline-none';
const TONE: Record<string, string> = { APPROVED: 'bg-emerald-50 text-emerald-700', PENDING: 'bg-[#fdf0c4] text-[#8a6100]' };
const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'No se pudieron cargar los pagos.');
const when = (date: string) => new Date(date).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

export default function Payments() {
  const { orders } = useAdmin();
  const [filters, setFilters] = useState<sales.PaymentFilters>({ q: '', status: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<sales.PaymentPage | null>(null);
  const [error, setError] = useState('');
  const { open, viewer } = usePdfPreview();

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => sales.listPayments(filters, page)
      .then(result => { if (current) { setData(result); setError(''); } })
      .catch(e => { if (current) setError(errorText(e)); }), 250);
    return () => { current = false; clearTimeout(timer); };
  }, [filters, page]);

  const set = (patch: Partial<sales.PaymentFilters>) => { setFilters(f => ({ ...f, ...patch })); setPage(1); };
  const rows = data?.rows ?? [];
  const cards: [string, string, string, string][] = [
    ['APPROVED', 'Aprobados', String(data?.totals.approved ?? 0), 'text-[#17663f]'],
    ['PENDING', 'Pendientes', String(data?.totals.pending ?? 0), 'text-[#8a6100]'],
    ['REJECTED', 'Rechazados o anulados', String(data?.totals.rejected ?? 0), 'text-brand-red'],
    ['', 'Total recibido', formatPrice(data?.totals.amount ?? 0), 'text-navy'],
  ];

  const excel = async () => {
    try {
      const url = URL.createObjectURL(await sales.paymentsExcel(filters));
      Object.assign(document.createElement('a'), { href: url, download: 'pagos.xlsx' }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setError(errorText(e)); }
  };
  const report = () => open(async () => buildPaymentsReport(await sales.allPayments(filters)));

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <PageHeader title="Pagos" subtitle="Cada cobro e intento de pago, de Wompi o registrado a mano.">
        <button className={btnSecondary} disabled={!rows.length} onClick={excel}>Excel</button>
        <button className={btnPrimary} disabled={!rows.length} onClick={report}>PDF</button>
      </PageHeader>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([status, name, value, tone]) => (
          <button key={name} type="button" aria-pressed={filters.status === status} onClick={() => set({ status })}
            className={`${card} p-4 text-left ${status && filters.status === status ? 'outline outline-2 outline-navy' : ''}`}>
            <span className={`block text-2xl font-bold ${tone}`}>{value}</span>
            <span className="text-xs text-gray-500">{name}</span>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <input type="search" aria-label="Buscar pagos" placeholder="Referencia, pedido o cliente…" value={filters.q} onChange={e => set({ q: e.target.value })} className={`${field} min-w-[220px] flex-1`} />
        <select aria-label="Estado" value={filters.status} onChange={e => set({ status: e.target.value })} className={field}>
          <option value="">Todos los estados</option>
          <option value="APPROVED">Aprobados</option><option value="PENDING">Pendientes</option><option value="REJECTED">Rechazados o anulados</option>
        </select>
        <label className="flex items-center gap-2 text-xs text-gray-500">Desde<input type="date" value={filters.from} onChange={e => set({ from: e.target.value })} className={field} /></label>
        <label className="flex items-center gap-2 text-xs text-gray-500">Hasta<input type="date" value={filters.to} onChange={e => set({ to: e.target.value })} className={field} /></label>
      </div>

      {!data && !error && <p className="text-sm text-gray-500">Cargando…</p>}
      {data && !rows.length && <p className={`${card} px-4 py-12 text-center text-sm text-gray-500`}>No hay pagos con esos filtros.</p>}
      <div className="space-y-3">
        {rows.map(p => {
          const order = orders.find(o => o.id === p.order);
          return (
            <article key={p.id} className={`${card} grid items-center gap-3 p-4 md:grid-cols-[1.2fr_1.4fr_1fr_auto]`}>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">Pedido #{p.order_number}</p>
                <p className="truncate text-xs text-gray-500">{p.customer}</p>
              </div>
              <div className="min-w-0">
                <p className="text-sm text-gray-900">{p.provider}{p.method && ` · ${p.method}`}</p>
                <p className="break-all text-xs text-gray-500">{p.reference} · {when(p.date)}</p>
              </div>
              <div>
                <p className="text-base font-bold text-gray-900">{formatPrice(p.amount)}</p>
                <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${TONE[p.status] ?? 'bg-red-50 text-red-700'}`}>{p.status_label}</span>
              </div>
              <button className={btnSecondary} disabled={!order} onClick={() => order && open(() => buildInvoice(order, new Set()))}>Ver comprobante</button>
            </article>
          );
        })}
      </div>

      {data && data.pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3 text-sm">
          <button className={btnSecondary} disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>Anterior</button>
          <span className="text-gray-500">{data.page} de {data.pages}</span>
          <button className={btnSecondary} disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)}>Siguiente</button>
        </div>
      )}
      {viewer}
    </div>
  );
}
