import { useEffect, useState } from 'react';
import * as auth from '../services/auth.service';
import { ApiError } from '../services/http';

const field = 'w-full rounded-md border border-line px-3 py-2.5 text-sm outline-none focus:border-navy disabled:bg-cream disabled:text-stone';
const label = 'mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-stone';
const button = 'rounded-md bg-navy px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-white disabled:opacity-40';

type Notice = { ok: boolean; text: string } | null;
const message = (e: unknown) => (e instanceof ApiError ? e.message : 'No se pudo guardar.');
const Note = ({ notice }: { notice: Notice }) =>
  notice && <p role="alert" className={`px-3 py-2 text-sm ${notice.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{notice.text}</p>;

/** Editar datos personales y contraseña; sirve a clientes y a todo el personal. */
export default function ProfileForm({ onSaved, passwordOnly = false }: { onSaved?: () => void; passwordOnly?: boolean }) {
  const [profile, setProfile] = useState({ firstName: '', lastName: '', phone: '', email: '' });
  const [passwords, setPasswords] = useState({ current: '', next: '', repeat: '' });
  const [profileNotice, setProfileNotice] = useState<Notice>(null);
  const [passwordNotice, setPasswordNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!passwordOnly) auth.getProfile().then(setProfile).catch(e => setProfileNotice({ ok: false, text: message(e) })); }, [passwordOnly]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProfileNotice(null);
    try {
      await auth.updateProfile(profile);
      setProfileNotice({ ok: true, text: 'Datos guardados.' });
      onSaved?.();
    } catch (error) {
      setProfileNotice({ ok: false, text: message(error) });
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.next !== passwords.repeat) { setPasswordNotice({ ok: false, text: 'Las contraseñas nuevas no coinciden.' }); return; }
    setBusy(true);
    setPasswordNotice(null);
    try {
      await auth.changePassword(passwords.current, passwords.next);
      setPasswords({ current: '', next: '', repeat: '' });
      setPasswordNotice({ ok: true, text: 'Tu contraseña se actualizó.' });
    } catch (error) {
      setPasswordNotice({ ok: false, text: message(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!passwordOnly && (
        <form onSubmit={saveProfile} className="space-y-4 border border-line bg-white p-5">
          <h2 className="text-lg text-navy">Mis datos</h2>
          <Note notice={profileNotice} />
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className={label}>Nombre</span><input required value={profile.firstName} onChange={e => setProfile(p => ({ ...p, firstName: e.target.value }))} className={field} /></label>
            <label><span className={label}>Apellido</span><input value={profile.lastName} onChange={e => setProfile(p => ({ ...p, lastName: e.target.value }))} className={field} /></label>
            <label><span className={label}>Teléfono</span><input type="tel" maxLength={20} value={profile.phone} onChange={e => setProfile(p => ({ ...p, phone: e.target.value }))} className={field} /></label>
            <label><span className={label}>Correo (no se cambia)</span><input disabled value={profile.email} className={field} /></label>
          </div>
          <button disabled={busy || !profile.firstName.trim()} className={button}>Guardar datos</button>
        </form>
      )}
      <form onSubmit={savePassword} className="space-y-4 border border-line bg-white p-5">
        <h2 className="text-lg text-navy">Cambiar contraseña</h2>
        <Note notice={passwordNotice} />
        <div className="grid gap-4 sm:grid-cols-3">
          {([['current', 'Actual', 'current-password'], ['next', 'Nueva', 'new-password'], ['repeat', 'Repite la nueva', 'new-password']] as const).map(([key, name, auto]) => (
            <label key={key}><span className={label}>{name}</span><input type="password" required autoComplete={auto} value={passwords[key]} onChange={e => setPasswords(p => ({ ...p, [key]: e.target.value }))} className={field} /></label>
          ))}
        </div>
        <button disabled={busy} className={button}>Cambiar contraseña</button>
      </form>
    </div>
  );
}
