import { useState } from 'react';
import { PageHeader, btnSecondary, card } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { REQUEST_TYPES } from './fields';
import { Alert, Empty, useLoad } from './ui';

const load = async () => {
  const year = new Date().getFullYear();
  const [requests, employees, holidays] = await Promise.all([hr.listRequests(), hr.listEmployees(),
    Promise.all([year - 1, year, year + 1].map(hr.listHolidays)).then(all => all.flat())]);
  return { requests, employees: employees.filter(e => e.status !== 'RETIRADO'), holidays };
};
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const TONE = { birthday: 'bg-red-50 text-red-700', request: 'bg-blue-50 text-blue-700', contract: 'bg-amber-50 text-amber-800', holiday: 'bg-emerald-50 text-emerald-800' };

export default function Calendar() {
  const { value: { requests, employees, holidays }, error } = useLoad(load, { requests: [] as hr.HrRequest[], employees: [] as hr.Employee[], holidays: [] as { date: string; name: string }[] });
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const y = month.getFullYear(), m = month.getMonth();
  const offset = (month.getDay() + 6) % 7;
  const total = new Date(y, m + 1, 0).getDate();

  const events = (day: number) => {
    const date = iso(y, m, day);
    const list: { tone: keyof typeof TONE; text: string }[] = [];
    const holiday = holidays.find(h => h.date === date);
    if (holiday) list.push({ tone: 'holiday', text: holiday.name });
    employees.forEach(e => {
      const name = `${e.first_name} ${e.last_name.split(' ')[0]}`;
      if (e.birth_date?.slice(5) === date.slice(5)) list.push({ tone: 'birthday', text: `Cumple ${name}` });
      if (e.end_date === date) list.push({ tone: 'contract', text: `Fin de contrato: ${name}` });
    });
    requests.filter(r => r.status === 'APROBADA').forEach(r => {
      const inRange = r.date_from && date >= r.date_from && date <= (r.date_to || r.date_from);
      const shift = r.details.shifts?.some(s => s.date === date);
      if (inRange || shift) list.push({ tone: 'request', text: `${REQUEST_TYPES[r.type]}: ${r.employee_name}` });
    });
    return list;
  };

  const days = Array.from({ length: total }, (_, i) => ({ day: i + 1, list: events(i + 1) }));
  const move = (step: number) => setMonth(new Date(y, m + step, 1));

  return (
    <>
      <PageHeader title="Calendario" subtitle="Festivos, novedades aprobadas, cumpleaños y fines de contrato">
        <button onClick={() => move(-1)} aria-label="Mes anterior" className={btnSecondary}>‹</button>
        <span className="min-w-[150px] text-center text-sm font-semibold capitalize text-gray-900">{month.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })}</span>
        <button onClick={() => move(1)} aria-label="Mes siguiente" className={btnSecondary}>›</button>
      </PageHeader>
      <Alert text={error} />
      <div className={`${card} hidden overflow-hidden md:block`}>
        <div className="grid grid-cols-7 bg-gray-50 text-center text-xs font-semibold text-gray-500">
          {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => <div key={d} className="py-2">{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: offset }, (_, i) => <div key={`x${i}`} className="border-t border-gray-100" />)}
          {days.map(({ day, list }) => (
            <div key={day} className="min-h-[92px] border-l border-t border-gray-100 p-1.5">
              <span className={`text-xs ${iso(y, m, day) === new Date().toLocaleDateString('en-CA') ? 'rounded-full bg-[#0F2A5F] px-1.5 py-0.5 font-semibold text-white' : 'text-gray-500'}`}>{day}</span>
              {list.slice(0, 3).map((e, i) => <p key={i} title={e.text} className={`mt-1 truncate rounded px-1.5 py-0.5 text-[11px] ${TONE[e.tone]}`}>{e.text}</p>)}
              {list.length > 3 && <p className="mt-0.5 text-[11px] text-gray-500">+{list.length - 3} más</p>}
            </div>
          ))}
        </div>
      </div>
      <div className={`${card} md:hidden`}>
        {!days.some(d => d.list.length) && <Empty>Sin novedades este mes.</Empty>}
        {days.filter(d => d.list.length).map(({ day, list }) => (
          <div key={day} className="flex gap-3 border-b border-gray-100 px-4 py-3">
            <span className="w-7 text-lg font-semibold text-gray-900">{day}</span>
            <div className="flex-1 space-y-1">{list.map((e, i) => <p key={i} className={`rounded px-2 py-1 text-xs ${TONE[e.tone]}`}>{e.text}</p>)}</div>
          </div>
        ))}
      </div>
    </>
  );
}
