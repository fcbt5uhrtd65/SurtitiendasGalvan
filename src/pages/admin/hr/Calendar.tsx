import { useState } from 'react';
import { useNavigate } from 'react-router';
import { PageHeader, btnPrimary, btnSecondary, card, usePdfPreview } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { buildCalendarList } from '../../../utils/calendarPdf';
import { REQUEST_TYPES } from './fields';
import { Alert, useLoad } from './ui';

const load = async () => {
  const year = new Date().getFullYear();
  const [requests, employees, holidays] = await Promise.all([hr.listRequests(), hr.listEmployees(),
    Promise.all([year - 1, year, year + 1].map(hr.listHolidays)).then(all => all.flat())]);
  return { requests, employees: employees.filter(e => e.status !== 'RETIRADO'), holidays };
};

interface Event { kind: string; label: string; who: string; area: string }

const iso = (date: Date) => date.toLocaleDateString('en-CA');
const first = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const WEEK = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

// Un color por clase de novedad, igual en la cuadrícula, la leyenda y el detalle.
const TONES: Record<string, string> = {
  PERMISO: 'bg-[#fdf0c4] text-[#7a5600]', VACACIONES: 'bg-[#dfe5f5] text-navy', HORAS_EXTRAS: 'bg-[#d6eef5] text-[#0b5d74]',
  INCAPACIDAD: 'bg-[#ffdee4] text-[#a60813]', LICENCIA: 'bg-[#e8dff9] text-[#5b3fa8]', PRESTAMO: 'bg-[#ffe6d1] text-[#9a4a00]',
  CUMPLE: 'bg-[#ffd9ef] text-[#a3156b]', CONTRATO: 'bg-[#172238] text-white', FESTIVO: 'bg-[#d9f0e3] text-[#17663f]',
};
const tone = (kind: string) => TONES[kind] ?? 'bg-gray-100 text-gray-700';
const NAMES: Record<string, string> = { ...REQUEST_TYPES, CUMPLE: 'Cumpleaños', CONTRATO: 'Fin de contrato', FESTIVO: 'Festivo' };

