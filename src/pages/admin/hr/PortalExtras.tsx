import { btnPrimary, card, usePdfPreview } from '../../../components/admin';
import { formatPrice } from '../../../data/products';
import * as hr from '../../../services/hr.service';
import { buildPayroll } from '../../../utils/hrPdf';
import { localDate } from '../../../utils/date';
import { describe, hour } from './Attendance';
import { Alert, Empty, shortDate, useLoad } from './ui';

export function MyPayroll() {
  const { value, loading, error } = useLoad(() => hr.listPayrolls(undefined, true), [] as hr.Payroll[]);
  const { open, viewer } = usePdfPreview();
  return (
    <section className={card}>
      <Alert text={error} />
      {!loading && !value.length && <Empty>Aún no tienes comprobantes de nómina aprobados.</Empty>}
      <ul className="divide-y divide-line">
        {value.map(p => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div><p className="text-sm font-semibold text-ink">{p.period_label}</p><p className="text-xs text-stone">Neto {formatPrice(Number(p.net))}{p.paid_on && ` · pagado ${shortDate(p.paid_on)}`}</p></div>
            <button onClick={() => open(() => buildPayroll(p))} className={btnPrimary}>Ver comprobante</button>
          </li>
        ))}
      </ul>
      {viewer}
    </section>
  );
}

export function MyAttendance() {
  const { value: { assignments, rows }, loading, error } = useLoad(async () => {
    const [assignments, rows] = await Promise.all([hr.listAssignments(true), hr.listAttendance(localDate().slice(0, 4) + '-01-01', localDate(), true)]);
    return { assignments, rows };
  }, { assignments: [] as hr.Assignment[], rows: [] as hr.Attendance[] });
  const current = assignments.find(a => a.start_date <= localDate() && (!a.end_date || a.end_date >= localDate()));
  return (
    <section className={card}>
      <Alert text={error} />
      <p className="border-b border-line px-5 py-4 text-sm text-ink">{current ? `${current.schedule_name}: ${describe(current.days)}` : 'Aún no tienes un horario asignado.'}</p>
      {!loading && !rows.length && <Empty>Sin registros de asistencia.</Empty>}
      <ul className="divide-y divide-line">
        {rows.slice(0, 31).map(r => (
          <li key={r.id} className="flex justify-between gap-3 px-5 py-3 text-sm text-ink">
            <span>{shortDate(r.date)}</span><span>{hour(r.check_in)} a {hour(r.check_out)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
