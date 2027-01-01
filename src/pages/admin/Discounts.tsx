import { useEffect, useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card } from '../../components/admin';
import { useAdmin } from '../../context/AdminContext';
import { formatPrice } from '../../data/products';
import { ApiError } from '../../services/http';
import * as sales from '../../services/sales.service';

type Values = Record<string, string | boolean>;
interface Field { key: string; label: string; type?: 'text' | 'number' | 'date' | 'checkbox'; options?: [string, string][]; required?: boolean; hint?: string }
interface Row { id: string }

const input = 'mt-1.5 w-full border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-900 outline-none focus:border-[#0F2A5F]';
const message = (e: unknown) => (e instanceof ApiError ? e.message : 'No se pudo guardar. Inténtalo de nuevo.');
const KINDS: [string, string][] = [['percent', 'Porcentaje (%)'], ['amount', 'Valor fijo ($)']];
const off = (kind: string, value: string) => (kind === 'percent' ? `${Number(value)} %` : formatPrice(Number(value)));

/** Lista con crear, editar y eliminar; los campos se describen en `fields`. */
function Crud<T extends Row>({ title, help, fields, load, save, remove, describe, blank }: {
  title: string; help: string; fields: Field[]; blank: Values;
  load: () => Promise<T[]>; save: (id: string | null, body: unknown) => Promise<unknown>; remove: (id: string) => Promise<unknown>;
  describe: (row: T) => { name: string; detail: string; active?: boolean };
}) {
  const [rows, setRows] = useState<T[]>([]);
  const [draft, setDraft] = useState<{ id: string | null; values: Values } | null>(null);
  const [error, setError] = useState('');
  const reload = () => load().then(setRows).catch(e => setError(message(e)));
  useEffect(() => { reload(); }, []);

  const edit = (row: T) => {
    const source = row as unknown as Record<string, unknown>;
    setError('');
    setDraft({ id: row.id, values: Object.fromEntries(fields.map(f => [f.key, f.type === 'checkbox' ? !!source[f.key] : String(source[f.key] ?? '')])) });
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setError('');
    // Los campos vacíos de fecha, número o selección se envían como nulos.
    const body = Object.fromEntries(fields.map(f => {
      const value = draft.values[f.key];
      return [f.key, value === '' && (f.type === 'date' || f.type === 'number' || f.options) ? null : value];
    }));
    try {
      await save(draft.id, body);
      setDraft(null);
      await reload();
    } catch (e) { setError(message(e)); }
  };
  const drop = async (row: T) => {
    if (!window.confirm(`¿Eliminar ${describe(row).name}?`)) return;
    try { await remove(row.id); await reload(); } catch (e) { setError(message(e)); }
  };

  return (
    <section className={`${card} mb-6 p-5`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-gray-900">{title}</h2>
          <p className="text-sm text-gray-500">{help}</p>
        </div>
        <button type="button" onClick={() => { setError(''); setDraft({ id: null, values: { ...blank } }); }} className={btnPrimary}>Nuevo</button>
      </div>
      {error && <p role="alert" className="mb-3 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {draft && (
        <form onSubmit={submit} className="mb-4 grid gap-3 border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(f => f.type === 'checkbox' ? (
            <label key={f.key} className="flex items-center gap-2.5 self-end py-2.5 text-sm text-gray-700">
              <input type="checkbox" checked={!!draft.values[f.key]} onChange={e => setDraft({ ...draft, values: { ...draft.values, [f.key]: e.target.checked } })} />
              {f.label}
            </label>
          ) : (
            <label key={f.key} className="block text-xs font-semibold text-gray-600">{f.label}
              {f.options ? (
                <select required={f.required} value={String(draft.values[f.key])} onChange={e => setDraft({ ...draft, values: { ...draft.values, [f.key]: e.target.value } })} className={input}>
                  <option value="">{f.required ? 'Elegir…' : 'Ninguno'}</option>
                  {f.options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                </select>
              ) : (
                <input type={f.type ?? 'text'} min={f.type === 'number' ? 0 : undefined} required={f.required} value={String(draft.values[f.key])}
                  onChange={e => setDraft({ ...draft, values: { ...draft.values, [f.key]: e.target.value } })} className={input} />
              )}
              {f.hint && <span className="mt-1 block font-normal text-gray-400">{f.hint}</span>}
            </label>
          ))}
          <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
            <button className={btnPrimary}>Guardar</button>
            <button type="button" onClick={() => setDraft(null)} className={btnSecondary}>Cancelar</button>
          </div>
        </form>
      )}
      {rows.length === 0 ? <p className="py-4 text-center text-sm text-gray-400">Todavía no hay nada.</p> : (
        <ul className="divide-y divide-gray-100">
          {rows.map(row => {
            const info = describe(row);
            return (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{info.name}{info.active === false && <span className="ml-2 text-xs text-red-600">Inactivo</span>}</p>
                  <p className="text-xs text-gray-500">{info.detail}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => edit(row)} className={btnSecondary}>Editar</button>
                  <button type="button" onClick={() => drop(row)} className={`${btnSecondary} !text-red-600`}>Eliminar</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Wholesale() {
  const [data, setData] = useState<sales.Wholesale | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => { sales.getWholesale().then(setData).catch(e => setNotice(message(e))); }, []);
  if (!data) return <p className="text-sm text-gray-500">{notice || 'Cargando…'}</p>;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await sales.saveWholesale(data); setNotice('Guardado.'); } catch (e) { setNotice(message(e)); }
  };
  return (
    <form onSubmit={save} className={`${card} mb-6 grid gap-3 p-5 sm:grid-cols-3`}>
      <div className="sm:col-span-3">
        <h2 className="text-base font-bold text-gray-900">Compras al por mayor</h2>
        <p className="text-sm text-gray-500">Se aplica a los clientes marcados como mayoristas.</p>
      </div>
      <label className="block text-xs font-semibold text-gray-600">Compra mínima ($)
        <input type="number" min={0} required value={data.minimum_purchase} onChange={e => setData({ ...data, minimum_purchase: e.target.value })} className={input} />
      </label>
      <label className="block text-xs font-semibold text-gray-600">Descuento (%)
        <input type="number" min={0} max={90} required value={data.discount_percentage} onChange={e => setData({ ...data, discount_percentage: e.target.value })} className={input} />
      </label>
      <label className="flex items-center gap-2.5 self-end py-2.5 text-sm text-gray-700">
        <input type="checkbox" checked={data.is_active} onChange={e => setData({ ...data, is_active: e.target.checked })} /> Activo
      </label>
      <div className="flex items-center gap-3 sm:col-span-3">
        <button className={btnPrimary}>Guardar</button>
        {notice && <span role="status" className="text-sm text-gray-600">{notice}</span>}
      </div>
    </form>
  );
}

const REFERRAL_STATUS: [string, string][] = [['PENDIENTE', 'Pendiente'], ['VALIDADO', 'Validada'], ['RECOMPENSADO', 'Premiada'], ['RECHAZADO', 'Rechazada']];

function Referrals() {
  const [rows, setRows] = useState<sales.ReferralRow[]>([]);
  const [error, setError] = useState('');
  const reload = () => sales.listReferrals().then(setRows).catch(e => setError(message(e)));
  useEffect(() => { reload(); }, []);
  return (
    <section className={`${card} p-5`}>
      <h2 className="mb-3 text-base font-bold text-gray-900">Recomendaciones entre clientes</h2>
      {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
      {rows.length === 0 ? <p className="py-4 text-center text-sm text-gray-400">Ningún cliente ha usado un código todavía.</p> : rows.map(r => (
        <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 py-3 text-sm">
          <span><strong>{r.referrer_name}</strong> recomendó a <strong>{r.referred_name}</strong></span>
          <select aria-label="Estado de la recomendación" value={r.status} onChange={e => sales.setReferralStatus(r.id, e.target.value).then(reload).catch(x => setError(message(x)))} className="border border-gray-200 bg-white px-2 py-1.5">
            {REFERRAL_STATUS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
        </div>
      ))}
    </section>
  );
}

const TABS = ['Códigos', 'Promociones', 'Mayoristas', 'Transportadoras', 'Clientes'] as const;

export default function AdminDiscounts() {
  const { products, categories } = useAdmin();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Códigos');
  const [sellers, setSellers] = useState<[string, string][]>([]);
  useEffect(() => { sales.listSellers().then(list => setSellers(list.map(e => [e.id, `${e.first_name} ${e.last_name}`]))).catch(() => {}); }, []);
  const targets: [string, string][] = [
    ...categories.map(c => [c.slug, `Categoría: ${c.name}`] as [string, string]),
    ...products.map(p => [p.id, `Producto: ${p.name}`] as [string, string]),
  ];
  const targetName = (id: string) => targets.find(t => t[0] === id)?.[1] ?? id;

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader title="Descuentos y ventas" subtitle="Códigos, promociones con fecha, mayoristas, transportadoras y clientes." />
      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-gray-200">
        {TABS.map(t => (
          <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === t ? 'border-[#0F2A5F] text-[#0F2A5F]' : 'border-transparent text-gray-500'}`}>{t}</button>
        ))}
      </div>

      {tab === 'Códigos' && (
        <Crud<sales.DiscountCode> key="codes" title="Códigos de descuento" help="El cliente lo escribe al pagar. Puede asignarse a un vendedor."
          load={sales.listCodes} save={sales.saveCode} remove={sales.deleteCode}
          blank={{ code: '', name: '', seller: '', discount_type: 'percent', discount_value: '10', min_order_amount: '0', starts_at: '', ends_at: '', max_uses: '', is_active: true }}
          fields={[
            { key: 'code', label: 'Código', required: true }, { key: 'name', label: 'Nombre', required: true },
            { key: 'seller', label: 'Vendedor', options: sellers },
            { key: 'discount_type', label: 'Tipo', options: KINDS, required: true },
            { key: 'discount_value', label: 'Valor', type: 'number', required: true },
            { key: 'min_order_amount', label: 'Compra mínima ($)', type: 'number', required: true },
            { key: 'starts_at', label: 'Desde', type: 'date' }, { key: 'ends_at', label: 'Hasta', type: 'date' },
            { key: 'max_uses', label: 'Usos máximos', type: 'number', hint: 'Vacío: sin límite' },
            { key: 'is_active', label: 'Activo', type: 'checkbox' },
          ]}
          describe={c => ({ name: `${c.code} · ${off(c.discount_type, c.discount_value)}`, active: c.is_active,
            detail: `${c.name}${c.seller_name ? ` · ${c.seller_name}` : ''} · ${c.uses_count}${c.max_uses ? ` de ${c.max_uses}` : ''} usos · ${formatPrice(Number(c.sales_total))} vendidos` })} />
      )}
      {tab === 'Promociones' && (
        <Crud<sales.Promotion> key="promos" title="Promociones con fecha" help="Se activan y se quitan solas en las fechas que elijas."
          load={sales.listPromotions} remove={sales.deletePromotion}
          // El alcance sale de lo elegido: una categoría o un producto.
          save={(id, body) => {
            const data = body as { target: string };
            return sales.savePromotion(id, { ...data, scope: categories.some(c => c.slug === data.target) ? 'category' : 'product' });
          }}
          blank={{ name: '', target: '', discount_type: 'percent', discount_value: '10', starts_at: '', ends_at: '', priority: '1', is_active: true }}
          fields={[
            { key: 'name', label: 'Nombre', required: true },
            { key: 'target', label: 'Se aplica a', options: targets, required: true },
            { key: 'discount_type', label: 'Tipo', options: KINDS, required: true },
            { key: 'discount_value', label: 'Valor', type: 'number', required: true },
            { key: 'starts_at', label: 'Desde', type: 'date', required: true }, { key: 'ends_at', label: 'Hasta', type: 'date', required: true },
            { key: 'priority', label: 'Prioridad', type: 'number', required: true },
            { key: 'is_active', label: 'Activa', type: 'checkbox' },
          ]}
          describe={p => ({ name: `${p.name} · ${off(p.discount_type, p.discount_value)}`, active: p.is_active,
            detail: `${targetName(p.target)} · ${p.starts_at} a ${p.ends_at}${p.applied ? ' · Aplicada ahora' : ''}` })} />
      )}
      {tab === 'Mayoristas' && <Wholesale />}
      {tab === 'Transportadoras' && (
        <Crud<sales.Carrier> key="carriers" title="Transportadoras" help="Las que puedes elegir al crear la guía de un pedido."
          load={sales.listCarriers} save={sales.saveCarrier} remove={sales.deleteCarrier}
          blank={{ code: '', name: '', website: '', tracking_url_template: '', is_active: true }}
          fields={[
            { key: 'code', label: 'Código', required: true }, { key: 'name', label: 'Nombre', required: true },
            { key: 'website', label: 'Sitio web' },
            { key: 'tracking_url_template', label: 'Enlace de rastreo', hint: 'Escribe {guia} donde va el número' },
            { key: 'is_active', label: 'Activa', type: 'checkbox' },
          ]}
          describe={c => ({ name: c.name, active: c.is_active, detail: c.tracking_url_template || c.website || 'Sin enlace de rastreo' })} />
      )}
      {tab === 'Clientes' && (
        <>
          <Crud<sales.Segment> key="segments" title="Segmentos" help="Grupos para clasificar clientes (colegios, oficinas…)."
            load={sales.listSegments} save={sales.saveSegment} remove={sales.deleteSegment}
            blank={{ name: '', description: '' }}
            fields={[{ key: 'name', label: 'Nombre', required: true }, { key: 'description', label: 'Descripción' }]}
            describe={s => ({ name: s.name, detail: s.description || 'Sin descripción' })} />
          <Referrals />
        </>
      )}
    </div>
  );
}
