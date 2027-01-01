import { useEffect, useState, type FormEvent } from 'react';
import { btnPrimary, btnSecondary, card, PageHeader } from '../../components/admin';
import { useAdmin } from '../../context/AdminContext';
import * as usersService from '../../services/users.service';
import type { StaffRole, StaffUser } from '../../services/users.service';
import { ApiError } from '../../services/http';

const ROLES: Record<StaffRole, { name: string; tint: string; can: string[] }> = {
  ADMIN: { name: 'Administrador', tint: 'bg-[#ffdee4] text-brand-red', can: ['Todo el panel', 'Precios, descuentos y envíos', 'Recursos Humanos y usuarios'] },
  VENDEDOR: { name: 'Vendedor', tint: 'bg-[#dfe5f5] text-navy', can: ['Resumen y productos', 'Pedidos y clientes', 'Recibos y reportes'] },
  CONTABILIDAD: { name: 'Contador', tint: 'bg-[#fdf0c4] text-[#8a6100]', can: ['Cuentas de cobro'] },
  PEDIDOS: { name: 'Pedidos y envíos', tint: 'bg-[#d9f0e3] text-[#17663f]', can: ['Pedidos y su estado', 'Guías y transportadoras', 'Tarifas de envío'] },
  RRHH: { name: 'Recursos Humanos', tint: 'bg-[#d6eef5] text-[#0b5d74]', can: ['Empleados y expedientes', 'Solicitudes, nómina y asistencia', 'Contactos de emergencia'] },
  SEGURIDAD_SALUD: { name: 'Seguridad y salud', tint: 'bg-[#ffe6d1] text-[#9a4a00]', can: ['Contactos de emergencia'] },
  EMPLEADO: { name: 'Empleado', tint: 'bg-[#e8dff9] text-[#5b3fa8]', can: ['Su portal: solicitudes y comprobantes'] },
};
const ASSIGNABLE: StaffRole[] = ['VENDEDOR', 'PEDIDOS', 'RRHH', 'SEGURIDAD_SALUD', 'CONTABILIDAD', 'ADMIN'];

const blank = { first_name: '', last_name: '', email: '', phone: '', role: 'VENDEDOR' as StaffRole, password: '' };
const field = 'h-11 w-full rounded-xl px-3 text-sm outline-none';

/** Contraseña fácil de dictar: sin letras que se confundan (l, I, O, 0, 1). */
function suggestPassword() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(12)), n => letters[n % letters.length]).join('') + '*';
}

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'No se pudo completar la acción.');
const fullName = (u: StaffUser) => `${u.first_name} ${u.last_name}`.trim() || u.email;

