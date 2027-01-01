import { useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card, usePdfPreview } from '../../../components/admin';
import { formatPrice } from '../../../data/products';
import * as hr from '../../../services/hr.service';
import { buildRequest } from '../../../utils/hrPdf';
import { REQUEST_TYPES } from './fields';
import RequestForm from './RequestForm';
import { Alert, Chip, Empty, Modal, errorText, input, label, shortDate, useLoad } from './ui';

const STATUS = {
  PENDIENTE: ['Pendiente', 'amber'], EN_REVISION: ['En revisión', 'blue'], APROBADA: ['Aprobada', 'green'],
  RECHAZADA: ['Rechazada', 'red'], CANCELADA: ['Cancelada', 'gray'],
} as const;
export const statusChip = (status: hr.HrRequest['status']) => <Chip tone={STATUS[status][1]}>{STATUS[status][0]}</Chip>;
export const isOpen = (r: hr.HrRequest) => r.status === 'PENDIENTE' || r.status === 'EN_REVISION';
const EVENTS: Record<string, string> = {
  CREADA: 'Creada', EN_REVISION: 'En revisión', APROBADA: 'Aprobada', RECHAZADA: 'Rechazada', CANCELADA: 'Cancelada', ADJUNTO: 'Se adjuntó un archivo',
};

/** Seguimiento y soportes de una solicitud. */
export function Tracking({ request, onChange, onError }: { request: hr.HrRequest; onChange: () => Promise<unknown>; onError: (text: string) => void }) {
  const run = (action: () => Promise<unknown>) => action().catch(e => onError(errorText(e)));
  return (
    <details className="mt-1 w-full">
      <summary className="cursor-pointer text-xs font-semibold text-[#0F2A5F]">{request.number || 'Solicitud'} · seguimiento y soportes</summary>
      <ol className="mt-2 space-y-1 border-l border-gray-200 pl-3">
        {request.events.map((e, i) => (
          <li key={i} className="text-xs text-gray-600">{EVENTS[e.action] ?? e.action} · {e.by} · {new Date(e.date).toLocaleString('es-CO')}{e.comment && ` — ${e.comment}`}</li>
        ))}
      </ol>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {request.attachments.map(a => <button key={a.id} type="button" onClick={() => run(() => hr.openFile('attachment', a.id))} className="text-xs text-[#0F2A5F] underline">{a.name}</button>)}
        {isOpen(request) && (
          <label className="cursor-pointer text-xs font-semibold text-[#0F2A5F]">+ Agregar soporte
            <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) run(async () => { await hr.attachToRequest(request.id, file); await onChange(); });
            }} />
          </label>
        )}
      </div>
    </details>
  );
}

export const summary = (r: hr.HrRequest) => [
  r.details.subtype,
  r.date_from && (r.date_from === r.date_to ? shortDate(r.date_from) : `${shortDate(r.date_from)} – ${shortDate(r.date_to)}`),
  r.details.shifts && `${r.details.shifts.length} turnos`,
  r.details.amount && `${formatPrice(r.details.amount)} en ${r.details.installments} cuotas`,
].filter(Boolean).join(' · ');

const load = async () => {
  const [requests, employees] = await Promise.all([hr.listRequests(), hr.listEmployees()]);
  return { requests, employees };
};

