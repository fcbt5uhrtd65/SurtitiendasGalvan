import { useState } from 'react';
import { btnPrimary, btnSecondary } from '../../../components/admin';
import { formatPrice } from '../../../data/products';
import * as hr from '../../../services/hr.service';
import { loanSchedule } from '../../../utils/hrPdf';
import { REQUEST_TYPES } from './fields';
import SignaturePad from './SignaturePad';
import { Alert, errorText, input, label } from './ui';

const SUBTYPES: Partial<Record<hr.RequestType, string[]>> = {
  PERMISO: ['Personal', 'Cita médica', 'Diligencia legal', 'Estudio'],
  LICENCIA: ['Maternidad', 'Paternidad', 'Luto', 'Calamidad doméstica', 'No remunerada'],
  INCAPACIDAD: ['Enfermedad general', 'Accidente laboral', 'Enfermedad laboral'],
};
const RANGE: hr.RequestType[] = ['PERMISO', 'VACACIONES', 'INCAPACIDAD', 'LICENCIA'];
const blank = { date_from: '', date_to: '', reason: '', subtype: '', coverage: 'Jornada completa', time_from: '', time_to: '', amount: '', installments: '', payment: 'Descuento por nómina', first_cut: '' };

/** `employees` solo lo recibe el administrador; el empleado pide a nombre propio. */
export default function RequestForm({ employees, onSent }: { employees?: hr.Employee[]; onSent: () => Promise<unknown> }) {
  const [type, setType] = useState<hr.RequestType>('PERMISO');
  const [employee, setEmployee] = useState('');
  const [values, setValues] = useState(blank);
  const [shifts, setShifts] = useState<hr.Shift[]>([]);
  const [shift, setShift] = useState<hr.Shift>({ date: '', from: '', to: '' });
  const [signature, setSignature] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  const set = (key: keyof typeof blank, value: string) => setValues(v => ({ ...v, [key]: value }));
  const field = (key: keyof typeof blank, name: string, kind = 'text') => (
    <label className="block">
      <span className={label}>{name}</span>
      <input type={kind} min={kind === 'number' ? 1 : undefined} value={values[key]} onChange={e => set(key, e.target.value)} className={input} />
    </label>
  );
  const choice = (key: keyof typeof blank, name: string, options: string[]) => (
    <label className="block">
      <span className={label}>{name}</span>
      <select value={values[key]} onChange={e => set(key, e.target.value)} className={input}>
        {!options.includes(values[key]) && <option value="">Selecciona…</option>}
        {options.map(o => <option key={o}>{o}</option>)}
      </select>
    </label>
  );

  const amount = Number(values.amount), installments = Math.min(Number(values.installments) || 0, 60);
  const schedule = type === 'PRESTAMO' && amount > 0 && installments > 0 && values.first_cut ? loanSchedule(amount, installments, values.first_cut) : [];
  const days = values.date_from ? Math.round((new Date(values.date_to || values.date_from).getTime() - new Date(values.date_from).getTime()) / 86_400_000) + 1 : 0;

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (employees && !employee) return setError('Selecciona el empleado.');
    const details: Record<string, unknown> = {};
    if (SUBTYPES[type]) details.subtype = values.subtype || SUBTYPES[type]![0];
    if (type === 'PERMISO') Object.assign(details, { coverage: values.coverage, time_from: values.time_from, time_to: values.time_to });
    if (type === 'HORAS_EXTRAS') details.shifts = shifts;
    if (type === 'PRESTAMO') Object.assign(details, { amount, installments, payment: values.payment, first_cut: values.first_cut, signature });
    const dated = RANGE.includes(type) || type === 'CAMBIO_HORARIO';
    setBusy(true); setError('');
    try {
      await hr.createRequest({
        type, employee, reason: values.reason, details: JSON.stringify(details), file,
        date_from: dated ? values.date_from : '', date_to: dated ? values.date_to || values.date_from : '',
      });
      setValues(blank); setShifts([]); setSignature(''); setFile(null); setVersion(v => v + 1);
      await onSent();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className="space-y-4">
      <Alert text={error} onClose={() => setError('')} />
      {employees && (
        <label className="block">
          <span className={label}>Empleado</span>
          <select value={employee} onChange={e => setEmployee(e.target.value)} className={input}>
            <option value="">Selecciona…</option>
            {employees.map(e => <option key={e.id} value={e.id}>{e.first_name} {e.last_name} · {e.code}</option>)}
          </select>
        </label>
      )}
      <div>
        <p className={label}>Tipo de solicitud</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(Object.entries(REQUEST_TYPES) as [hr.RequestType, string][]).map(([key, name]) => (
            <button type="button" key={key} aria-pressed={type === key} onClick={() => { setType(key); set('subtype', ''); setError(''); }}
              className={`rounded-lg border px-3 py-2 text-left text-sm ${type === key ? 'border-[#0F2A5F] bg-[#EEF1F8] font-semibold text-[#0F2A5F]' : 'border-gray-200 text-gray-700'}`}>
              {name}
            </button>
          ))}
        </div>
      </div>

      {SUBTYPES[type] && choice('subtype', 'Clase', SUBTYPES[type]!)}
      {type === 'PERMISO' && values.subtype !== 'Cita médica' && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Revisa el historial antes de enviar: la empresa define cuántos permisos personales concede.</p>
      )}

      {(RANGE.includes(type) || type === 'CAMBIO_HORARIO') && (
        <div className="grid gap-3 sm:grid-cols-2">
          {field('date_from', 'Desde', 'date')}
          {field('date_to', 'Hasta (vacío = un solo día)', 'date')}
          {days > 0 && <p className="text-xs text-gray-500 sm:col-span-2">Duración: {days} {days === 1 ? 'día' : 'días'} calendario</p>}
        </div>
      )}

      {type === 'PERMISO' && (
        <div className="grid gap-3 sm:grid-cols-3">
          {choice('coverage', 'Cobertura', ['Jornada completa', 'Desde una hora', 'Rango de horas'])}
          {values.coverage !== 'Jornada completa' && field('time_from', 'Desde las', 'time')}
          {values.coverage === 'Rango de horas' && field('time_to', 'Hasta las', 'time')}
        </div>
      )}

      {type === 'HORAS_EXTRAS' && (
        <div>
          <p className={label}>Turnos (se envían todos juntos)</p>
          <div className="flex flex-wrap gap-2">
            <input aria-label="Fecha" type="date" value={shift.date} onChange={e => setShift({ ...shift, date: e.target.value })} className={`${input} !w-auto flex-1`} />
            <input aria-label="Desde" type="time" value={shift.from} onChange={e => setShift({ ...shift, from: e.target.value })} className={`${input} !w-auto`} />
            <input aria-label="Hasta" type="time" value={shift.to} onChange={e => setShift({ ...shift, to: e.target.value })} className={`${input} !w-auto`} />
            <button type="button" disabled={!shift.date || !shift.from || !shift.to} className={btnSecondary}
              onClick={() => { setShifts([...shifts, shift]); setShift({ date: '', from: '', to: '' }); }}>+ Agregar</button>
          </div>
          <ul className="mt-2 space-y-1">
            {shifts.map((s, i) => (
              <li key={i} className="flex justify-between rounded-lg bg-gray-50 px-3 py-1.5 text-sm">
                {s.date} · {s.from} a {s.to}
                <button type="button" aria-label="Quitar turno" onClick={() => setShifts(shifts.filter((_, x) => x !== i))} className="text-red-600">×</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {type === 'PRESTAMO' && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {field('amount', 'Monto solicitado', 'number')}
            {field('installments', 'Número de cuotas quincenales', 'number')}
            {choice('payment', 'Forma de pago', ['Descuento por nómina', 'Efectivo', 'Transferencia'])}
            {field('first_cut', 'Primer corte de descuento', 'date')}
          </div>
          {schedule.length > 0 && (
            <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-700">
              <p className="mb-1 font-semibold">Plan de cuotas</p>
              <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
                {schedule.map(([date, value], i) => <span key={i}>{i + 1}. {date}: {formatPrice(value)}</span>)}
              </div>
            </div>
          )}
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Al firmar autorizas que las cuotas se descuenten de tu salario y que el saldo pendiente se descuente de tu liquidación en los términos que permita la ley.
          </p>
          <SignaturePad key={version} onChange={setSignature} />
        </>
      )}

      <label className="block">
        <span className={label}>Motivo</span>
        <textarea rows={3} value={values.reason} onChange={e => set('reason', e.target.value)} className={input} placeholder="Describe brevemente tu solicitud" />
      </label>
      <label className="block">
        <span className={label}>Documento de soporte (PDF, PNG o JPG, opcional)</span>
        <input key={version} type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm text-gray-600" />
      </label>
      <button disabled={busy} className={`${btnPrimary} w-full`}>{busy ? 'Enviando…' : 'Enviar solicitud'}</button>
    </form>
  );
}
