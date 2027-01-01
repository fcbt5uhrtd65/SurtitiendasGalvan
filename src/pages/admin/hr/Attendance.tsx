import { useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { localDate } from '../../../utils/date';
import { Alert, Chip, Empty, Modal, errorText, input, label, shortDate, useLoad } from './ui';

export const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const hour = (value: string | null) => value?.slice(0, 5) ?? '—';
export const describe = (days: hr.ScheduleDay[]) => days.map(d => `${WEEKDAYS[d.weekday].slice(0, 3)} ${d.start}–${d.end}`).join(' · ');

/** Minutos de retraso frente al horario vigente ese día. */
export function lateMinutes(row: hr.Attendance, assignments: hr.Assignment[]) {
  const current = assignments.find(a => a.employee === row.employee && a.start_date <= row.date && (!a.end_date || a.end_date >= row.date));
  const expected = current?.days.find(d => d.weekday === (new Date(`${row.date}T00:00:00`).getDay() + 6) % 7);
  if (!expected || !row.check_in) return 0;
  const minutes = (text: string) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5));
  return Math.max(0, minutes(row.check_in) - minutes(expected.start));
}

const SOURCE = { MANUAL: 'Manual', BIOMETRICO: 'Huellero', CORRECCION: 'Corregida' };
const blankMark = { id: '', employee: '', date: localDate(), check_in: '', break_start: '', break_end: '', check_out: '', notes: '', correction_reason: '' };

