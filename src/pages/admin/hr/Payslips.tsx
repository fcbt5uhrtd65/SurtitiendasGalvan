import { useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { Alert, Chip, Empty, Modal, errorText, input, label, shortDate, useLoad } from './ui';

const load = async () => {
  const [slips, employees] = await Promise.all([hr.listPayslips(), hr.listEmployees()]);
  return { slips, employees };
};
const blank = { employee: '', title: '', period_from: '', period_to: '', paid_on: '', status: 'PUBLICADO', notes: '' };

export default function Payslips() {
  const { value: { slips, employees }, loading, error, setError, reload } = useLoad(load, { slips: [] as hr.Payslip[], employees: [] as hr.Employee[] });
  const [creating, setCreating] = useState(false);
  const [values, setValues] = useState(blank);
  const [file, setFile] = useState<File | null>(null);
  const [filter, setFilter] = useState({ query: '', employee: '', status: '' });
  const [busy, setBusy] = useState(false);

  const rows = slips.filter(s =>
    (!filter.employee || s.employee === filter.employee) && (!filter.status || s.status === filter.status)
    && `${s.employee_name} ${s.employee_code} ${s.title} ${s.notes}`.toLowerCase().includes(filter.query.toLowerCase()));

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try { await action(); await reload(); setError(''); return true; }
    catch (e) { setError(errorText(e)); return false; }
    finally { setBusy(false); }
  };
  const set = (key: keyof typeof blank, value: string) => setValues(v => ({ ...v, [key]: value }));
  const field = (key: keyof typeof blank, name: string, type = 'text', required = true) => (
    <label className="block"><span className={label}>{name}</span>
      <input type={type} required={required} value={values[key]} onChange={e => set(key, e.target.value)} className={input} /></label>
  );
  const people = (current: string, onChange: (v: string) => void, first: string, required = false) => (
    <select aria-label="Empleado" required={required} value={current} onChange={e => onChange(e.target.value)} className={input}>
      <option value="">{first}</option>
      {employees.map(e => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}
    </select>
  );

  return (
    <>
      <PageHeader title="Volantes de pago" subtitle="Un PDF por empleado y periodo">
        <button onClick={() => { setValues(blank); setFile(null); setCreating(true); }} className={btnPrimary}>+ Cargar volante</button>
      </PageHeader>
      {!creating && <Alert text={error} onClose={() => setError('')} />}
      <div className="mb-4 grid grid-cols-3 gap-3">
        {[['Volantes', slips.length], ['Publicados', slips.filter(s => s.status === 'PUBLICADO').length], ['Sin ver', slips.filter(s => s.status === 'PUBLICADO' && !s.seen_at).length]].map(([name, value]) => (
          <div key={name} className={`${card} p-4`}><p className="text-xs text-gray-500">{name}</p><p className="mt-1 text-2xl font-semibold text-gray-900">{value}</p></div>
        ))}
      </div>
      <div className={`${card} mb-4 grid gap-2 p-4 md:grid-cols-[1fr_220px_180px]`}>
        <input value={filter.query} onChange={e => setFilter({ ...filter, query: e.target.value })} placeholder="Buscar por empleado, código, título o nota…" className={input} />
        {people(filter.employee, v => setFilter({ ...filter, employee: v }), 'Todos los empleados')}
        <select aria-label="Estado" value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value })} className={input}>
          <option value="">Todos los estados</option><option value="PUBLICADO">Publicado</option><option value="BORRADOR">Borrador</option>
        </select>
      </div>
      <div className={`${card} overflow-x-auto`}>
        {loading ? <Empty>Cargando…</Empty> : !rows.length ? <Empty>No hay volantes en esta vista.</Empty> : (
          <table className="w-full min-w-[760px]">
            <thead><tr><th>Empleado</th><th>Volante</th><th>Periodo</th><th>Pago</th><th>Estado</th><th>Visto</th><th /></tr></thead>
            <tbody>
              {rows.map(s => (
                <tr key={s.id}>
                  <td><p className="text-sm font-medium text-gray-900">{s.employee_name}</p><p className="text-xs text-gray-500">{s.employee_code}</p></td>
                  <td><p className="text-sm text-gray-900">{s.title}</p><p className="text-xs text-gray-500">Cargado por {s.uploaded_by}</p></td>
                  <td className="text-sm">{shortDate(s.period_from)} – {shortDate(s.period_to)}</td>
                  <td className="text-sm">{shortDate(s.paid_on)}</td>
                  <td><Chip tone={s.status === 'PUBLICADO' ? 'green' : 'gray'}>{s.status === 'PUBLICADO' ? 'Publicado' : 'Borrador'}</Chip></td>
                  <td className="text-xs text-gray-500">{s.seen_at ? shortDate(s.seen_at) : 'No visto'}</td>
                  <td>
                    <div className="flex gap-2">
                      <button onClick={() => hr.openFile('payslip', s.id).catch(e => setError(errorText(e)))} className={btnSecondary}>Ver</button>
                      <button disabled={busy} onClick={() => run(() => hr.setPayslipStatus(s.id, s.status === 'PUBLICADO' ? 'BORRADOR' : 'PUBLICADO'))} className={btnSecondary}>{s.status === 'PUBLICADO' ? 'Ocultar' : 'Publicar'}</button>
                      <button disabled={busy} aria-label="Eliminar volante" onClick={() => window.confirm(`¿Eliminar "${s.title}" de ${s.employee_name}?`) && run(() => hr.deletePayslip(s.id))} className={`${btnSecondary} !text-red-600`}>×</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {creating && (
        <Modal title="Cargar volante de pago" onClose={() => setCreating(false)}>
          <Alert text={error} />
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e => {
            e.preventDefault();
            if (await run(() => hr.createPayslip({ ...values, file }))) setCreating(false);
          }}>
            <div className="sm:col-span-2"><span className={label}>Empleado</span>{people(values.employee, v => set('employee', v), 'Selecciona…', true)}</div>
            <div className="sm:col-span-2">{field('title', 'Nombre del volante')}</div>
            {field('period_from', 'Periodo desde', 'date')}
            {field('period_to', 'Periodo hasta', 'date')}
            {field('paid_on', 'Fecha de pago', 'date', false)}
            <label className="block"><span className={label}>Estado</span>
              <select value={values.status} onChange={e => set('status', e.target.value)} className={input}><option value="PUBLICADO">Publicado</option><option value="BORRADOR">Borrador</option></select></label>
            <label className="block sm:col-span-2"><span className={label}>PDF</span>
              <input required type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm" /></label>
            <div className="sm:col-span-2">{field('notes', 'Notas internas (opcional)', 'text', false)}</div>
            <button disabled={busy} className={`${btnPrimary} sm:col-span-2`}>{busy ? 'Cargando…' : 'Guardar volante'}</button>
          </form>
        </Modal>
      )}
    </>
  );
}
