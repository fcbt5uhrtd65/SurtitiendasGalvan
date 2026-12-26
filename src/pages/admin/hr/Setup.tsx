import { useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { Alert, Empty, Modal, errorText, input, label, useLoad } from './ui';

type Values = Record<string, string>;

/** Lista editable: sirve para sedes y para los catálogos. */
function Crud({ title, rows, fields, onSave, onDelete, count }: {
  title: string;
  rows: ({ id: string } & Values)[];
  fields: [string, string][];
  onSave: (id: string | null, values: Values) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  count: (row: { id: string } & Values) => number;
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
              <p className="text-xs text-gray-500">{[`${count(row)} personas`, ...fields.slice(1).map(([k]) => row[k])].filter(Boolean).join(' · ')}</p>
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
                <input required={key === 'name'} value={editing.values[key]} className={input}
                  onChange={e => setEditing({ ...editing, values: { ...editing.values, [key]: e.target.value } })} />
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
        fields={[['name', 'Nombre'], ['address', 'Dirección'], ['city', 'Ciudad'], ['phone', 'Teléfono']]}
        count={row => value.employees.filter(e => e.sede === row.id).length}
        onSave={async (id, v) => { await hr.saveSede(id, v as unknown as Omit<hr.Sede, 'id'>); await reload(); }}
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
            fields={[['name', 'Nombre'], ['detail', 'Detalle (opcional)']]}
            count={row => value.employees.filter(e => of(e) === row.name).length}
            onSave={async (id, v) => { await hr.saveOption(id, { kind, name: v.name, detail: v.detail }); await reload(); }}
            onDelete={async id => { await hr.deleteOption(id); await reload(); }} />
        ))}
      </div>
    </>
  );
}
