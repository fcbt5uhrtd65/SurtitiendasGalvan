import { PageHeader, card } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { Alert, Empty, useLoad } from './ui';

export default function OrgChart() {
  const { value, loading, error } = useLoad(hr.listEmployees, [] as hr.Employee[]);
  const people = value.filter(e => e.status !== 'RETIRADO');
  const ids = new Set(people.map(e => e.id));
  // Cada persona cuelga de su primer jefe vigente.
  const parentOf = (e: hr.Employee) => e.bosses.find(id => ids.has(id));
  const shown = new Set<string>();

  const node = (e: hr.Employee): React.ReactNode => {
    if (shown.has(e.id)) return null; // evita ciclos
    shown.add(e.id);
    const reports = people.filter(p => parentOf(p) === e.id);
    return (
      <li key={e.id}>
        <div className="mb-2 inline-flex min-w-[220px] items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EEF1F8] text-xs font-semibold text-[#0F2A5F]">{e.first_name[0]}{e.last_name[0]}</span>
          <span>
            <span className="block text-sm font-semibold text-gray-900">{e.first_name} {e.last_name}</span>
            <span className="block text-xs text-gray-500">{e.position || 'Sin cargo'}{reports.length ? ` · ${reports.length} a cargo` : ''}</span>
          </span>
        </div>
        {reports.length > 0 && <ul className="ml-4 border-l-2 border-gray-200 pl-5">{reports.map(node)}</ul>}
      </li>
    );
  };

  const roots = people.filter(e => !parentOf(e)).map(node);
  const loops = people.filter(e => !shown.has(e.id)).map(node);

  return (
    <>
      <PageHeader title="Organigrama" subtitle="Se arma con los jefes inmediatos de cada expediente" />
      <Alert text={error} />
      <div className={`${card} overflow-x-auto p-5`}>
        {!loading && !people.length ? <Empty>Registra empleados para ver la jerarquía.</Empty> : <ul>{roots}{loops}</ul>}
      </div>
    </>
  );
}
