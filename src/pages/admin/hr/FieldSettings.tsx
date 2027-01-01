import { useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { CORE_FIELDS, tabsFor } from './fields';
import { Alert, Chip, Modal, errorText, input, label, useLoad } from './ui';

/** El administrador decide qué pide el expediente. */
export default function FieldSettings() {
  const { value, error, setError, reload } = useLoad(hr.listFieldSettings, [] as hr.FieldSetting[]);
  const [editing, setEditing] = useState<Omit<hr.FieldSetting, 'id'> | null>(null);
  const tabs = tabsFor({ areas: [], positions: [], schedules: [], sedes: [] });

  return (
    <>
      <PageHeader title="Campos del expediente" subtitle="Cambia el nombre, agrega una ayuda, hazlos obligatorios u ocúltalos" />
      {!editing && <Alert text={error} onClose={() => setError('')} />}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {tabs.map(tab => (
          <section key={tab.id} className={card}>
            <h2 className="border-b border-gray-100 px-4 py-3 text-sm font-semibold text-gray-900">{tab.label}</h2>
            <ul className="divide-y divide-gray-100">
              {tab.fields.map(field => {
                const own = value.find(s => s.field_name === field.key);
                const core = CORE_FIELDS.includes(field.key);
                return (
                  <li key={field.key} className="flex items-center gap-2 px-4 py-2">
                    <span className="min-w-0 flex-1 text-sm text-gray-900">{own?.label || field.label}</span>
                    {own && !own.is_active && <Chip tone="gray">Oculto</Chip>}
                    {(core || own?.is_required) && <Chip tone="amber">Obligatorio</Chip>}
                    <button aria-label={`Configurar ${field.label}`} className={btnSecondary}
                      onClick={() => setEditing({ field_name: field.key, label: own?.label ?? '', help_text: own?.help_text ?? '', is_required: core || (own?.is_required ?? false), is_active: own?.is_active ?? true })}>Editar</button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {editing && (
        <Modal title="Configurar campo" onClose={() => setEditing(null)}>
          <Alert text={error} />
          <form className="space-y-3" onSubmit={async e => {
            e.preventDefault();
            try { await hr.saveFieldSetting(editing); await reload(); setEditing(null); } catch (x) { setError(errorText(x)); }
          }}>
            <label className="block"><span className={label}>Nombre (vacío = el original)</span>
              <input value={editing.label} maxLength={80} onChange={e => setEditing({ ...editing, label: e.target.value })} className={input} /></label>
            <label className="block"><span className={label}>Texto de ayuda</span>
              <input value={editing.help_text} maxLength={200} onChange={e => setEditing({ ...editing, help_text: e.target.value })} className={input} /></label>
            {CORE_FIELDS.includes(editing.field_name) ? <p className="text-xs text-gray-500">Este campo siempre se pide.</p> : (
              <>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.is_required} onChange={e => setEditing({ ...editing, is_required: e.target.checked })} />Obligatorio</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.is_active} onChange={e => setEditing({ ...editing, is_active: e.target.checked })} />Mostrar en el formulario</label>
              </>
            )}
            <button className={`${btnPrimary} w-full`}>Guardar</button>
          </form>
        </Modal>
      )}
    </>
  );
}
