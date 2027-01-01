import { useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card, usePdfPreview } from '../../../components/admin';
import { formatPrice } from '../../../data/products';
import * as hr from '../../../services/hr.service';
import { buildPayroll } from '../../../utils/hrPdf';
import { localDate } from '../../../utils/date';
import { Alert, Chip, Empty, Modal, errorText, input, label, shortDate, useLoad } from './ui';

export const PERIOD_STATUS: Record<hr.PeriodStatus, [string, 'gray' | 'amber' | 'blue' | 'green']> = {
  ABIERTO: ['Abierto', 'gray'], CALCULADO: ['Calculado', 'amber'], APROBADO: ['Aprobado', 'blue'], PAGADO: ['Pagado', 'green'], CERRADO: ['Cerrado', 'gray'],
};
const NEXT: Partial<Record<hr.PeriodStatus, string>> = { CALCULADO: 'Aprobar nómina', APROBADO: 'Marcar como pagada', PAGADO: 'Cerrar periodo' };
const LEGAL: [keyof hr.LegalParameter, string][] = [
  ['year', 'Año'], ['minimum_wage', 'Salario mínimo'], ['transport_allowance', 'Auxilio de transporte'],
  ['transport_cap_factor', 'Tope del auxilio (salarios mínimos)'], ['monthly_hours', 'Horas al mes'], ['health_pct', 'Salud empleado %'],
  ['pension_pct', 'Pensión empleado %'], ['night_pct', 'Recargo nocturno %'], ['day_extra_pct', 'Extra diurna %'],
  ['night_extra_pct', 'Extra nocturna %'], ['sunday_pct', 'Domingo y festivo %'],
];