export default function Requests() {
  const { value: { requests, employees }, loading, error, setError, reload } = useLoad(load, { requests: [] as hr.HrRequest[], employees: [] as hr.Employee[] });
  const [filter, setFilter] = useState<'' | hr.HrRequest['status']>('PENDIENTE');
  const [creating, setCreating] = useState(false);
  const { open, viewer } = usePdfPreview();
  const rows = requests.filter(r => !filter || r.status === filter);

  const run = async (action: () => Promise<unknown>) => {
    try { await action(); await reload(); } catch (e) { setError(errorText(e)); }
  };
  const [review, setReview] = useState<{ request: hr.HrRequest; status: 'APROBADA' | 'RECHAZADA'; note: string; amount: string; remunerated: boolean } | null>(null);
  const start = (request: hr.HrRequest, status: 'APROBADA' | 'RECHAZADA') =>
    setReview({ request, status, note: '', amount: String(request.details.amount ?? ''), remunerated: true });

  return (
    <>
      <PageHeader title="Solicitudes" subtitle="Vacaciones, permisos, préstamos y novedades">
        <button onClick={() => setCreating(true)} className={btnPrimary}>+ Nueva solicitud</button>
      </PageHeader>
      <Alert text={error} onClose={() => setError('')} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {([['PENDIENTE', 'Pendientes'], ['APROBADA', 'Aprobadas'], ['RECHAZADA', 'Rechazadas'], ['', 'Todas']] as const).map(([key, name]) => (
          <button key={name} onClick={() => setFilter(key)} className={`${card} p-4 text-left ${filter === key ? 'outline outline-2 outline-[#0F2A5F]' : ''}`}>
            <p className="text-xs text-gray-500">{name}</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">{requests.filter(r => !key || r.status === key).length}</p>
          </button>
        ))}
      </div>

      <div className={card}>
        {loading ? <Empty>Cargando…</Empty> : !rows.length && <Empty>No hay solicitudes en esta vista.</Empty>}
        <ul className="divide-y divide-gray-100">
          {rows.map(r => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-[220px] flex-1">
                <p className="text-sm font-semibold text-gray-900">{r.employee_name} <span className="font-normal text-gray-500">· {REQUEST_TYPES[r.type]}</span></p>
                <p className="text-xs text-gray-500">{summary(r) || 'Sin detalles'}</p>
                {r.reason && <p className="mt-0.5 text-xs text-gray-700">{r.reason}</p>}
                {r.review_note && <p className="mt-0.5 text-xs text-gray-500">Nota: {r.review_note}</p>}
              </div>
              {statusChip(r.status)}
              <div className="flex flex-wrap gap-2">
                {r.has_attachment && <button onClick={() => hr.openFile('request', r.id).catch(e => setError(errorText(e)))} className={btnSecondary}>Soporte</button>}
                <button onClick={() => open(() => buildRequest(r, employees.find(e => e.id === r.employee)))} className={btnSecondary}>PDF</button>
                {isOpen(r) && (
                  <>
                    <button onClick={() => start(r, 'APROBADA')} className={btnPrimary}>Aprobar</button>
                    {r.status === 'PENDIENTE' && <button onClick={() => run(() => hr.reviewRequest(r.id, 'EN_REVISION', ''))} className={btnSecondary}>En revisión</button>}
                    <button onClick={() => start(r, 'RECHAZADA')} className={`${btnSecondary} !text-red-600`}>Rechazar</button>
                  </>
                )}
              </div>
              <Tracking request={r} onChange={reload} onError={setError} />
            </li>
          ))}
        </ul>
      </div>

      {review && (
        <Modal title={`${review.status === 'APROBADA' ? 'Aprobar' : 'Rechazar'} solicitud`} subtitle={`${review.request.employee_name} · ${REQUEST_TYPES[review.request.type]}`} onClose={() => setReview(null)}>
          <Alert text={error} />
          <form className="space-y-3" onSubmit={async e => {
            e.preventDefault();
            const { request, status, note, amount, remunerated } = review;
            const extra = status !== 'APROBADA' ? {} : request.type === 'PRESTAMO' ? { approved_amount: Number(amount) } : request.type === 'PERMISO' ? { remunerated } : {};
            try { await hr.reviewRequest(request.id, status, note, extra); setReview(null); await reload(); } catch (x) { setError(errorText(x)); }
          }}>
            {review.status === 'APROBADA' && review.request.type === 'PRESTAMO' && (
              <label className="block"><span className={label}>Monto aprobado (pidió {formatPrice(review.request.details.amount ?? 0)})</span>
                <input required type="number" min={1} max={review.request.details.amount} value={review.amount} onChange={e => setReview({ ...review, amount: e.target.value })} className={input} /></label>
            )}
            {review.status === 'APROBADA' && review.request.type === 'PERMISO' && (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={review.remunerated} onChange={e => setReview({ ...review, remunerated: e.target.checked })} />Permiso remunerado</label>
            )}
            <label className="block"><span className={label}>Nota para el empleado (opcional)</span>
              <textarea rows={2} value={review.note} onChange={e => setReview({ ...review, note: e.target.value })} className={input} /></label>
            <button className={`${btnPrimary} w-full`}>{review.status === 'APROBADA' ? 'Confirmar aprobación' : 'Confirmar rechazo'}</button>
          </form>
        </Modal>
      )}

      {creating && (
        <Modal wide title="Nueva solicitud" subtitle="Se registra a nombre del empleado" onClose={() => setCreating(false)}>
          <RequestForm employees={employees.filter(e => e.status !== 'RETIRADO')} onSent={async () => { setCreating(false); setFilter('PENDIENTE'); await reload(); }} />
        </Modal>
      )}
      {viewer}
    </>
  );
}