export default function Calendar() {
  const { value: { requests, employees, holidays }, error, loading } = useLoad(load, { requests: [] as hr.HrRequest[], employees: [] as hr.Employee[], holidays: [] as { date: string; name: string }[] });
  const navigate = useNavigate();
  const { open, viewer } = usePdfPreview();
  const today = iso(new Date());
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [view, setView] = useState<'novedades' | 'cumple'>('novedades');
  const [kind, setKind] = useState('');
  const [area, setArea] = useState('');
  const [selected, setSelected] = useState('');
  const y = month.getFullYear(), m = month.getMonth();

  const byId = new Map(employees.map(e => [e.id, e]));
  const short = (name: string) => name.split(' ').slice(0, 2).join(' ');
  const events = (date: string): Event[] => {
    const list: Event[] = [];
    const holiday = holidays.find(h => h.date === date);
    if (holiday && view === 'novedades') list.push({ kind: 'FESTIVO', label: holiday.name, who: '', area: '' });
    employees.forEach(e => {
      const who = `${e.first_name} ${e.last_name}`;
      const base = { who, area: e.area };
      if (view === 'cumple' && e.birth_date?.slice(5) === date.slice(5)) list.push({ ...base, kind: 'CUMPLE', label: short(who) });
      if (view === 'novedades' && e.end_date === date) list.push({ ...base, kind: 'CONTRATO', label: `${short(who)} · Fin de contrato` });
    });
    if (view === 'novedades') {
      requests.filter(r => r.status === 'APROBADA').forEach(r => {
        const inRange = r.date_from && date >= r.date_from && date <= (r.date_to || r.date_from);
        if (inRange || r.details.shifts?.some(s => s.date === date)) {
          list.push({ kind: r.type, label: `${short(r.employee_name)} · ${REQUEST_TYPES[r.type]}`, who: r.employee_name, area: byId.get(r.employee)?.area ?? '' });
        }
      });
    }
    return list.filter(e => (!kind || e.kind === kind) && (!area || !e.who || e.area === area));
  };

  // Semanas completas: se ven los días vecinos del mes anterior y del siguiente.
  const offset = (month.getDay() + 6) % 7;
  const length = Math.ceil((offset + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  const days = Array.from({ length }, (_, i) => {
    const date = new Date(y, m, i - offset + 1);
    return { date: iso(date), day: date.getDate(), inMonth: date.getMonth() === m, weekend: date.getDay() % 6 === 0, list: events(iso(date)) };
  });
  const own = days.filter(d => d.inMonth && d.list.length);
  const title = first(month.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }));
  const areas = [...new Set(employees.map(e => e.area).filter(Boolean))].sort();
  const kinds = view === 'cumple' ? [] : [...Object.keys(REQUEST_TYPES), 'CONTRATO', 'FESTIVO'];
  const longDay = (date: string) => first(new Date(`${date}T00:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }));

  const nextEnd = employees.filter(e => e.end_date && e.end_date >= today).sort((a, b) => a.end_date!.localeCompare(b.end_date!))[0];
  const sum = (key: 'pending_documents' | 'expired_documents') => employees.reduce((s, e) => s + e[key], 0);
  const stats: [string, string, string, string][] = [
    ['Expedientes completos', `${employees.length ? Math.round(employees.reduce((s, e) => s + e.completion, 0) / employees.length) : 0}%`, `${employees.length} personas`, 'text-navy'],
    ['Documentos pendientes', String(sum('pending_documents')), 'Por cargar', 'text-[#8a6100]'],
    ['Documentos vencidos', String(sum('expired_documents')), 'Por renovar', 'text-brand-red'],
    ['Próximo contrato que vence', nextEnd ? `${Math.round((Date.parse(nextEnd.end_date!) - Date.parse(today)) / 86_400_000)} días` : 'Ninguno', nextEnd ? short(`${nextEnd.first_name} ${nextEnd.last_name}`) : 'Sin fechas de fin', 'text-[#17663f]'],
  ];

  const move = (step: number) => { setMonth(new Date(y, m + step, 1)); setSelected(''); };
  const report = () => open(() => buildCalendarList(title, own.flatMap(d => d.list.map(e => [
    new Date(`${d.date}T00:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }), NAMES[e.kind] ?? e.kind,
    e.who || e.label, e.area] as [string, string, string, string]))));
  const pill = (active: boolean) => `rounded-xl px-4 py-2 text-[13px] font-semibold ${active ? 'bg-navy text-white shadow-md' : 'text-ink'}`;
  const detail = days.find(d => d.date === selected);

  return (
    <>
      <PageHeader title="Calendario del equipo" subtitle="Novedades aprobadas, cumpleaños, festivos y fines de contrato.">
        <button className={btnSecondary} onClick={report} disabled={!own.length}>Exportar PDF</button>
        <button className={btnPrimary} onClick={() => navigate('/admin/rrhh/empleados')}>+ Nuevo empleado</button>
      </PageHeader>
      <Alert text={error} />

      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(([name, value, note, color]) => (
          <div key={name} className={`${card} p-4`}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{name}</p>
            <p className={`mt-1 text-3xl font-bold ${color}`}>{loading ? '…' : value}</p>
            <p className="truncate text-xs text-gray-500">{note}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-2xl bg-white p-1 shadow-sm">
          {([['novedades', 'Novedades'], ['cumple', 'Cumpleaños']] as const).map(([key, name]) => (
            <button key={key} type="button" aria-pressed={view === key} className={pill(view === key)} onClick={() => { setView(key); setKind(''); setSelected(''); }}>{name}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => move(-1)} aria-label="Mes anterior" className={btnSecondary}>‹</button>
          <span className="min-w-[150px] text-center text-lg font-bold text-navy">{title}</span>
          <button onClick={() => move(1)} aria-label="Mes siguiente" className={btnSecondary}>›</button>
          <button onClick={() => { setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1)); setSelected(today); }} className={btnSecondary}>Hoy</button>
        </div>
      </div>
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        {view === 'novedades' && (
          <select aria-label="Tipo de novedad" value={kind} onChange={e => setKind(e.target.value)} className="h-11 rounded-xl px-3 text-sm outline-none">
            <option value="">Todos los tipos</option>{kinds.map(k => <option key={k} value={k}>{NAMES[k]}</option>)}
          </select>
        )}
        <select aria-label="Área" value={area} onChange={e => setArea(e.target.value)} className="h-11 rounded-xl px-3 text-sm outline-none">
          <option value="">Todas las áreas</option>{areas.map(a => <option key={a}>{a}</option>)}
        </select>
      </div>

      <div className={`${card} hidden p-3 md:block`}>
        <div className="mb-2 grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase tracking-wider text-gray-400">
          {WEEK.map(d => <div key={d}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {days.map(d => (
            <button key={d.date} type="button" aria-label={`${longDay(d.date)}: ${d.list.length} novedades`} onClick={() => setSelected(d.date)}
              className={`flex min-h-[112px] min-w-0 flex-col items-stretch rounded-xl p-2 text-left transition-shadow hover:shadow-md ${!d.inMonth ? 'opacity-45' : ''} ${d.weekend ? 'bg-[#f7f1ec]' : 'bg-[#f3f5f9]'} ${selected === d.date ? 'outline outline-2 outline-navy' : ''}`}>
              <span className={`mb-1 grid h-6 w-6 place-items-center rounded-[50%] text-xs font-bold ${d.date === today ? 'bg-brand-red text-white' : 'text-ink'}`}>{d.day}</span>
              {d.list.slice(0, 3).map((e, i) => <span key={i} title={e.label} className={`mb-1 block truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium ${tone(e.kind)}`}>{e.label}</span>)}
              {d.list.length > 3 && <span className="text-[11px] font-semibold text-navy">+{d.list.length - 3} más</span>}
            </button>
          ))}
        </div>
      </div>

      {detail && (
        <section className={`${card} mt-4 hidden p-5 md:block`}>
          <h2 className="mb-3">{longDay(detail.date)}</h2>
          {!detail.list.length && <p className="text-sm text-gray-500">Sin novedades este día.</p>}
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {detail.list.map((e, i) => (
              <li key={i} className={`rounded-xl px-3 py-2 text-sm ${tone(e.kind)}`}>
                <b className="block">{e.who || e.label}</b>
                <span className="text-xs">{[NAMES[e.kind], e.area].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="space-y-2 md:hidden">
        {!own.length && <p className={`${card} px-4 py-10 text-center text-sm text-gray-500`}>Sin novedades este mes.</p>}
        {own.map(d => (
          <div key={d.date} className={`${card} p-4`}>
            <p className="mb-2 text-sm font-bold text-navy">{longDay(d.date)}</p>
            <div className="space-y-1">{d.list.map((e, i) => <p key={i} className={`rounded-md px-2 py-1 text-xs font-medium ${tone(e.kind)}`}>{e.label}</p>)}</div>
          </div>
        ))}
      </div>
      {viewer}
    </>
  );
}
