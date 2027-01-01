import { useEffect, useState, type FormEvent } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card } from '../../components/admin';
import { ApiError } from '../../services/http';
import * as sales from '../../services/sales.service';

const blank = { code: '', name: '', website: '', tracking_url_template: '', is_active: true };
const field = 'h-11 w-full rounded-xl px-3 text-sm outline-none';
const caption = 'mb-1 block text-xs font-semibold text-gray-600';
const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'No se pudo completar la acción.');

export default function Carriers() {
  const [rows, setRows] = useState<sales.Carrier[] | null>(null);
  const [editing, setEditing] = useState<string | null>(null); // '' = nueva
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => sales.listCarriers().then(setRows).catch(e => { setError(errorText(e)); setRows([]); });
  useEffect(() => { load(); }, []);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await action(); await load(); return true; }
    catch (e) { setError(errorText(e)); return false; }
    finally { setBusy(false); }
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const code = form.code || form.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 20);
    if (await run(() => sales.saveCarrier(editing || null, { ...form, code }))) setEditing(null);
  };

  return (
    <>
      <PageHeader title="Transportadoras" subtitle="Las empresas con las que despachas. Con el enlace de rastreo, el cliente sigue su paquete con un clic.">
        <button className={btnPrimary} onClick={() => { setError(''); setForm(blank); setEditing(''); }}>Agregar transportadora</button>
      </PageHeader>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {editing !== null && (
        <form onSubmit={save} className={`${card} mb-5 grid gap-3 p-5 sm:grid-cols-2`}>
          <label><span className={caption}>Nombre</span><input required maxLength={80} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={field} /></label>
          <label><span className={caption}>Página web</span><input type="url" placeholder="https://" value={form.website} onChange={e => setForm({ ...form, website: e.target.value })} className={field} /></label>
          <label className="sm:col-span-2"><span className={caption}>Enlace de rastreo (escribe {'{guia}'} donde va el número)</span>
            <input value={form.tracking_url_template} placeholder="https://transportadora.com/rastreo?guia={guia}" onChange={e => setForm({ ...form, tracking_url_template: e.target.value })} className={field} /></label>
          <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} />Disponible para nuevas guías</label>
          <div className="flex justify-end gap-2">
            <button type="button" className={btnSecondary} onClick={() => setEditing(null)}>Cancelar</button>
            <button className={btnPrimary} disabled={busy}>Guardar</button>
          </div>
        </form>
      )}

      {rows === null ? <p className="text-sm text-gray-500">Cargando…</p> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {!rows.length && !error && <p className="text-sm text-gray-500">Todavía no hay transportadoras.</p>}
          {rows.map(c => (
            <article key={c.id} className={`${card} p-5`}>
              <p className="text-base font-bold text-gray-900">{c.name}</p>
              <p className="mt-1 text-xs text-gray-500">{c.is_active ? 'Activa' : 'Inactiva'} · {c.tracking_url_template ? 'Con enlace de rastreo' : 'Sin enlace de rastreo'}</p>
              <div className="mt-4 flex gap-2">
                <button className={btnSecondary} onClick={() => { setError(''); setForm({ code: c.code, name: c.name, website: c.website, tracking_url_template: c.tracking_url_template, is_active: c.is_active }); setEditing(c.id); }}>Editar</button>
                <button className={btnSecondary} disabled={busy} onClick={() => window.confirm(`¿Eliminar ${c.name}?`) && run(() => sales.deleteCarrier(c.id))}>Eliminar</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
