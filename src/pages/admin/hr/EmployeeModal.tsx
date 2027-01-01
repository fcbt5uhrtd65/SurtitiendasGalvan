import { localDate } from '../../../utils/date';
import { useEffect, useState } from 'react';
import { btnPrimary, btnSecondary } from '../../../components/admin';
import { formatPrice } from '../../../data/products';
import * as hr from '../../../services/hr.service';
import { DOCUMENTS, STATUS_LABELS, tabsFor, type Field, type Lists } from './fields';
import { Contracts, Images, Reviews, Trajectory } from './EmployeeExtras';
import { Alert, Chip, Modal, errorText, input, label, shortDate } from './ui';

interface Props {
  employee: hr.Employee | null;
  employees: hr.Employee[];
  lists: Lists;
  startEditing: boolean;
  onClose: () => void;
  onSaved: (id: string) => Promise<unknown>;
}

const initial = (employee: hr.Employee | null): Record<string, string> => {
  const values: Record<string, string> = { status: 'ACTIVO', linkage: 'Empleado', contract_type: 'Término indefinido', document_type: 'CC', nationality: 'Colombiana' };
  if (!employee) return values;
  const own = Object.entries(employee).filter(([, v]) => typeof v === 'string' || v === null).map(([k, v]) => [k, v ?? '']);
  return { ...Object.fromEntries(own), ...employee.data } as Record<string, string>;
};

