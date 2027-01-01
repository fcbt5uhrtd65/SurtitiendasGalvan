import { useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { Alert, Empty, Modal, errorText, input, label, useLoad } from './ui';

type Values = Record<string, string>;

/** Lista editable: sirve para sedes y para los catálogos. */
function Crud({ title, rows, fields, onSave, onDelete, count, choices, summary }: {
  title: string;
  rows: ({ id: string } & Values)[];
  fields: [string, string][];
  onSave: (id: string | null, values: Values) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  count: (row: { id: string } & Values) => number;
  /** Campos que se eligen de una lista. */
  choices?: Record<string, [string, string][]>;
  /** Campos que se muestran bajo el nombre. */
  summary?: string[];
}) {
  const [editing, setEditing] = useState<{ id: string | null; values: Values } | null>(null);
  const [error, setError] = useState('');

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    try { await onSave(editing.id, editing.values); setEditing(null); setError(''); } catch (e) { setError(errorText(e)); }
  };

  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        <button onClick={() => setEditing({ id: null, values: Object.fromEntries(fields.map(([k]) => [k, ''])) })} className={btnSecondary}>+ Agregar</button>
      </div>
      {!rows.length && <Empty>Sin registros todavía.</Empty>}
      <ul className="divide-y divide-gray-100">
        {rows.map(row => (
          <li key={row.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium text-gray-900">{row.name}</p>
              <p className="text-xs text-gray-500">{[`${count(row)} personas`, ...(summary ?? fields.slice(1).map(([k]) => k)).map(k => row[k])].filter(Boolean).join(' · ')}</p>
            </div>
            <button onClick={() => setEditing({ id: row.id, values: Object.fromEntries(fields.map(([k]) => [k, row[k] ?? ''])) })} className="text-xs font-semibold text-[#0F2A5F]">Editar</button>
            <button aria-label={`Eliminar ${row.name}`} onClick={() => window.confirm(`¿Eliminar "${row.name}"?`) && onDelete(row.id).catch(e => setError(errorText(e)))} className="text-red-600">×</button>
          </li>
        ))}
      </ul>
      {!editing && <Alert text={error} />}
      {editing && (
        <Modal title={`${editing.id ? 'Editar' : 'Agregar'}: ${title.toLowerCase()}`} onClose={() => setEditing(null)}>
          <Alert text={error} />
          <form onSubmit={save} className="space-y-3">
            {fields.map(([key, name]) => (
              <label key={key} className="block">
                <span className={label}>{name}</span>
                {choices?.[key] ? (
                  <select value={editing.values[key]} className={input}
                    onChange={e => setEditing({ ...editing, values: { ...editing.values, [key]: e.target.value } })}>
                    <option value="">Sin asignar</option>
                    {choices[key].map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                  </select>
                ) : (
                  <input required={key === 'name'} value={editing.values[key]} className={input}
                    onChange={e => setEditing({ ...editing, values: { ...editing.values, [key]: e.target.value } })} />
                )}
              </label>
            ))}
            <button className={`${btnPrimary} w-full`}>Guardar</button>
          </form>
        </Modal>
      )}
    </section>
  );
}

const load = async () => {
  const [sedes, options, employees] = await Promise.all([hr.listSedes(), hr.listOptions(), hr.listEmployees()]);
  return { sedes, options, employees: employees.filter(e => e.status !== 'RETIRADO') };
};
const empty = { sedes: [] as hr.Sede[], options: [] as hr.Option[], employees: [] as hr.Employee[] };

export function Sedes() {
  const { value, error, reload } = useLoad(load, empty);
  return (
    <>
      <PageHeader title="Sedes" subtitle="Sucursales y ubicaciones" />
      <Alert text={error} />
      <Crud title="Sedes" rows={value.sedes as unknown as ({ id: string } & Values)[]}
        fields={[['name', 'Nombre'], ['code', 'Código'], ['legal_name', 'Razón social'], ['nit', 'NIT'], ['address', 'Dirección'], ['city', 'Ciudad'],
          ['department', 'Departamento'], ['country', 'País'], ['phone', 'Teléfono'], ['email', 'Correo'], ['latitude', 'Latitud'], ['longitude', 'Longitud'], ['responsible', 'Responsable']]}
        summary={['code', 'address', 'city', 'phone']}
        choices={{ responsible: value.employees.map(e => [e.id, `${e.first_name} ${e.last_name}`]) }}
        count={row => value.employees.filter(e => e.sede === row.id).length}
        onSave={async (id, v) => { await hr.saveSede(id, { ...v, responsible: v.responsible || null, country: v.country || 'Colombia' } as unknown as Omit<hr.Sede, 'id'>); await reload(); }}
        onDelete={async id => { await hr.deleteSede(id); await reload(); }} />
    </>
  );
}

export function Catalogs() {
  const { value, error, reload } = useLoad(load, empty);
  const groups: [hr.Option['kind'], string, (e: hr.Employee) => string][] = [
    ['AREA', 'Áreas', e => e.area], ['CARGO', 'Cargos', e => e.position], ['HORARIO', 'Horarios', e => e.data.schedule ?? ''],
  ];
  return (
    <>
      <PageHeader title="Catálogos" subtitle="Las opciones que aparecen en los expedientes" />
      <Alert text={error} />
      <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {groups.map(([kind, title, of]) => (
          <Crud key={kind} title={title} rows={value.options.filter(o => o.kind === kind) as unknown as ({ id: string } & Values)[]}
            fields={kind === 'CARGO' ? [['name', 'Nombre'], ['parent', 'Área'], ['detail', 'Detalle (opcional)']] : [['name', 'Nombre'], ['detail', 'Detalle (opcional)']]}
            choices={kind === 'CARGO' ? { parent: value.options.filter(o => o.kind === 'AREA').map(o => [o.name, o.name]) } : undefined}
            count={row => value.employees.filter(e => of(e) === row.name).length}
            onSave={async (id, v) => { await hr.saveOption(id, { kind, name: v.name, detail: v.detail, parent: v.parent ?? '', is_active: true }); await reload(); }}
            onDelete={async id => { await hr.deleteOption(id); await reload(); }} />
        ))}
      </div>
    </>
  );
}
