import { useEffect, useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card, usePdfPreview } from '../../components/admin';
import * as emergency from '../../services/emergency.service';
import { ApiError } from '../../services/http';
import { buildEmergencyList } from '../../utils/emergencyPdf';

const PER_PAGE = 25;
const field = 'h-11 rounded-xl px-3 text-sm outline-none';
const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'No se pudo cargar la lista.');
const Phone = ({ value }: { value: string }) =>
  value ? <a href={`tel:${value.replace(/[^\d+]/g, '')}`} className="block font-semibold text-navy">{value}</a> : null;

export default function Emergency() {
  const [filters, setFilters] = useState<emergency.EmergencyFilters>({ q: '', sede: '', area: '', missing: false });
  const [data, setData] = useState<emergency.EmergencyList | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const { open, viewer } = usePdfPreview();

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => emergency.listContacts(filters)
      .then(result => { if (current) { setData(result); setError(''); } })
      .catch(e => { if (current) setError(errorText(e)); }), 250);
    return () => { current = false; clearTimeout(timer); };
  }, [filters]);

  const set = (patch: Partial<emergency.EmergencyFilters>) => { setFilters(f => ({ ...f, ...patch })); setPage(1); };
  const rows = data?.rows ?? [];
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));

  const excel = async () => {
    try {
      const url = URL.createObjectURL(await emergency.contactsExcel(filters));
      Object.assign(document.createElement('a'), { href: url, download: 'contactos-de-emergencia.xlsx' }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setError(errorText(e)); }
  };

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <PageHeader title="Contactos de emergencia" subtitle="A quién llamar si le pasa algo a alguien del equipo. Los datos se cambian en el expediente de cada empleado.">
        <button className={btnSecondary} disabled={!rows.length} onClick={excel}>Excel</button>
        <button className={btnPrimary} disabled={!rows.length} onClick={() => open(() => buildEmergencyList(rows))}>PDF para imprimir</button>
      </PageHeader>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {data && data.missing > 0 && (
        <button type="button" aria-pressed={filters.missing} onClick={() => set({ missing: !filters.missing })}
          className="mb-4 block w-full rounded-xl bg-[#fdf0c4] px-4 py-3 text-left text-sm font-semibold text-[#6b4b00]">
          {data.missing} de {data.total} no tienen un contacto completo. {filters.missing ? 'Ver a todos' : 'Ver quiénes son'}
        </button>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <input type="search" aria-label="Buscar" placeholder="Buscar por nombre, teléfono, EPS…" value={filters.q} onChange={e => set({ q: e.target.value })} className={`${field} min-w-0 flex-1`} />
        <select aria-label="Sede" value={filters.sede} onChange={e => set({ sede: e.target.value })} className={field}>
          <option value="">Todas las sedes</option>{data?.sedes.map(s => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Área" value={filters.area} onChange={e => set({ area: e.target.value })} className={field}>
          <option value="">Todas las áreas</option>{data?.areas.map(a => <option key={a}>{a}</option>)}
        </select>
      </div>

      {!data && !error && <p className="text-sm text-gray-500">Cargando…</p>}
      {data && !rows.length && <p className={`${card} px-4 py-12 text-center text-sm text-gray-500`}>{data.total ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay empleados registrados.'}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(r => (
          <article key={r.id} className={`${card} p-4 text-sm`}>
            <p className="font-bold text-gray-900">{r.name}</p>
            <p className="text-xs text-gray-500">{[r.position, r.area, r.sede].filter(Boolean).join(' · ') || 'Sin cargo'}{r.status !== 'Activo' && ` · ${r.status}`}</p>
            <p className="mt-1 text-xs text-gray-500">EPS: {r.eps || 'sin registrar'} · ARL: {r.arl || 'sin registrar'}</p>
            <div className={`mt-3 rounded-xl p-3 ${r.missing ? 'bg-[#fdf0c4]' : 'bg-cream'}`}>
              <p className="font-semibold text-ink">{r.contact_name || 'Sin contacto'}{r.contact_relationship && <span className="font-normal text-gray-500"> · {r.contact_relationship}</span>}</p>
              <Phone value={r.contact_phone} />
              <Phone value={r.contact_phone_alt} />
              {r.contact_address && <p className="text-xs text-gray-500">{r.contact_address}</p>}
            </div>
          </article>
        ))}
      </div>
      {pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3 text-sm">
          <button className={btnSecondary} disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
          <span className="text-gray-500">{page} de {pages}</span>
          <button className={btnSecondary} disabled={page === pages} onClick={() => setPage(page + 1)}>Siguiente</button>
        </div>
      )}
      {viewer}
    </div>
  );
}