export default function EmployeeModal({ employee, employees, lists, startEditing, onClose, onSaved }: Props) {
  const [editing, setEditing] = useState(startEditing);
  const [tab, setTab] = useState('personal');
  const [values, setValues] = useState(() => initial(employee));
  const [bosses, setBosses] = useState<string[]>(employee?.bosses ?? []);
  const [history, setHistory] = useState<hr.HistoryItem[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const tabs = tabsFor(lists);
  const allTabs = [...tabs.map(t => [t.id, t.label]), ...(employee ? [['documentos', 'Documentos'], ['contratos', 'Contratos'], ['desempeno', 'Desempeño'], ['trayectoria', 'Trayectoria'], ['historial', 'Historial']] : [])];

  useEffect(() => { setValues(initial(employee)); setBosses(employee?.bosses ?? []); }, [employee]);
  useEffect(() => {
    if (employee && tab === 'historial') hr.employeeHistory(employee.id).then(setHistory).catch(e => setError(errorText(e)));
  }, [employee, tab]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await action(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  const save = () => run(async () => {
    const missing = tabs.flatMap(t => t.fields.map(f => ({ ...f, tab: t.id }))).find(f => f.required && !values[f.key]?.trim());
    if (missing) { setTab(missing.tab); setError(`Completa el campo "${missing.label}".`); return; }
    const body: Record<string, unknown> = { bosses, change_reason: reason };
    const data: Record<string, string> = {};
    for (const field of tabs.flatMap(t => t.fields)) {
      const value = (values[field.key] ?? '').trim();
      if (field.extra) data[field.key] = value;
      else body[field.key] = value || (field.type === 'date' || field.type === 'number' || field.key === 'sede' ? null : '');
    }
    const saved = await hr.saveEmployee(employee?.id ?? null, { ...body, data });
    await onSaved(saved.id);
    setEditing(false);
  });

  const display = (field: Field) => {
    const value = values[field.key];
    if (!value) return <span className="text-gray-400">Sin registrar</span>;
    if (field.type === 'date') return shortDate(value);
    if (field.key === 'salary') return formatPrice(Number(value));
    const pair = field.options?.find(o => Array.isArray(o) && o[0] === value) as [string, string] | undefined;
    return pair ? pair[1] : value;
  };

  const control = (field: Field) => {
    const id = `f-${field.key}`;
    const set = (value: string) => setValues(v => ({ ...v, [field.key]: value }));
    if (field.type === 'select') {
      const options = (field.options ?? []).map(o => (Array.isArray(o) ? o : [o, o]));
      const current = values[field.key] ?? '';
      if (current && !options.some(o => o[0] === current)) options.push([current, current]);
      return (
        <select id={id} value={current} onChange={e => set(e.target.value)} className={input}>
          <option value="">Selecciona…</option>
          {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      );
    }
    return <input id={id} type={field.type ?? 'text'} min={field.type === 'number' ? 0 : undefined} value={values[field.key] ?? ''} onChange={e => set(e.target.value)} className={input} />;
  };

  const current = tabs.find(t => t.id === tab);
  const title = employee ? `${employee.first_name} ${employee.last_name}` : 'Nuevo empleado';

  return (
    <Modal wide title={title} onClose={onClose}
      subtitle={employee ? `${employee.code} · ${employee.position || 'Sin cargo'} · ${STATUS_LABELS[employee.status]}` : 'Completa lo básico; el resto puede quedar para después.'}
      actions={employee && !editing ? <button onClick={() => setEditing(true)} className={btnSecondary}>Editar</button> : null}>
      {employee && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ['Perfil completado', `${employee.completion}%`],
            ['Documentos pendientes', employee.pending_documents],
            ['Documentos vencidos', employee.expired_documents],
            ['Fin de contrato', employee.end_date ? shortDate(employee.end_date) : 'Indefinido'],
          ].map(([name, value]) => (
            <div key={name} className="rounded-xl bg-gray-50 px-4 py-3">
              <p className="text-xs text-gray-500">{name}</p>
              <p className="text-xl font-semibold text-gray-900">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="sticky -top-5 z-10 -mx-5 mb-4 flex gap-1 overflow-x-auto border-b border-gray-100 bg-white px-5 py-2" role="tablist">
        {allTabs.map(([id, name]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${tab === id ? 'bg-[#0F2A5F] text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
            {name}
          </button>
        ))}
      </div>

      <Alert text={error} onClose={() => setError('')} />
      {employee && tab === 'personal' && <Images employee={employee} onSaved={() => onSaved(employee.id)} />}
      {employee && tab === 'contratos' && <Contracts employee={employee} />}
      {employee && tab === 'desempeno' && <Reviews employee={employee} />}
      {employee && tab === 'trayectoria' && <Trajectory employee={employee} />}

      {current && (
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {current.fields.map(field => (
            <div key={field.key}>
              <label htmlFor={`f-${field.key}`} className={label}>{field.label}{editing && field.required && ' *'}</label>
              {editing ? control(field) : <p className="min-h-[38px] border-b border-gray-100 py-2 text-sm text-gray-900">{display(field)}</p>}
              {editing && field.help && <p className="mt-1 text-xs text-gray-500">{field.help}</p>}
            </div>
          ))}
          {tab === 'laboral' && (
            <div className="sm:col-span-2 lg:col-span-3">
              <p className={label}>Jefes inmediatos</p>
              {editing ? (
                <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto">
                  {employees.filter(e => e.id !== employee?.id && e.status !== 'RETIRADO').map(e => (
                    <label key={e.id} className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm">
                      <input type="checkbox" checked={bosses.includes(e.id)}
                        onChange={() => setBosses(b => b.includes(e.id) ? b.filter(x => x !== e.id) : [...b, e.id])} />
                      {e.first_name} {e.last_name}
                    </label>
                  ))}
                </div>
              ) : <p className="py-2 text-sm text-gray-900">{employee?.boss_names.join(', ') || 'Sin jefe'}</p>}
            </div>
          )}
        </div>
      )}

      {employee && tab === 'documentos' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DOCUMENTS.map(([kind, name, required]) => {
            const files = employee.documents.filter(d => d.kind === kind);
            const expired = files.some(d => d.expires_at && d.expires_at < localDate());
            return (
              <div key={kind} className="rounded-xl border border-gray-200 p-3">
                <p className="text-sm font-medium text-gray-900">{name}{required && <span className="text-red-600"> *</span>}</p>
                <div className="mt-1.5">
                  <Chip tone={expired ? 'red' : files.length ? 'green' : required ? 'amber' : 'gray'}>
                    {expired ? 'Vencido' : files.length ? 'Cargado' : required ? 'Pendiente' : 'Opcional'}
                  </Chip>
                </div>
                {files.map(file => (
                  <div key={file.id} className="mt-2 flex items-center gap-2 text-xs">
                    <button onClick={() => run(() => hr.openFile('document', file.id))} className="min-w-0 flex-1 truncate text-left text-[#0F2A5F] underline">{file.name}</button>
                    {file.expires_at && <span className="text-gray-500">vence {shortDate(file.expires_at)}</span>}
                    <button aria-label={`Eliminar ${file.name}`} disabled={busy}
                      onClick={() => window.confirm(`¿Eliminar "${file.name}"?`) && run(async () => { await hr.deleteDocument(file.id); await onSaved(employee.id); })}
                      className="text-red-600">×</button>
                  </div>
                ))}
                <label className="mt-2 block cursor-pointer text-xs font-semibold text-[#0F2A5F]">
                  {files.length ? '+ Subir otro / reemplazar' : '+ Subir PDF o imagen'}
                  <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" disabled={busy}
                    onChange={e => {
                      const file = e.target.files?.[0];
                      const expires = (e.target.closest('div')?.querySelector('input[type=date]') as HTMLInputElement | null)?.value ?? '';
                      e.target.value = '';
                      if (file) run(async () => { await hr.uploadDocument(employee.id, kind, file, expires); await onSaved(employee.id); });
                    }} />
                </label>
                <label className="mt-1.5 flex items-center gap-2 text-[11px] text-gray-500">
                  Vence (opcional) <input type="date" className="rounded border border-gray-200 px-1.5 py-0.5" />
                </label>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'historial' && (
        <ul className="divide-y divide-gray-100">
          {history.map((item, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
              <span className="text-gray-900">{item.action}{item.field && <span className="block text-xs text-gray-500">{item.old || 'vacío'} → {item.new || 'vacío'}</span>}</span>
              <span className="text-xs text-gray-500">{item.by} · {new Date(item.date).toLocaleString('es-CO')}</span>
            </li>
          ))}
        </ul>
      )}

      {editing && employee && (values.salary !== initial(employee).salary || values.position !== initial(employee).position) && (
        <label className="mt-4 block"><span className={label}>Motivo del cambio de salario o cargo</span>
          <input value={reason} onChange={e => setReason(e.target.value)} className={input} /></label>
      )}

      {editing && (
        <div className="sticky -bottom-5 -mx-5 mt-5 flex justify-end gap-2 border-t border-gray-100 bg-white px-5 py-3">
          <button onClick={() => (employee ? (setEditing(false), setValues(initial(employee))) : onClose())} className={btnSecondary}>Cancelar</button>
          <button onClick={save} disabled={busy} className={btnPrimary}>{busy ? 'Guardando…' : employee ? 'Guardar cambios' : 'Crear empleado'}</button>
        </div>
      )}
    </Modal>
  );
}