/** Propone la quincena actual. */
function currentHalf() {
  const [y, m, d] = localDate().split('-').map(Number);
  const month = new Date(y, m - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  const pad = (n: number) => String(n).padStart(2, '0');
  const first = d <= 15;
  return {
    label: `${first ? 'Primera' : 'Segunda'} quincena de ${month}`,
    period_from: `${y}-${pad(m)}-${first ? '01' : '16'}`,
    period_to: `${y}-${pad(m)}-${first ? 15 : new Date(y, m, 0).getDate()}`,
  };
}

const load = async () => {
  const [periods, payrolls, legal] = await Promise.all([hr.listPeriods(), hr.listPayrolls(), hr.listLegal()]);
  return { periods, payrolls, legal };
};

export default function PayrollPage() {
  const { value: { periods, payrolls, legal }, loading, error, setError, reload } =
    useLoad(load, { periods: [] as hr.Period[], payrolls: [] as hr.Payroll[], legal: [] as hr.LegalParameter[] });
  const [selected, setSelected] = useState('');
  const [creating, setCreating] = useState<ReturnType<typeof currentHalf> | null>(null);
  const [detail, setDetail] = useState('');
  const [item, setItem] = useState({ type: 'DEVENGO', concept: '', amount: '' });
  const [law, setLaw] = useState<{ id: string | null; values: Record<string, string> } | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const { open, viewer } = usePdfPreview();

  const period = periods.find(p => p.id === selected) ?? periods[0];
  const rows = payrolls.filter(p => p.period === period?.id);
  const row = payrolls.find(p => p.id === detail);
  const editable = period?.status === 'CALCULADO';

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try { await action(); await reload(); setError(''); return true; }
    catch (e) { setError(errorText(e)); return false; }
    finally { setBusy(false); }
  };
  const editLaw = (source?: hr.LegalParameter) => setLaw({
    id: source?.id ?? null,
    values: Object.fromEntries(LEGAL.map(([key]) => [key, String(source?.[key] ?? '').replace(/\.00$/, '')])),
  });

  return (
    <>
      <PageHeader title="Nómina" subtitle="Calcula, revisa, aprueba y entrega los comprobantes">
        <button onClick={() => editLaw(legal.find(l => l.year === Number(localDate().slice(0, 4))) ?? legal[0])} className={btnSecondary}>Valores de ley</button>
        <button onClick={() => setCreating(currentHalf())} className={btnPrimary}>+ Nuevo periodo</button>
      </PageHeader>
      {!creating && !law && !row && <Alert text={error} onClose={() => setError('')} />}
      <p className="mb-4 border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        Revisa los valores de ley y el primer cálculo con tu contador antes de pagar. Esta nómina no reemplaza la nómina electrónica ante la DIAN.
      </p>

      {loading ? <Empty>Cargando…</Empty> : !period ? <div className={card}><Empty>Crea el primer periodo para calcular la nómina.</Empty></div> : (
        <>
          <select aria-label="Periodo" value={period.id} onChange={e => { setSelected(e.target.value); setSkipped([]); }} className={`${input} mb-3 max-w-md`}>
            {periods.map(p => <option key={p.id} value={p.id}>{p.label} · {PERIOD_STATUS[p.status][0]}</option>)}
          </select>
          <div className={`${card} mb-4 p-4`}>
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[200px] flex-1">
                <p className="text-sm font-semibold text-gray-900">{period.label} <Chip tone={PERIOD_STATUS[period.status][1]}>{PERIOD_STATUS[period.status][0]}</Chip></p>
                <p className="text-xs text-gray-500">{shortDate(period.period_from)} – {shortDate(period.period_to)}{period.approved_by && ` · aprobó ${period.approved_by}`}</p>
              </div>
              {(period.status === 'ABIERTO' || editable) && (
                <>
                  <button disabled={busy} onClick={() => run(async () => setSkipped((await hr.calculatePeriod(period.id)).skipped ?? []))} className={editable ? btnSecondary : btnPrimary}>{editable ? 'Recalcular' : 'Calcular nómina'}</button>
                  <button disabled={busy} onClick={() => window.confirm(`¿Eliminar "${period.label}"?`) && run(() => hr.deletePeriod(period.id))} className={`${btnSecondary} !text-red-600`}>Eliminar</button>
                </>
              )}
              {period.status === 'APROBADO' && <button disabled={busy} onClick={() => run(() => hr.advancePeriod(period.id, true))} className={btnSecondary}>Reabrir</button>}
              {NEXT[period.status] && <button disabled={busy} onClick={() => window.confirm(`¿${NEXT[period.status]}?`) && run(() => hr.advancePeriod(period.id))} className={btnPrimary}>{NEXT[period.status]}</button>}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {[['Personas', period.employees], ['Devengado', formatPrice(period.gross)], ['Deducciones', formatPrice(period.deductions)], ['Neto a pagar', formatPrice(period.net)]].map(([name, value]) => (
                <div key={name}><p className="text-xs text-gray-500">{name}</p><p className="text-lg font-semibold text-gray-900">{value}</p></div>
              ))}
            </div>
          </div>
          {skipped.length > 0 && <Alert text={`Sin calcular por no tener salario o no ser de nómina: ${skipped.join(', ')}.`} onClose={() => setSkipped([])} />}
          <div className={`${card} overflow-x-auto`}>
            {!rows.length ? <Empty>Sin comprobantes todavía.</Empty> : (
              <table className="w-full min-w-[640px]">
                <thead><tr><th>Empleado</th><th>Días</th><th>Devengado</th><th>Deducciones</th><th>Neto</th><th /></tr></thead>
                <tbody>
                  {rows.map(p => (
                    <tr key={p.id}>
                      <td><p className="text-sm font-medium text-gray-900">{p.employee_name}</p><p className="text-xs text-gray-500">{p.number}{p.bank && ` · ${p.bank}`}</p></td>
                      <td className="text-sm">{p.worked_days}</td>
                      <td className="text-sm">{formatPrice(Number(p.gross))}</td>
                      <td className="text-sm">{formatPrice(Number(p.deductions))}</td>
                      <td className="text-sm font-semibold">{formatPrice(Number(p.net))}</td>
                      <td>
                        <div className="flex justify-end gap-2">
                          <button onClick={() => setDetail(p.id)} className={btnSecondary}>Detalle</button>
                          <button onClick={() => open(() => buildPayroll(p))} className={btnSecondary}>PDF</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {row && (
        <Modal title={row.employee_name} subtitle={`${row.number} · ${row.worked_days} días`} onClose={() => setDetail('')}>
          <Alert text={error} onClose={() => setError('')} />
          <ul className="divide-y divide-gray-100">
            {row.items.map((line, index) => (
              <li key={index} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="text-gray-700">{line.concept}</span>
                <span className={`ml-auto whitespace-nowrap ${line.type === 'DEDUCCION' ? 'text-red-600' : 'text-gray-900'}`}>{line.type === 'DEDUCCION' ? '−' : ''}{formatPrice(line.amount)}</span>
                {editable && line.source === 'MANUAL' && <button aria-label={`Quitar ${line.concept}`} onClick={() => run(() => hr.addPayrollItem(row.id, { remove: index }))} className="text-red-600">×</button>}
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between border-t border-gray-200 pt-3 text-base font-semibold text-gray-900"><span>Neto</span><span>{formatPrice(Number(row.net))}</span></p>
          {editable && (
            <form className="mt-4 grid gap-2 sm:grid-cols-[120px_1fr_120px_auto]" onSubmit={async e => {
              e.preventDefault();
              if (await run(() => hr.addPayrollItem(row.id, item))) setItem({ ...item, concept: '', amount: '' });
            }}>
              <select aria-label="Tipo de novedad" value={item.type} onChange={e => setItem({ ...item, type: e.target.value })} className={input}>
                <option value="DEVENGO">Pago</option><option value="DEDUCCION">Descuento</option>
              </select>
              <input aria-label="Concepto" required placeholder="Bono, comisión…" value={item.concept} onChange={e => setItem({ ...item, concept: e.target.value })} className={input} />
              <input aria-label="Valor" required type="number" min={1} placeholder="Valor" value={item.amount} onChange={e => setItem({ ...item, amount: e.target.value })} className={input} />
              <button disabled={busy} className={btnPrimary}>Agregar</button>
            </form>
          )}
        </Modal>
      )}

      {creating && (
        <Modal title="Nuevo periodo" onClose={() => setCreating(null)}>
          <Alert text={error} />
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e => {
            e.preventDefault();
            if (await run(async () => setSelected((await hr.createPeriod(creating)).id))) setCreating(null);
          }}>
            {([['label', 'Nombre', 'text'], ['period_from', 'Desde', 'date'], ['period_to', 'Hasta', 'date']] as const).map(([key, name, type]) => (
              <label key={key} className={`block ${key === 'label' ? 'sm:col-span-2' : ''}`}><span className={label}>{name}</span>
                <input required type={type} value={creating[key]} onChange={e => setCreating({ ...creating, [key]: e.target.value })} className={input} /></label>
            ))}
            <button disabled={busy} className={`${btnPrimary} sm:col-span-2`}>Crear periodo</button>
          </form>
        </Modal>
      )}

      {law && (
        <Modal title="Valores de ley" subtitle="Confírmalos con tu contador" onClose={() => setLaw(null)}>
          <Alert text={error} />
          <div className="mb-3 flex flex-wrap gap-2">
            {legal.map(l => <button key={l.id} type="button" onClick={() => editLaw(l)} className={law.id === l.id ? btnPrimary : btnSecondary}>{l.year}</button>)}
            <button type="button" onClick={() => setLaw({ id: null, values: { ...law.values, year: String(Number(legal[0]?.year ?? 2026) + 1) } })} className={btnSecondary}>+ Año</button>
          </div>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e => {
            e.preventDefault();
            if (await run(() => hr.saveLegal(law.id, law.values))) setLaw(null);
          }}>
            {LEGAL.map(([key, name]) => (
              <label key={key} className="block"><span className={label}>{name}</span>
                <input required type="number" step="any" min={0} value={law.values[key]} onChange={e => setLaw({ ...law, values: { ...law.values, [key]: e.target.value } })} className={input} /></label>
            ))}
            <button disabled={busy} className={`${btnPrimary} sm:col-span-2`}>Guardar</button>
          </form>
        </Modal>
      )}
      {viewer}
    </>
  );
}
