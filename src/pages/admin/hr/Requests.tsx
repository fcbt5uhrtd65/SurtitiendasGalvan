import { useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card, usePdfPreview } from '../../../components/admin';
import { formatPrice } from '../../../data/products';
import * as hr from '../../../services/hr.service';
import { buildRequest } from '../../../utils/hrPdf';
import { REQUEST_TYPES } from './fields';
import RequestForm from './RequestForm';
import { Alert, Chip, Empty, Modal, errorText, shortDate, useLoad } from './ui';

export const statusChip = (status: hr.HrRequest['status']) => (
  <Chip tone={status === 'APROBADA' ? 'green' : status === 'RECHAZADA' ? 'red' : 'amber'}>
    {status === 'APROBADA' ? 'Aprobada' : status === 'RECHAZADA' ? 'Rechazada' : 'Pendiente'}
  </Chip>
);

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
  const review = (r: hr.HrRequest, status: 'APROBADA' | 'RECHAZADA') => {
    const note = window.prompt(`${status === 'APROBADA' ? 'Aprobar' : 'Rechazar'} la solicitud de ${r.employee_name}.\nNota para el expediente (opcional):`, '');
    if (note !== null) run(() => hr.reviewRequest(r.id, status, note));
  };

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
                {r.status === 'PENDIENTE' && (
                  <>
                    <button onClick={() => review(r, 'APROBADA')} className={btnPrimary}>Aprobar</button>
                    <button onClick={() => review(r, 'RECHAZADA')} className={`${btnSecondary} !text-red-600`}>Rechazar</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      {creating && (
        <Modal wide title="Nueva solicitud" subtitle="Se registra a nombre del empleado" onClose={() => setCreating(false)}>
          <RequestForm employees={employees.filter(e => e.status !== 'RETIRADO')} onSent={async () => { setCreating(false); setFilter('PENDIENTE'); await reload(); }} />
        </Modal>
      )}
      {viewer}
    </>
  );
}
