import { useEffect, useState } from 'react';
import { btnPrimary, btnSecondary } from '../../components/admin';
import { ApiError } from '../../services/http';
import * as sales from '../../services/sales.service';

const input = 'mt-1 w-full border border-gray-200 bg-white px-2.5 py-1.5 text-sm normal-case tracking-normal text-gray-900';
const label = 'block text-[10px] uppercase tracking-wide text-gray-500';
const COMPANY = [['company_name', 'Empresa'], ['company_id_number', 'NIT'], ['company_phone', 'Teléfono de la empresa'], ['business_type', 'Tipo de negocio']] as const;
const NO_CONTACT = { name: '', relationship: '', phone: '' };

/** Datos comerciales del cliente: compra al por mayor, empresa, segmentos, notas y contactos. */
export default function CustomerCrm({ id }: { id: string }) {
  const [profile, setProfile] = useState<sales.CustomerProfile | null>(null);
  const [segments, setSegments] = useState<sales.Segment[]>([]);
  const [contacts, setContacts] = useState<sales.Contact[]>([]);
  const [contact, setContact] = useState(NO_CONTACT);
  const [message, setMessage] = useState('');

  const fail = (e: unknown) => setMessage(e instanceof ApiError ? e.message : 'No se pudo guardar.');
  const loadContacts = () => sales.listContacts(id).then(setContacts).catch(fail);
  useEffect(() => {
    sales.getProfile(id).then(setProfile).catch(fail);
    sales.listSegments().then(setSegments).catch(() => {});
    loadContacts();
  }, [id]);

  if (!profile) return <p className="p-4 text-xs text-gray-400">{message || 'Cargando…'}</p>;
  const set = (changes: Partial<sales.CustomerProfile>) => setProfile({ ...profile, ...changes });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    try {
      const { purchase_mode, company_name, company_id_number, company_phone, business_type, notes, segments } = profile;
      setProfile(await sales.saveProfile(id, { purchase_mode, company_name, company_id_number, company_phone, business_type, notes, segments }));
      setMessage('Guardado.');
    } catch (e) { fail(e); }
  };

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await sales.createContact({ customer: id, ...contact });
      setContact(NO_CONTACT);
      await loadContacts();
    } catch (e) { fail(e); }
  };

  return (
    <div className="border-b border-gray-100 p-4">
      <form onSubmit={save} className="space-y-2">
        <label className={label}>Modo de compra
          <select value={profile.purchase_mode} onChange={e => set({ purchase_mode: e.target.value as 'DETAL' | 'MAYORISTA' })} className={input}>
            <option value="DETAL">Al detal</option>
            <option value="MAYORISTA">Mayorista</option>
          </select>
        </label>
        {profile.purchase_mode === 'MAYORISTA' && (
          <>
            {profile.wholesale_code && <p className="text-xs text-gray-600">Código mayorista: <strong>{profile.wholesale_code}</strong></p>}
            {COMPANY.map(([key, name]) => (
              <label key={key} className={label}>{name}
                <input value={profile[key] ?? ''} onChange={e => set({ [key]: e.target.value })} className={input} />
              </label>
            ))}
          </>
        )}
        {segments.length > 0 && (
          <fieldset>
            <legend className={label}>Segmentos</legend>
            {segments.map(s => (
              <label key={s.id} className="mr-3 inline-flex items-center gap-1.5 text-xs text-gray-700">
                <input type="checkbox" checked={profile.segments?.includes(s.id) ?? false}
                  onChange={e => set({ segments: e.target.checked ? [...(profile.segments ?? []), s.id] : (profile.segments ?? []).filter(x => x !== s.id) })} />
                {s.name}
              </label>
            ))}
          </fieldset>
        )}
        <label className={label}>Notas internas
          <textarea rows={3} value={profile.notes ?? ''} onChange={e => set({ notes: e.target.value })} className={input} />
        </label>
        <button className={btnPrimary}>Guardar</button>
        {message && <p role="status" className="text-xs text-gray-600">{message}</p>}
      </form>

      <p className="mb-2 mt-4 text-[10px] uppercase tracking-wide text-gray-500">Contactos</p>
      {contacts.map(c => (
        <div key={c.id} className="flex items-center justify-between gap-2 border-b border-gray-100 py-1.5 text-xs">
          <span>{c.name}{c.relationship && ` (${c.relationship})`}{c.phone && ` · ${c.phone}`}</span>
          <button type="button" onClick={() => window.confirm(`¿Eliminar a ${c.name}?`) && sales.deleteContact(c.id).then(loadContacts).catch(fail)} className="font-semibold text-red-600">Quitar</button>
        </div>
      ))}
      <form onSubmit={addContact} className="mt-2 space-y-1.5">
        {([['name', 'Nombre'], ['relationship', 'Relación'], ['phone', 'Teléfono']] as const).map(([key, name]) => (
          <input key={key} required={key === 'name'} placeholder={name} aria-label={`${name} del contacto`} value={contact[key]} onChange={e => setContact({ ...contact, [key]: e.target.value })} className={input} />
        ))}
        <button className={btnSecondary}>Agregar contacto</button>
      </form>
    </div>
  );
}