export default function Users() {
  const { currentUser } = useAdmin();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<StaffUser | 'new' | null>(null);
  const [form, setForm] = useState(blank);
  const [formError, setFormError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirming, setConfirming] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => usersService.listUsers().then(setUsers).catch(e => setError(errorText(e))).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const isMe = (u: StaffUser) => u.email.toLowerCase() === currentUser?.email.toLowerCase();
  const open = (user: StaffUser | 'new') => {
    setEditing(user);
    setFormError('');
    setNotice('');
    setForm(user === 'new' ? { ...blank, password: suggestPassword() } : { ...blank, ...user, password: '' });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    const { password, role, ...data } = form;
    const locked = editing !== 'new' && (editing!.role === 'EMPLEADO' || isMe(editing!));
    const payload = { ...data, ...(locked ? {} : { role }), ...(password ? { password } : {}) };
    try {
      if (editing === 'new') await usersService.createUser(payload);
      else await usersService.updateUser(editing!.id, payload);
      setNotice(password ? `Guardado. Entrega estos datos: ${form.email} · ${password}` : 'Cambios guardados.');
      setEditing(null);
      await load();
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const act = async (action: () => Promise<unknown>) => {
    setError('');
    setNotice('');
    try { await action(); await load(); } catch (e) { setError(errorText(e)); }
  };

  const q = search.trim().toLowerCase();
  const visible = users.filter(u => !q || `${fullName(u)} ${u.email} ${ROLES[u.role].name}`.toLowerCase().includes(q));

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-8">
      <PageHeader title="Usuarios y permisos" subtitle="Quién entra al panel y qué puede hacer.">
        <button onClick={() => open('new')} className={btnPrimary}>+ Nuevo usuario</button>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(ROLES) as StaffRole[]).map(role => (
          <div key={role} className={`${card} p-4`}>
            <div className="flex items-center justify-between">
              <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${ROLES[role].tint}`}>{ROLES[role].name}</span>
              <span className="text-2xl font-bold text-navy">{users.filter(u => u.role === role).length}</span>
            </div>
            <ul className="mt-3 space-y-1 text-xs text-stone">
              {ROLES[role].can.map(item => <li key={item}>✓ {item}</li>)}
            </ul>
          </div>
        ))}
      </div>

      {notice && <p role="status" className="break-all rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <section className={`${card} p-3 md:p-4`}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nombre, correo o rol…" aria-label="Buscar usuarios" className={field} />
        {loading ? <p className="p-6 text-center text-sm text-stone">Cargando…</p>
          : visible.length === 0 ? <p className="p-6 text-center text-sm text-stone">No hay usuarios que coincidan.</p> : (
          <ul className="mt-3 space-y-2">
            {visible.map(u => (
              <li key={u.id} data-user={u.email} className="flex flex-wrap items-center gap-3 rounded-xl bg-cream/60 p-3">
                <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-xs font-bold ${ROLES[u.role].tint}`}>
                  {fullName(u).split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
                </span>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate text-sm font-bold text-ink">{fullName(u)}{isMe(u) && <span className="ml-2 text-xs font-medium text-stone">(tú)</span>}</p>
                  <p className="truncate text-xs text-stone">{u.email}</p>
                </div>
                <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${ROLES[u.role].tint}`}>{ROLES[u.role].name}</span>
                <span className="w-32 text-xs text-stone">{u.last_login ? `Entró ${new Date(u.last_login).toLocaleDateString('es-CO')}` : 'Nunca ha entrado'}</span>
                <button type="button" role="switch" aria-checked={u.is_active} aria-label={`${u.is_active ? 'Desactivar' : 'Activar'} ${u.email}`}
                  disabled={isMe(u)} onClick={() => act(() => usersService.updateUser(u.id, { is_active: !u.is_active }))}
                  className={`w-24 rounded-lg py-1.5 text-xs font-bold disabled:opacity-50 ${u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'}`}>
                  {u.is_active ? '● Activo' : '○ Inactivo'}
                </button>
                <button type="button" onClick={() => open(u)} className={btnSecondary}>Editar</button>
                {!isMe(u) && u.role !== 'EMPLEADO' && (confirming === u.id ? (
                  <button type="button" autoFocus onBlur={() => setConfirming('')} onMouseDown={e => e.preventDefault()}
                    onClick={() => { setConfirming(''); act(() => usersService.deleteUser(u.id)); }}
                    className="rounded-lg bg-brand-red px-3 py-2 text-xs font-bold text-white">¿Seguro? Eliminar</button>
                ) : (
                  <button type="button" onClick={() => setConfirming(u.id)} className="px-2 py-2 text-xs font-semibold text-brand-red">Eliminar</button>
                ))}
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-3" role="dialog" aria-modal="true" aria-label={editing === 'new' ? 'Nuevo usuario' : 'Editar usuario'}>
          <form onSubmit={save} className="max-h-full w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <h2>{editing === 'new' ? 'Nuevo usuario' : 'Editar usuario'}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-stone">Nombre
                <input required value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} className={`${field} mt-1`} />
              </label>
              <label className="text-xs font-semibold text-stone">Apellido
                <input value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} className={`${field} mt-1`} />
              </label>
              <label className="text-xs font-semibold text-stone">Correo
                <input required type="email" autoComplete="off" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className={`${field} mt-1`} />
              </label>
              <label className="text-xs font-semibold text-stone">Teléfono
                <input inputMode="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className={`${field} mt-1`} />
              </label>
            </div>

            {editing !== 'new' && editing.role === 'EMPLEADO' ? (
              <p className="rounded-xl bg-cream p-3 text-xs text-stone">Es un empleado: su rol se maneja desde Recursos Humanos.</p>
            ) : editing !== 'new' && isMe(editing) ? (
              <p className="rounded-xl bg-cream p-3 text-xs text-stone">Es tu cuenta: no puedes cambiar tu propio rol.</p>
            ) : (
              <fieldset>
                <legend className="mb-2 text-xs font-semibold text-stone">Rol</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {ASSIGNABLE.map(role => (
                    <button key={role} type="button" aria-pressed={form.role === role} onClick={() => setForm({ ...form, role })}
                      className={`rounded-xl px-2 py-2.5 text-xs font-bold ${form.role === role ? 'bg-navy text-white shadow-md' : 'bg-cream text-ink'}`}>
                      {ROLES[role].name}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-stone">Puede: {ROLES[form.role].can.join(' · ')}.</p>
              </fieldset>
            )}

            <label className="block text-xs font-semibold text-stone">{editing === 'new' ? 'Contraseña' : 'Nueva contraseña (déjala vacía para no cambiarla)'}
              <div className="mt-1 flex gap-2">
                <input name="password" autoComplete="new-password" required={editing === 'new'} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className={field} />
                <button type="button" onClick={() => setForm({ ...form, password: suggestPassword() })} className={btnSecondary}>Generar</button>
              </div>
            </label>

            {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={btnSecondary}>Cancelar</button>
              <button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