export default function AttendancePage() {
  const [range, setRange] = useState({ from: localDate().slice(0, 8) + '01', to: localDate() });
  const [tab, setTab] = useState<'marcas' | 'horarios'>('marcas');
  const base = useLoad(async () => {
    const [employees, schedules, assignments] = await Promise.all([hr.listEmployees(), hr.listSchedules(), hr.listAssignments()]);
    return { employees: employees.filter(e => e.status !== 'RETIRADO'), schedules, assignments };
  }, { employees: [] as hr.Employee[], schedules: [] as hr.Schedule[], assignments: [] as hr.Assignment[] });
  const { employees, schedules, assignments } = base.value;
  const [rows, setRows] = useState<hr.Attendance[] | null>(null);
  const [mark, setMark] = useState<typeof blankMark | null>(null);
  const [upload, setUpload] = useState<{ file: File | null; device: string } | null>(null);
  const [result, setResult] = useState<hr.ImportResult | null>(null);
  const [schedule, setSchedule] = useState<{ id: string | null; name: string; days: (hr.ScheduleDay & { on: boolean })[] } | null>(null);
  const [assign, setAssign] = useState({ employee: '', schedule: '', start_date: localDate() });
  const [error, setError] = useState('');

  const search = async (next = range) => {
    setRange(next);
    try { setRows(await hr.listAttendance(next.from, next.to)); setError(''); } catch (e) { setError(errorText(e)); }
  };
  useLoad(() => search(), undefined);

  const run = async (action: () => Promise<unknown>) => {
    try { await action(); await Promise.all([base.reload(), search()]); setError(''); return true; }
    catch (e) { setError(errorText(e)); return false; }
  };
  const editSchedule = (source?: hr.Schedule) => setSchedule({
    id: source?.id ?? null, name: source?.name ?? '',
    days: WEEKDAYS.map((_, weekday) => {
      const day = source?.days.find(d => d.weekday === weekday);
      return { weekday, start: day?.start ?? '08:00', end: day?.end ?? '17:00', break_minutes: day?.break_minutes ?? 60, on: source ? Boolean(day) : weekday < 6 };
    }),
  });
  const person = (current: string, onChange: (v: string) => void) => (
    <select aria-label="Empleado" required value={current} onChange={e => onChange(e.target.value)} className={input}>
      <option value="">Selecciona empleado…</option>
      {employees.map(e => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}
    </select>
  );
  const modalOpen = mark || upload || schedule;

  return (
    <>
      <PageHeader title="Asistencia y horarios" subtitle="Marcaciones del huellero, correcciones y turnos">
        {tab === 'marcas' ? (
          <>
            <button onClick={() => { setUpload({ file: null, device: '' }); setResult(null); }} className={btnSecondary}>Importar huellero</button>
            <button onClick={() => setMark(blankMark)} className={btnPrimary}>+ Registro manual</button>
          </>
        ) : <button onClick={() => editSchedule()} className={btnPrimary}>+ Nuevo horario</button>}
      </PageHeader>
      {!modalOpen && <Alert text={error || base.error} onClose={() => { setError(''); base.setError(''); }} />}
      <div className="mb-4 flex gap-1">
        {([['marcas', 'Asistencia'], ['horarios', 'Horarios']] as const).map(([key, name]) => (
          <button key={key} onClick={() => setTab(key)} aria-pressed={tab === key} className={tab === key ? btnPrimary : btnSecondary}>{name}</button>
        ))}
      </div>

      {tab === 'marcas' && (
        <>
          <div className="mb-3 flex flex-wrap gap-3">
            {(['from', 'to'] as const).map(key => (
              <label key={key} className="block"><span className={label}>{key === 'from' ? 'Desde' : 'Hasta'}</span>
                <input type="date" value={range[key]} onChange={e => search({ ...range, [key]: e.target.value })} className={input} /></label>
            ))}
          </div>
          <div className={`${card} overflow-x-auto`}>
            {!rows ? <Empty>Cargando…</Empty> : !rows.length ? <Empty>Sin registros en estas fechas.</Empty> : (
              <table className="w-full min-w-[760px]">
                <thead><tr><th>Empleado</th><th>Fecha</th><th>Entrada</th><th>Descanso</th><th>Salida</th><th>Novedad</th><th /></tr></thead>
                <tbody>
                  {rows.map(r => {
                    const late = lateMinutes(r, assignments);
                    return (
                      <tr key={r.id}>
                        <td className="text-sm font-medium text-gray-900">{r.employee_name}</td>
                        <td className="text-sm">{shortDate(r.date)}</td>
                        <td className="text-sm">{hour(r.check_in)}</td>
                        <td className="text-sm">{r.break_start ? `${hour(r.break_start)}–${hour(r.break_end)}` : '—'}</td>
                        <td className="text-sm">{hour(r.check_out)}</td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            {late > 5 && <Chip tone="amber">Tarde {late} min</Chip>}
                            {(!r.check_in || !r.check_out) && <Chip tone="red">Incompleta</Chip>}
                            <Chip tone="gray">{SOURCE[r.source]}</Chip>
                          </div>
                          {r.correction_reason && <p className="text-xs text-gray-500">{r.correction_reason} ({r.corrected_by})</p>}
                        </td>
                        <td>
                          <div className="flex justify-end gap-2">
                            <button onClick={() => setMark({ ...blankMark, id: r.id, employee: r.employee, date: r.date, check_in: r.check_in?.slice(0, 5) ?? '', break_start: r.break_start?.slice(0, 5) ?? '', break_end: r.break_end?.slice(0, 5) ?? '', check_out: r.check_out?.slice(0, 5) ?? '', notes: r.notes })} className={btnSecondary}>Corregir</button>
                            <button aria-label="Eliminar registro" onClick={() => window.confirm('¿Eliminar este registro?') && run(() => hr.deleteAttendance(r.id))} className={`${btnSecondary} !text-red-600`}>×</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {tab === 'horarios' && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <section className={card}>
            <h2 className="border-b border-gray-100 px-4 py-3 text-sm font-semibold text-gray-900">Plantillas de horario</h2>
            {!schedules.length && <Empty>Crea el primer horario.</Empty>}
            <ul className="divide-y divide-gray-100">
              {schedules.map(s => (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium text-gray-900">{s.name}</p><p className="text-xs text-gray-500">{describe(s.days)}</p></div>
                  <button onClick={() => editSchedule(s)} className={btnSecondary}>Editar</button>
                  <button aria-label={`Eliminar ${s.name}`} onClick={() => window.confirm(`¿Eliminar "${s.name}"?`) && run(() => hr.deleteSchedule(s.id))} className={`${btnSecondary} !text-red-600`}>×</button>
                </li>
              ))}
            </ul>
          </section>
          <section className={card}>
            <h2 className="border-b border-gray-100 px-4 py-3 text-sm font-semibold text-gray-900">Quién tiene cada horario</h2>
            <form className="grid gap-2 border-b border-gray-100 p-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); run(() => hr.createAssignment(assign)); }}>
              {person(assign.employee, employee => setAssign({ ...assign, employee }))}
              <select aria-label="Horario" required value={assign.schedule} onChange={e => setAssign({ ...assign, schedule: e.target.value })} className={input}>
                <option value="">Selecciona horario…</option>
                {schedules.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input aria-label="Desde" type="date" required value={assign.start_date} onChange={e => setAssign({ ...assign, start_date: e.target.value })} className={input} />
              <button className={btnPrimary}>Asignar</button>
            </form>
            <ul className="divide-y divide-gray-100">
              {assignments.map(a => (
                <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900">{a.employee_name}</p>
                    <p className="text-xs text-gray-500">{a.schedule_name} · desde {shortDate(a.start_date)}{a.end_date && ` hasta ${shortDate(a.end_date)}`}</p>
                  </div>
                  <button aria-label={`Quitar horario de ${a.employee_name}`} onClick={() => window.confirm('¿Quitar esta asignación?') && run(() => hr.deleteAssignment(a.id))} className={`${btnSecondary} !text-red-600`}>×</button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {mark && (
        <Modal title={mark.id ? 'Corregir registro' : 'Registro manual'} onClose={() => setMark(null)}>
          <Alert text={error} />
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e => {
            e.preventDefault();
            const { id, ...values } = mark;
            const body = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === '' && /check|break/.test(k) ? null : v]));
            if (await run(() => hr.saveAttendance(id || null, body))) setMark(null);
          }}>
            <div className="sm:col-span-2">{person(mark.employee, employee => setMark({ ...mark, employee }))}</div>
            {([['date', 'Fecha', 'date'], ['check_in', 'Entrada', 'time'], ['break_start', 'Sale a descanso', 'time'], ['break_end', 'Vuelve', 'time'], ['check_out', 'Salida', 'time']] as const).map(([key, name, type]) => (
              <label key={key} className="block"><span className={label}>{name}</span>
                <input type={type} required={key === 'date'} value={mark[key]} onChange={e => setMark({ ...mark, [key]: e.target.value })} className={input} /></label>
            ))}
            <label className="block sm:col-span-2"><span className={label}>Notas</span>
              <input value={mark.notes} onChange={e => setMark({ ...mark, notes: e.target.value })} className={input} /></label>
            {mark.id && <label className="block sm:col-span-2"><span className={label}>Motivo de la corrección</span>
              <input required value={mark.correction_reason} onChange={e => setMark({ ...mark, correction_reason: e.target.value })} className={input} /></label>}
            <button className={`${btnPrimary} sm:col-span-2`}>Guardar</button>
          </form>
        </Modal>
      )}

      {upload && (
        <Modal title="Importar huellero" subtitle="Archivo TXT, DAT o CSV con código, fecha y hora" onClose={() => setUpload(null)}>
          <Alert text={error} />
          {result && (
            <Alert ok text={`${result.total} marcaciones leídas: ${result.matched} asignadas, ${result.duplicated} repetidas, ${result.unmatched} sin empleado, ${result.ignored} líneas ignoradas.${result.unknown_codes.length ? ` Códigos sin empleado: ${result.unknown_codes.join(', ')}.` : ''}`} />
          )}
          <p className="mb-3 text-xs text-gray-500">El código de cada persona se registra en su expediente, pestaña Laboral, "Código del huellero".</p>
          <form className="space-y-3" onSubmit={async e => {
            e.preventDefault();
            if (upload.file) await run(async () => setResult(await hr.importAttendance(upload.file!, upload.device)));
          }}>
            <input aria-label="Archivo del huellero" required type="file" accept=".txt,.dat,.csv" onChange={e => setUpload({ ...upload, file: e.target.files?.[0] ?? null })} className="block w-full text-sm" />
            <input aria-label="Nombre del equipo" placeholder="Nombre del equipo (opcional)" value={upload.device} onChange={e => setUpload({ ...upload, device: e.target.value })} className={input} />
            <button className={`${btnPrimary} w-full`}>Importar</button>
          </form>
        </Modal>
      )}

      {schedule && (
        <Modal title={schedule.id ? 'Editar horario' : 'Nuevo horario'} onClose={() => setSchedule(null)}>
          <Alert text={error} />
          <form className="space-y-2" onSubmit={async e => {
            e.preventDefault();
            const days = schedule.days.filter(d => d.on).map(({ on: _on, ...day }) => day);
            if (await run(() => hr.saveSchedule(schedule.id, { name: schedule.name, days }))) setSchedule(null);
          }}>
            <label className="block"><span className={label}>Nombre</span>
              <input required value={schedule.name} onChange={e => setSchedule({ ...schedule, name: e.target.value })} className={input} /></label>
            <p className="text-xs text-gray-500">Entrada, salida y minutos de descanso.</p>
            {schedule.days.map((day, i) => {
              const set = (change: Partial<typeof day>) => setSchedule({ ...schedule, days: schedule.days.map((d, x) => (x === i ? { ...d, ...change } : d)) });
              return (
                <div key={day.weekday} className="grid grid-cols-[92px_1fr_1fr_64px] items-center gap-2">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={day.on} onChange={e => set({ on: e.target.checked })} />{WEEKDAYS[i].slice(0, 3)}</label>
                  <input aria-label={`Entrada ${WEEKDAYS[i]}`} type="time" disabled={!day.on} value={day.start} onChange={e => set({ start: e.target.value })} className={input} />
                  <input aria-label={`Salida ${WEEKDAYS[i]}`} type="time" disabled={!day.on} value={day.end} onChange={e => set({ end: e.target.value })} className={input} />
                  <input aria-label={`Descanso ${WEEKDAYS[i]}`} type="number" min={0} max={240} disabled={!day.on} value={day.break_minutes} onChange={e => set({ break_minutes: Number(e.target.value) })} className={input} />
                </div>
              );
            })}
            <button className={`${btnPrimary} w-full`}>Guardar horario</button>
          </form>
        </Modal>
      )}
    </>
  );
}
