import { localDate } from '../../../utils/date';
import { useMemo, useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card, usePdfPreview } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { buildCertificate, buildCredentials, buildProfile } from '../../../utils/hrPdf';
import EmployeeModal from './EmployeeModal';
import { CONTRACTS, STATUS_LABELS, type Lists } from './fields';
import { Alert, Chip, Empty, errorText, input, shortDate, useLoad } from './ui';

const load = async () => {
  const [employees, sedes, options, settings] = await Promise.all([hr.listEmployees(), hr.listSedes(), hr.listOptions(), hr.listFieldSettings()]);
  return { employees, sedes, options, settings };
};

const fullName = (e: hr.Employee) => `${e.first_name} ${e.last_name}`;
const soon = (date: string | null) => {
  if (!date) return false;
  const days = (new Date(`${date}T00:00:00`).getTime() - Date.now()) / 86_400_000;
  return days >= -1 && days <= 30;
};

/** Excel abre CSV con ";" y BOM. Se antepone ' a las celdas que parecen fórmulas. */
function downloadCsv(name: string, rows: (string | number)[][]) {
  const cell = (value: string | number) => {
    const s = String(value ?? '');
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const url = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

export default function HrEmployees() {
  const { value: { employees, sedes, options, settings }, loading, error, setError, reload } = useLoad(load, { employees: [] as hr.Employee[], sedes: [] as hr.Sede[], options: [] as hr.Option[], settings: [] as hr.FieldSetting[] });
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({ area: '', position: '', sede: '', status: 'vigentes', record: '', contract: '' });
  const [sort, setSort] = useState<'name' | 'position' | 'completion'>('name');
  const [open, setOpen] = useState<{ id: string | null; edit: boolean } | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const { open: openPdf, viewer } = usePdfPreview();

  const names = (kind: hr.Option['kind']) => options.filter(o => o.kind === kind).map(o => o.name);
  const lists: Lists = { areas: names('AREA'), positions: names('CARGO'), schedules: names('HORARIO'), sedes: sedes.map(s => [s.id, s.name]), settings };
  const set = (key: keyof typeof filters, value: string) => setFilters(f => ({ ...f, [key]: value }));

  const rows = useMemo(() => employees.filter(e => {
    const text = `${fullName(e)} ${e.doc_number} ${e.code} ${e.position} ${e.area} ${e.sede_name} ${e.email}`.toLowerCase();
    if (query && !text.includes(query.toLowerCase())) return false;
    if (filters.area && e.area !== filters.area) return false;
    if (filters.position && e.position !== filters.position) return false;
    if (filters.sede && e.sede !== filters.sede) return false;
    if (filters.contract && e.contract_type !== filters.contract) return false;
    if (filters.status === 'vigentes' ? e.status === 'RETIRADO' : filters.status && e.status !== filters.status) return false;
    if (filters.record === 'incompletos' && e.completion === 100) return false;
    if (filters.record === 'vencidos' && e.expired_documents === 0) return false;
    if (filters.record === 'porVencer' && !soon(e.end_date)) return false;
    return true;
  }).sort((a, b) => sort === 'completion' ? a.completion - b.completion
    : (sort === 'position' ? a.position.localeCompare(b.position) : 0) || fullName(a).localeCompare(fullName(b))), [employees, query, filters, sort]);

  const active = employees.filter(e => e.status !== 'RETIRADO');
  const stats: [string, number, string][] = [
    ['Personal vigente', active.length, ''],
    ['Expedientes incompletos', active.filter(e => e.completion < 100).length, 'incompletos'],
    ['Con documentos vencidos', active.filter(e => e.expired_documents > 0).length, 'vencidos'],
    ['Contratos que terminan en 30 días', active.filter(e => soon(e.end_date)).length, 'porVencer'],
  ];

  const target = employees.find(e => e.id === menu?.id);
  const run = async (action: () => Promise<unknown>) => {
    try { await action(); } catch (e) { setError(errorText(e)); }
  };

  const credentials = (e: hr.Employee) => {
    if (e.has_account && !window.confirm(`Se creará una clave nueva para ${fullName(e)} y la anterior dejará de servir. ¿Continuar?`)) return;
    run(async () => {
      const access = await hr.createCredentials(e.id);
      await openPdf(() => buildCredentials(fullName(e), access.email, access.password));
      await reload();
    });
  };

  const retire = (e: hr.Employee) => {
    if (!window.confirm(`¿Dar de baja a ${fullName(e)}? Quedará como retirado y se cerrará su acceso al portal.`)) return;
    run(async () => {
      await hr.saveEmployee(e.id, { status: 'RETIRADO', end_date: e.end_date ?? localDate() });
      await reload();
    });
  };

  const actions: [string, (e: hr.Employee) => void][] = [
    ['Ver expediente', e => setOpen({ id: e.id, edit: false })],
    ['Editar', e => setOpen({ id: e.id, edit: true })],
    ['Perfil en PDF', e => openPdf(() => buildProfile(e))],
    ['Certificado laboral', e => openPdf(() => buildCertificate(e, window.confirm('¿Incluir el salario en el certificado?\n\nAceptar = con salario · Cancelar = sin salario')))],
    ['Acceso al portal (PDF)', credentials],
  ];

  const exportUniforms = () => downloadCsv('dotacion.csv', [
    ['Código', 'Empleado', 'Área', 'Cargo', 'Sede', 'Suéter', 'Pantalón', 'Zapato', 'Otro'],
    ...rows.map(e => [e.code, fullName(e), e.area, e.position, e.sede_name, e.data.shirt_size ?? '', e.data.pants_size ?? '', e.data.shoe_size ?? '', e.data.uniform_other ?? '']),
  ]);

  const select = (key: keyof typeof filters, all: string, values: [string, string][]) => (
    <select aria-label={all} value={filters[key]} onChange={e => set(key, e.target.value)} className={input}>
      <option value="">{all}</option>
      {values.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );
  const pairs = (values: string[]) => values.map(v => [v, v] as [string, string]);
  const head = (text: string, key?: typeof sort) => (
    <th>{key ? <button onClick={() => setSort(key)} className="font-semibold">{text}{sort === key ? ' ↓' : ''}</button> : text}</th>
  );

  return (
    <>
      <PageHeader title="Empleados" subtitle="Expedientes, documentos y accesos">
        <button onClick={exportUniforms} disabled={!rows.length} className={btnSecondary}>Excel de dotación</button>
        <button onClick={() => setOpen({ id: null, edit: true })} className={btnPrimary}>+ Nuevo empleado</button>
      </PageHeader>
      <Alert text={error} onClose={() => setError('')} />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([name, value, record]) => (
          <button key={name} onClick={() => set('record', filters.record === record ? '' : record)}
            className={`${card} p-4 text-left ${record && filters.record === record ? 'outline outline-2 outline-[#0F2A5F]' : ''}`}>
            <p className="text-xs text-gray-500">{name}</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">{value}</p>
          </button>
        ))}
      </div>

      <div className={`${card} mb-4 space-y-3 p-4`}>
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nombre, documento, código, cargo, sede o correo…" className={input} />
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          {select('area', 'Todas las áreas', pairs(lists.areas))}
          {select('position', 'Todos los cargos', pairs(lists.positions))}
          {select('sede', 'Todas las sedes', lists.sedes)}
          {select('status', 'Todos los estados', [['vigentes', 'Vigentes'], ...Object.entries(STATUS_LABELS)])}
          {select('contract', 'Todos los contratos', pairs(CONTRACTS))}
        </div>
      </div>

      <p className="mb-2 text-sm text-gray-500"><strong className="text-gray-900">{rows.length}</strong> empleados</p>
      <div className={`${card} overflow-x-auto`}>
        {loading ? <Empty>Cargando…</Empty> : !rows.length ? (
          <Empty>{employees.length ? 'Ningún empleado coincide con los filtros.' : 'Aún no hay empleados. Crea el primero con "Nuevo empleado".'}</Empty>
        ) : (
          <table className="w-full min-w-[760px]">
            <thead><tr>{head('Empleado', 'name')}{head('Cargo / Sede', 'position')}{head('Estado')}{head('Perfil', 'completion')}{head('Documentos')}<th /></tr></thead>
            <tbody>
              {rows.map(e => (
                <tr key={e.id}>
                  <td>
                    <button onClick={() => setOpen({ id: e.id, edit: false })} className="flex items-center gap-3 text-left">
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#EEF1F8] text-xs font-semibold text-[#0F2A5F]">
                        {e.first_name[0]}{e.last_name[0]}
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-gray-900">{fullName(e)}</span>
                        <span className="block text-xs text-gray-500">{e.code} · {e.doc_number}</span>
                      </span>
                    </button>
                  </td>
                  <td>
                    <p className="text-sm text-gray-900">{e.position || 'Sin cargo'}</p>
                    <p className="text-xs text-gray-500">{e.area || 'Sin área'} · {e.sede_name || 'Sin sede'}</p>
                  </td>
                  <td>
                    <Chip tone={e.status === 'ACTIVO' ? 'green' : e.status === 'RETIRADO' ? 'gray' : 'blue'}>{STATUS_LABELS[e.status]}</Chip>
                    {soon(e.end_date) && e.status !== 'RETIRADO' && <p className="mt-1 text-xs text-amber-700">Termina {shortDate(e.end_date)}</p>}
                  </td>
                  <td className="w-40">
                    <p className="text-xs font-semibold text-gray-900">{e.completion}%</p>
                    <div className="mt-1 h-1.5 rounded-full bg-gray-100">
                      <div className={`h-full rounded-full ${e.completion >= 80 ? 'bg-emerald-600' : 'bg-[#0F2A5F]'}`} style={{ width: `${e.completion}%` }} />
                    </div>
                  </td>
                  <td>
                    {e.pending_documents ? <Chip tone="amber">{e.pending_documents} pendientes</Chip> : <Chip tone="green">Completo</Chip>}
                    {e.expired_documents > 0 && <span className="ml-1"><Chip tone="red">{e.expired_documents} vencidos</Chip></span>}
                  </td>
                  <td>
                    <button aria-label={`Acciones de ${fullName(e)}`}
                      onClick={event => {
                        const box = event.currentTarget.getBoundingClientRect();
                        setMenu({ id: e.id, x: Math.max(8, box.right - 208), y: Math.min(box.bottom + 4, window.innerHeight - 260) });
                      }}
                      className="rounded-lg px-2.5 py-1 text-lg leading-none text-gray-500 hover:bg-gray-100">⋮</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {menu && target && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenu(null)} />
          <div className="fixed z-40 w-52 rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-gray-200" style={{ left: menu.x, top: menu.y }} role="menu">
            {actions.map(([name, action]) => (
              <button key={name} role="menuitem" onClick={() => { setMenu(null); action(target); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50">{name}</button>
            ))}
            {target.status !== 'RETIRADO' && (
              <button role="menuitem" onClick={() => { setMenu(null); retire(target); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50">Dar de baja</button>
            )}
          </div>
        </>
      )}

      {open && (open.id === null || employees.some(e => e.id === open.id)) && (
        <EmployeeModal key={open.id ?? 'new'} employee={employees.find(e => e.id === open.id) ?? null} employees={employees} lists={lists}
          startEditing={open.edit} onClose={() => setOpen(null)}
          onSaved={async id => { await reload(); setOpen(o => (o ? { id, edit: false } : o)); }} />
      )}
      {viewer}
    </>
  );
}
