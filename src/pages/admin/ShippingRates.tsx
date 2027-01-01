import { useEffect, useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card } from '../../components/admin';
import { DEPARTMENTS } from '../../data/colombia';
import Combobox from '../../components/Combobox';
import QuoteTester from './QuoteTester';
import { useMunicipios } from '../../components/DestinationFields';
import { formatPrice } from '../../data/products';
import { ApiError } from '../../services/http';
import { deleteZone, getShippingInfo, saveShippingSettings, saveZone, type ShippingInfo, type ShippingZone } from '../../services/shipping.service';

const input = 'w-full border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F2A5F]';
const label = 'mb-1.5 block text-xs font-semibold text-gray-600';
const message = (e: unknown) => (e instanceof ApiError ? e.message : 'No se pudo guardar. Inténtalo de nuevo.');

interface Draft {
  id?: string; isDefault: boolean; department: string; city: string; cost: string; freeFrom: string;
  minDays: string; maxDays: string; cashOnDelivery: boolean; isActive: boolean; requiresQuote: boolean;
}

const toDraft = (z?: ShippingZone): Draft => ({
  id: z?.id, isDefault: !!z && !z.department,
  department: z?.department ?? '', city: z?.city ?? '',
  cost: z ? String(z.cost) : '', freeFrom: z?.freeFrom != null ? String(z.freeFrom) : '',
  minDays: String(z?.minDays ?? 1), maxDays: String(z?.maxDays ?? 3),
  cashOnDelivery: z?.cashOnDelivery ?? true, isActive: z?.isActive ?? true, requiresQuote: z?.requiresQuote ?? false,
});

const placeName = (z: ShippingZone) => (!z.department ? 'Resto del país' : z.city || z.department);
const placeDetail = (z: ShippingZone) => (!z.department ? 'Todo lugar sin tarifa propia' : z.city ? z.department : 'Todo el departamento');
const daysText = (z: ShippingZone) =>
  z.maxDays === 0 ? 'Mismo día' : z.minDays === 1 && z.maxDays === 1 ? '1 día hábil' : `${z.minDays === z.maxDays ? z.maxDays : `${z.minDays} a ${z.maxDays}`} días hábiles`;

