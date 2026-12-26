import { useState } from 'react';
import { btnPrimary, btnSecondary } from '../../components/admin';
import { useAdmin } from '../../context/AdminContext';
import { ApiError } from '../../services/http';

const field = 'w-full border border-gray-200 px-3 py-2 text-sm outline-none';

export default function CategoryManager({ onClose }: { onClose: () => void }) {
  const { categories, products, saveCategory, deleteCategory } = useAdmin();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>, done: () => void) => {
    setBusy(true);
    setError('');
    try {
      await action();
      done();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo completar la acción.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Categorías">
      <div className="flex max-h-full w-full max-w-md flex-col bg-white p-6" onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2>Categorías</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-xl text-gray-500">×</button>
        </div>
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); run(() => saveCategory(null, name), () => setName('')); }}>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Nueva categoría" aria-label="Nueva categoría" className={field} />
          <button disabled={busy || !name.trim()} className={btnPrimary}>Agregar</button>
        </form>
        {error && <p role="alert" className="mt-3 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <ul className="mt-4 divide-y divide-line overflow-y-auto border-t border-line">
          {categories.map(c => {
            const count = products.filter(p => p.categoryId === c.slug).length;
            return (
              <li key={c.id} className="flex items-center gap-3 py-3">
                {editing?.id === c.id ? (
                  <form className="flex flex-1 gap-2" onSubmit={e => { e.preventDefault(); run(() => saveCategory(c.id, editing.name), () => setEditing(null)); }}>
                    <input autoFocus value={editing.name} onChange={e => setEditing({ id: c.id, name: e.target.value })} aria-label="Nombre" className={field} />
                    <button disabled={busy || !editing.name.trim()} className={btnPrimary}>Guardar</button>
                    <button type="button" onClick={() => setEditing(null)} className={btnSecondary}>Cancelar</button>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="text-xs text-gray-500">{count} producto{count !== 1 ? 's' : ''}</p>
                    </div>
                    <button type="button" onClick={() => setEditing({ id: c.id, name: c.name })} className="text-xs font-semibold text-navy">Editar</button>
                    <button type="button" disabled={busy} onClick={() => window.confirm(`¿Eliminar la categoría "${c.name}"?`) && run(() => deleteCategory(c.id), () => {})} className="text-xs font-semibold text-red-600">Eliminar</button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
