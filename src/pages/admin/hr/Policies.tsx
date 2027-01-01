import { useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { Alert, Chip, Empty, Modal, errorText, input, label, shortDate, useLoad } from './ui';

const CATEGORIES: [hr.PolicyCategory, string][] = [
  ['REGLAMENTO', 'Reglamento'], ['POLITICA', 'Políticas'], ['CIRCULAR', 'Circulares'], ['FORMATO', 'Formatos'], ['MISION', 'Misión y visión'],
];

export default function Policies({ readOnly = false }: { readOnly?: boolean }) {
  const { value, loading, error, setError, reload } = useLoad(hr.listPolicies, [] as hr.Policy[]);
  const [category, setCategory] = useState<hr.PolicyCategory>('REGLAMENTO');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState<{ title: string; file: File | null; description: string; sedes: string[]; visible_from: string; visible_until: string } | null>(null);
  const sedes = useLoad(async () => (readOnly ? [] : hr.listSedes()), [] as hr.Sede[]);
  const [history, setHistory] = useState<string | null>(null);
  const rows = value.filter(p => p.category === category && p.title.toLowerCase().includes(query.toLowerCase()));

  const run = async (action: () => Promise<unknown>) => {
    try { await action(); await reload(); setError(''); return true; } catch (e) { setError(errorText(e)); return false; }
  };

  return (
    <>
      <PageHeader title="Normativa de la empresa" subtitle={readOnly ? 'Documentos vigentes' : 'Lo que publiques aquí lo ven todos los empleados en su portal'}>
        {!readOnly && <button onClick={() => setCreating({ title: '', file: null, description: '', sedes: [], visible_from: '', visible_until: '' })} className={btnPrimary}>+ Nuevo documento</button>}
      </PageHeader>
      <Alert text={error} onClose={() => setError('')} />
      <div className="mb-3 flex gap-1 overflow-x-auto" role="tablist">
        {CATEGORIES.map(([key, name]) => (
          <button key={key} role="tab" aria-selected={category === key} onClick={() => setCategory(key)}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${category === key ? 'bg-[#0F2A5F] text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200'}`}>
            {name} ({value.filter(p => p.category === key).length})
          </button>
        ))}
      </div>
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar documentos…" className={`${input} mb-3`} />
      <div className="space-y-3">
        {!loading && !rows.length && <div className={card}><Empty>No hay documentos en esta categoría.</Empty></div>}
        {rows.map(p => {
          const latest = p.versions[0];
          if (!latest) return null;
          return (
            <article key={p.id} className={`${card} p-4`}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-[200px] flex-1">
                  <p className="text-sm font-semibold text-gray-900">{p.title} <Chip tone="green">Vigente · v{latest.number}</Chip></p>
                  <p className="text-xs text-gray-500">Publicado el {shortDate(latest.created_at)}{latest.visible_until && ` · visible hasta ${shortDate(latest.visible_until)}`}{p.sedes.length > 0 && !readOnly && ` · ${p.sedes.length} sede(s)`}</p>
                  {p.description && <p className="text-xs text-gray-600">{p.description}</p>}
                </div>
                <button onClick={() => hr.openFile('policy', latest.id).catch(e => setError(errorText(e)))} className={btnPrimary}>Ver</button>
                {p.versions.length > 1 && <button onClick={() => setHistory(history === p.id ? null : p.id)} className={btnSecondary}>Historial ({p.versions.length})</button>}
                {!readOnly && (
                  <>
                    <label className={`${btnSecondary} cursor-pointer`}>
                      Nueva versión
                      <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden"
                        onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) run(() => hr.addPolicyVersion(p.id, file)); }} />
                    </label>
                    <button onClick={() => window.confirm(`¿Eliminar "${p.title}"?`) && run(() => hr.deletePolicy(p.id))} className={`${btnSecondary} !text-red-600`}>Eliminar</button>
                  </>
                )}
              </div>
              {history === p.id && (
                <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100">
                  {p.versions.map(v => (
                    <li key={v.id} className="flex justify-between gap-3 py-2 text-xs text-gray-600">
                      <span>v{v.number} · {v.name} · {shortDate(v.created_at)}</span>
                      <button onClick={() => hr.openFile('policy', v.id).catch(e => setError(errorText(e)))} className="font-semibold text-[#0F2A5F]">Abrir</button>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}
      </div>

      {creating && (
        <Modal title="Nuevo documento" subtitle={CATEGORIES.find(c => c[0] === category)![1]} onClose={() => setCreating(null)}>
          <Alert text={error} />
          <form className="space-y-3" onSubmit={async e => {
            e.preventDefault();
            if (creating.file && await run(() => hr.createPolicy({ ...creating, category, file: creating.file! }))) setCreating(null);
          }}>
            <label className="block"><span className={label}>Título</span>
              <input required value={creating.title} onChange={e => setCreating({ ...creating, title: e.target.value })} className={input} /></label>
            <label className="block"><span className={label}>Archivo (PDF, PNG o JPG)</span>
              <input required type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e => setCreating({ ...creating, file: e.target.files?.[0] ?? null })} className="block w-full text-sm" /></label>
            <label className="block"><span className={label}>Descripción (opcional)</span>
              <input value={creating.description} maxLength={300} onChange={e => setCreating({ ...creating, description: e.target.value })} className={input} /></label>
            <div className="grid grid-cols-2 gap-3">
              {([['visible_from', 'Visible desde'], ['visible_until', 'Visible hasta']] as const).map(([key, name]) => (
                <label key={key} className="block"><span className={label}>{name}</span>
                  <input type="date" value={creating[key]} onChange={e => setCreating({ ...creating, [key]: e.target.value })} className={input} /></label>
              ))}
            </div>
            {sedes.value.length > 0 && (
              <fieldset><legend className={label}>Sedes (sin marcar = todas)</legend>
                <div className="flex flex-wrap gap-3">
                  {sedes.value.map(s => (
                    <label key={s.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={creating.sedes.includes(s.id)}
                        onChange={e => setCreating({ ...creating, sedes: e.target.checked ? [...creating.sedes, s.id] : creating.sedes.filter(x => x !== s.id) })} />{s.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <button className={`${btnPrimary} w-full`}>Publicar</button>
          </form>
        </Modal>
      )}
    </>
  );
}