export default function ShippingRates() {
  const [info, setInfo] = useState<ShippingInfo | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pickup, setPickup] = useState({ enabled: true, note: '' });
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const municipios = useMunicipios(draft?.department ?? '');

  const load = () => getShippingInfo()
    .then(data => { setInfo(data); setPickup({ enabled: data.pickupEnabled, note: data.pickupNote }); })
    .catch(e => setError(message(e)));
  useEffect(() => { load(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.isDefault && !draft.department) { setFormError('Elige el departamento.'); return; }
    if (!draft.requiresQuote && draft.cost.trim() === '') { setFormError('Escribe el costo del envío (0 si es gratis).'); return; }
    setBusy(true);
    setFormError('');
    try {
      await saveZone({
        id: draft.id, department: draft.department, city: draft.city,
        cost: Number(draft.cost), freeFrom: draft.freeFrom.trim() === '' ? null : Number(draft.freeFrom),
        minDays: Number(draft.minDays), maxDays: Number(draft.maxDays),
        cashOnDelivery: draft.cashOnDelivery, isActive: draft.isActive, requiresQuote: draft.requiresQuote,
      });
      await load();
      setDraft(null);
      setNotice('Tarifa guardada. Los clientes ya la ven.');
    } catch (e) {
      setFormError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (zone: ShippingZone) => {
    if (!confirm(`¿Eliminar la tarifa de ${placeName(zone)}? Pasará a usar la tarifa general.`)) return;
    setError('');
    try { await deleteZone(zone.id); await load(); } catch (e) { setError(message(e)); }
  };

  const savePickup = async () => {
    setError(''); setNotice('');
    try {
      await saveShippingSettings(pickup.enabled, pickup.note.trim() || 'Listo en 2 horas hábiles');
      await load();
      setNotice('Recogida en tienda actualizada.');
    } catch (e) { setError(message(e)); }
  };

  const set = (patch: Partial<Draft>) => setDraft(d => (d ? { ...d, ...patch } : d));
  const zones = info?.zones ?? [];

  return (
    <div>
      <PageHeader title="Tarifas por lugar" subtitle="Cuánto cuesta y cuánto tarda según el lugar. Se aplica la tarifa más específica: ciudad, departamento y por último el resto del país.">
        <button className={btnPrimary} onClick={() => { setFormError(''); setNotice(''); setDraft(toDraft()); }}>Agregar lugar</button>
      </PageHeader>

      {error && <p role="alert" className="mb-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{notice}</p>}
      {!info && !error && <p className="text-sm text-gray-500">Cargando tarifas…</p>}

      <ul className={`${card} mb-5 px-5`}>
        {zones.map(zone => (
          <li key={zone.id} className="grid grid-cols-2 items-center gap-3 py-4 md:grid-cols-[2fr_1fr_1.3fr_1.2fr_auto]">
            <div>
              <p className="text-sm font-semibold text-gray-900">{placeName(zone)}</p>
              <p className="text-xs text-gray-500">{placeDetail(zone)}</p>
              {!zone.isActive && <p className="mt-1 text-xs font-semibold text-red-600">No se hacen envíos</p>}
            </div>
            <p className="text-right text-base font-bold text-gray-900 md:text-left">{zone.cost === 0 ? 'Gratis' : formatPrice(zone.cost)}</p>
            <p className="text-sm text-gray-600">{zone.freeFrom != null ? <>Gratis desde <span className="font-semibold text-green-700">{formatPrice(zone.freeFrom)}</span></> : 'Sin envío gratis'}</p>
            <p className="text-sm text-gray-600">{daysText(zone)}<span className="block text-xs text-gray-400">{zone.requiresQuote ? 'Se cotiza' : zone.cashOnDelivery ? 'Acepta contra entrega' : 'Sin contra entrega'}</span></p>
            <div className="col-span-2 flex gap-2 md:col-span-1 md:justify-end">
              <button className={btnSecondary} onClick={() => { setFormError(''); setNotice(''); setDraft(toDraft(zone)); }}>Editar</button>
              {zone.department && <button className={btnSecondary} onClick={() => remove(zone)}>Eliminar</button>}
            </div>
          </li>
        ))}
      </ul>

      <div className="grid items-start gap-5 lg:grid-cols-2">
      <QuoteTester />
      <section className={`${card} p-5`}>
        <h2 className="mb-4">Recoger en tienda</h2>
        <label className="mb-4 flex items-center gap-2.5 text-sm text-gray-700">
          <input type="checkbox" checked={pickup.enabled} onChange={e => setPickup(p => ({ ...p, enabled: e.target.checked }))} />
          Permitir que el cliente recoja su pedido
        </label>
        <label className="mb-4 block">
          <span className={label}>Mensaje para el cliente</span>
          <input className={input} maxLength={120} value={pickup.note} onChange={e => setPickup(p => ({ ...p, note: e.target.value }))} />
        </label>
        <button className={btnPrimary} onClick={savePickup} disabled={!info}>Guardar</button>
      </section>
      </div>

      {draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 p-3" role="dialog" aria-modal="true" aria-label="Tarifa de envío">
          <form onSubmit={submit} className="max-h-full w-full max-w-lg overflow-y-auto bg-white p-6">
            <h2 className="mb-5">{draft.isDefault ? 'Resto del país' : draft.id ? 'Editar tarifa' : 'Nuevo lugar'}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {!draft.isDefault && (
                <>
                  <Combobox label="Departamento" value={draft.department} options={DEPARTMENTS}
                    onChange={department => department !== draft.department && set({ department, city: '' })} />
                  <Combobox label="Municipio" value={draft.city} options={municipios} disabled={!draft.department}
                    emptyOption="Todo el departamento" placeholder="Todo el departamento"
                    onChange={city => set({ city })} />
                </>
              )}
              <label className="block">
                <span className={label}>Costo del envío</span>
                <input className={input} type="number" min="0" step="1" inputMode="numeric" value={draft.cost} onChange={e => set({ cost: e.target.value })} />
              </label>
              <label className="block">
                <span className={label}>Gratis desde (vacío = nunca)</span>
                <input className={input} type="number" min="0" step="1" inputMode="numeric" value={draft.freeFrom} onChange={e => set({ freeFrom: e.target.value })} />
              </label>
              <label className="block">
                <span className={label}>Días hábiles, mínimo</span>
                <input className={input} type="number" min="0" max="60" required value={draft.minDays} onChange={e => set({ minDays: e.target.value })} />
              </label>
              <label className="block">
                <span className={label}>Días hábiles, máximo (0 = mismo día)</span>
                <input className={input} type="number" min="0" max="60" required value={draft.maxDays} onChange={e => set({ maxDays: e.target.value })} />
              </label>
            </div>
            <label className="flex items-center gap-2.5 text-sm text-gray-700">
              <input type="checkbox" checked={draft.requiresQuote} onChange={e => setDraft({ ...draft, requiresQuote: e.target.checked })} />
              El envío se cotiza aparte (el costo se define en cada pedido)
            </label>
            <label className="mt-4 flex items-center gap-2.5 text-sm text-gray-700">
              <input type="checkbox" checked={draft.cashOnDelivery} onChange={e => set({ cashOnDelivery: e.target.checked })} />
              Permitir pago contra entrega
            </label>
            <label className="mt-3 flex items-center gap-2.5 text-sm text-gray-700">
              <input type="checkbox" checked={draft.isActive} onChange={e => set({ isActive: e.target.checked })} />
              Hacemos envíos a este lugar
            </label>
            {formError && <p role="alert" className="mt-4 text-sm text-red-600">{formError}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className={btnSecondary} onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className={btnPrimary} disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
