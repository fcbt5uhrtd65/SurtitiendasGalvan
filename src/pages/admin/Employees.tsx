import { Title } from '../../components/admin';
import { useEffect, useState } from 'react';
import * as accounting from '../../services/accounting.service';
import { ApiError } from '../../services/http';
import { downloadCredentialsPdf } from '../../utils/pdf';

const DEFAULT_EMAIL = 'contabilidad@surtitiendasgalvan.com';
const inputClass = 'w-full border border-gray-200 rounded-lg text-sm px-3 py-2 outline-none focus:border-[#0F2A5F]';
const labelClass = 'text-[11px] font-bold text-gray-400 uppercase tracking-widest block mb-1';

type Dialog = { kind: 'create' } | { kind: 'password' | 'edit'; employee: accounting.Employee } | null;

const errorMessage = (error: unknown) => (error instanceof ApiError ? error.message : 'No se pudo completar la acción.');

export default function Employees() {
  const [employees, setEmployees] = useState<accounting.Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<Dialog>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const refresh = () => accounting.listEmployees()
    .then(setEmployees)
    .catch(e => setPageError(errorMessage(e)))
    .finally(() => setLoading(false));

  useEffect(() => { refresh(); }, []);

  const toggleReveal = (id: string) =>
    setRevealed(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });

  const copyPassword = async (employee: accounting.Employee) => {
    try {
      await navigator.clipboard.writeText(employee.password);
      setCopied(employee.id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setPageError('No se pudo copiar. Selecciona la contraseña y cópiala manualmente.');
    }
  };

  const remove = async (employee: accounting.Employee) => {
    if (!window.confirm(`¿Eliminar a ${employee.firstName} (${employee.email})? Perderá el acceso al panel de inmediato.`)) return;
    try {
      await accounting.deleteEmployee(employee.id);
      await refresh();
    } catch (e) {
      setPageError(errorMessage(e));
    }
  };

  const download = (employee: accounting.Employee) =>
    downloadCredentialsPdf(employee, `${window.location.origin}/admin`);

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <Title>Accesos contables</Title>
          <p className="text-sm text-gray-500 mt-0.5">Personal interno con acceso al panel · {employees.length} registrados</p>
        </div>
        <button onClick={() => setDialog({ kind: 'create' })}
          className="bg-[#0F2A5F] text-white text-sm font-bold rounded-lg px-5 py-2.5 hover:bg-[#0A1D45] transition-colors">
          + Nuevo empleado
        </button>
      </div>

      {pageError && (
        <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 flex justify-between">
          {pageError}
          <button onClick={() => setPageError(null)} className="font-bold">×</button>
        </div>
      )}

      <div className="admin-card overflow-hidden">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[600px]">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              {['Empleado', 'Rol', 'Contraseña', 'Creado', 'Acciones'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[11px] font-bold text-gray-400 uppercase tracking-widest">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {employees.map(e => (
              <tr key={e.id}>
                <td className="px-4 py-3">
                  <p className="text-sm font-semibold text-gray-900">{`${e.firstName} ${e.lastName}`.trim()}</p>
                  <p className="text-xs text-gray-400">{e.email}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="text-[11px] font-bold bg-[#EEF1F8] text-[#0F2A5F] rounded-full px-2.5 py-1 uppercase">Contabilidad</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-gray-800 select-all">
                      {revealed.has(e.id) ? (e.password || '—') : '••••••••••'}
                    </span>
                    <button onClick={() => toggleReveal(e.id)} className="text-xs text-[#0F2A5F] hover:underline">
                      {revealed.has(e.id) ? 'Ocultar' : 'Ver'}
                    </button>
                    {revealed.has(e.id) && e.password && (
                      <button onClick={() => copyPassword(e)} className="text-xs text-gray-500 hover:underline">
                        {copied === e.id ? '¡Copiada!' : 'Copiar'}
                      </button>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-gray-500">{e.createdAt}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <button onClick={() => download(e)} className="text-[#0F2A5F] hover:underline">Descargar PDF</button>
                    <button onClick={() => setDialog({ kind: 'edit', employee: e })} className="text-gray-600 hover:underline">Editar</button>
                    <button onClick={() => setDialog({ kind: 'password', employee: e })} className="text-gray-600 hover:underline">Cambiar contraseña</button>
                    <button onClick={() => remove(e)} className="text-red-600 hover:underline">Eliminar</button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && employees.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-sm text-gray-400">
                  Aún no hay empleados. Crea el primero con el rol de contabilidad.
                </td>
              </tr>
            )}
          </tbody>
        </table>
</div>
      </div>

      {dialog?.kind === 'create' && (
        <CreateDialog
          onClose={() => setDialog(null)}
          onCreated={async employee => {
            setDialog(null);
            await refresh();
            setRevealed(prev => new Set(prev).add(employee.id));
          }}
        />
      )}
      {dialog?.kind === 'edit' && (
        <EditDialog employee={dialog.employee} onClose={() => setDialog(null)} onSaved={async () => { setDialog(null); await refresh(); }} />
      )}
      {dialog?.kind === 'password' && (
        <PasswordDialog
          employee={dialog.employee}
          onClose={() => setDialog(null)}
          onChanged={async employee => {
            setDialog(null);
            await refresh();
            setRevealed(prev => new Set(prev).add(employee.id));
          }}
        />
      )}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-[#0F2A5F] mb-4">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function CreateDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (e: accounting.Employee) => void }) {
  const [form, setForm] = useState({ firstName: 'Contabilidad', lastName: '', email: DEFAULT_EMAIL, phone: '', password: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onCreated(await accounting.createEmployee(form));
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal title="Nuevo empleado" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelClass}>Nombre</label><input required value={form.firstName} onChange={set('firstName')} className={inputClass} /></div>
          <div><label className={labelClass}>Apellido</label><input value={form.lastName} onChange={set('lastName')} className={inputClass} /></div>
        </div>
        <div><label className={labelClass}>Correo (usuario)</label><input required type="email" value={form.email} onChange={set('email')} className={inputClass} /></div>
        <div><label className={labelClass}>Teléfono (opcional)</label><input value={form.phone} onChange={set('phone')} className={inputClass} /></div>
        <div>
          <label className={labelClass}>Contraseña</label>
          <input value={form.password} onChange={set('password')} placeholder="Déjala vacía para generar una automática" className={`${inputClass} font-mono`} />
        </div>
        <p className="text-xs text-gray-400">Rol asignado: <strong>Contabilidad</strong> (solo accede al módulo de cuentas de cobro).</p>
        {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="text-sm text-gray-500 px-4 py-2">Cancelar</button>
          <button disabled={saving} className="bg-[#0F2A5F] text-white text-sm font-bold rounded-lg px-5 py-2 disabled:opacity-40">
            {saving ? 'Creando…' : 'Crear empleado'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function PasswordDialog({ employee, onClose, onChanged }: { employee: accounting.Employee; onClose: () => void; onChanged: (e: accounting.Employee) => void }) {
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onChanged(await accounting.setEmployeePassword(employee.id, password));
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal title="Cambiar contraseña" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-gray-500">{employee.email}</p>
        <div>
          <label className={labelClass}>Nueva contraseña</label>
          <input value={password} onChange={e => setPassword(e.target.value)} placeholder="Vacía = generar una automática" className={`${inputClass} font-mono`} />
        </div>
        {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="text-sm text-gray-500 px-4 py-2">Cancelar</button>
          <button disabled={saving} className="bg-[#0F2A5F] text-white text-sm font-bold rounded-lg px-5 py-2 disabled:opacity-40">
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EditDialog({ employee, onClose, onSaved }: { employee: accounting.Employee; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ firstName: employee.firstName, lastName: employee.lastName, email: employee.email, phone: employee.phone });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await accounting.updateEmployee(employee.id, form);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal title="Editar usuario" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {([['firstName', 'Nombre'], ['lastName', 'Apellido'], ['email', 'Correo (usuario)'], ['phone', 'Teléfono']] as const).map(([key, name]) => (
          <div key={key}>
            <label className={labelClass}>{name}</label>
            <input required={key === 'firstName' || key === 'email'} type={key === 'email' ? 'email' : 'text'} value={form[key]}
              onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} className={inputClass} />
          </div>
        ))}
        {error && <p className="bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-500">Cancelar</button>
          <button disabled={saving} className="rounded-lg bg-[#0F2A5F] px-5 py-2 text-sm font-bold text-white disabled:opacity-40">{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}
