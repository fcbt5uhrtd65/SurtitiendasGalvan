import { useEffect, useState } from 'react';
import { btnPrimary, btnSecondary } from '../../../components/admin';
import { formatPrice } from '../../../data/products';
import * as hr from '../../../services/hr.service';
import { localDate } from '../../../utils/date';
import { CONTRACTS } from './fields';
import { Alert, Chip, Empty, errorText, input, label, shortDate } from './ui';

function useRows<T>(load: () => Promise<T>, initial: T) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  const reload = () => load().then(v => { setValue(v); setError(''); }).catch(e => setError(errorText(e)));
  useEffect(() => { reload(); }, []);
  const run = async (action: () => Promise<unknown>) => {
    try { await action(); await reload(); return true; } catch (e) { setError(errorText(e)); return false; }
  };
  return { value, error, setError, run };
}

export function Contracts({ employee }: { employee: hr.Employee }) {
  const { value, error, setError, run } = useRows(() => hr.listContracts(employee.id), [] as hr.Contract[]);
  const blank = { contract_type: employee.contract_type, start_date: employee.hire_date ?? localDate(), end_date: '', base_salary: employee.salary ?? '' };
  const [values, setValues] = useState(blank);
  const [file, setFile] = useState<File | null>(null);
  const [version, setVersion] = useState(0);
  return (
    <>
      <Alert text={error} onClose={() => setError('')} />
      <ul className="divide-y divide-gray-100">
        {value.map(c => (
          <li key={c.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
            <span className="min-w-0 flex-1 text-gray-900">{c.contract_type} · {shortDate(c.start_date)}{c.end_date && ` a ${shortDate(c.end_date)}`} · {formatPrice(Number(c.base_salary))}</span>
            <Chip tone={c.is_active ? 'green' : 'gray'}>{c.is_active ? 'Vigente' : 'Anterior'}</Chip>
            {c.has_file && <button onClick={() => run(() => hr.openFile('contract', c.id))} className={btnSecondary}>Ver</button>}
            <button aria-label="Eliminar contrato" onClick={() => window.confirm('¿Eliminar este contrato?') && run(() => hr.deleteContract(c.id))} className={`${btnSecondary} !text-red-600`}>×</button>
          </li>
        ))}
      </ul>
      {!value.length && <Empty>Sin contratos registrados.</Empty>}
      <form className="mt-3 grid gap-3 border-t border-gray-100 pt-3 sm:grid-cols-2" onSubmit={async e => {
        e.preventDefault();
        if (await run(() => hr.createContract({ ...values, employee: employee.id, file }))) { setValues(blank); setFile(null); setVersion(v => v + 1); }
      }}>
        <label className="block"><span className={label}>Tipo</span>
          <select value={values.contract_type} onChange={e => setValues({ ...values, contract_type: e.target.value })} className={input}>{CONTRACTS.map(c => <option key={c}>{c}</option>)}</select></label>
        <label className="block"><span className={label}>Salario del contrato</span>
          <input required type="number" min={0} value={values.base_salary} onChange={e => setValues({ ...values, base_salary: e.target.value })} className={input} /></label>
        <label className="block"><span className={label}>Inicio</span>
          <input required type="date" value={values.start_date} onChange={e => setValues({ ...values, start_date: e.target.value })} className={input} /></label>
        <label className="block"><span className={label}>Fin (si aplica)</span>
          <input type="date" value={values.end_date} onChange={e => setValues({ ...values, end_date: e.target.value })} className={input} /></label>
        <label className="block sm:col-span-2"><span className={label}>Contrato firmado (opcional)</span>
          <input key={version} type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm" /></label>
        <button className={`${btnPrimary} sm:col-span-2`}>Agregar contrato</button>
      </form>
    </>
  );
}

export function Reviews({ employee }: { employee: hr.Employee }) {
  const { value, error, setError, run } = useRows(() => hr.listReviews(employee.id), [] as hr.Review[]);
  const [values, setValues] = useState({ review_date: localDate(), score: '5', comments: '' });
  return (
    <>
      <Alert text={error} onClose={() => setError('')} />
      <ul className="divide-y divide-gray-100">
        {value.map(r => (
          <li key={r.id} className="flex items-start gap-3 py-2.5">
            <Chip tone={r.score >= 4 ? 'green' : r.score === 3 ? 'amber' : 'red'}>{r.score}/5</Chip>
            <div className="min-w-0 flex-1"><p className="text-sm text-gray-900">{r.comments || 'Sin comentarios'}</p><p className="text-xs text-gray-500">{shortDate(r.review_date)} · {r.reviewer}</p></div>
            <button aria-label="Eliminar evaluación" onClick={() => window.confirm('¿Eliminar esta evaluación?') && run(() => hr.deleteReview(r.id))} className={`${btnSecondary} !text-red-600`}>×</button>
          </li>
        ))}
      </ul>
      {!value.length && <Empty>Sin evaluaciones todavía.</Empty>}
      <form className="mt-3 grid gap-3 border-t border-gray-100 pt-3 sm:grid-cols-2" onSubmit={async e => {
        e.preventDefault();
        if (await run(() => hr.createReview({ ...values, employee: employee.id }))) setValues({ ...values, comments: '' });
      }}>
        <label className="block"><span className={label}>Fecha</span>
          <input required type="date" value={values.review_date} onChange={e => setValues({ ...values, review_date: e.target.value })} className={input} /></label>
        <label className="block"><span className={label}>Calificación</span>
          <select value={values.score} onChange={e => setValues({ ...values, score: e.target.value })} className={input}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} de 5</option>)}</select></label>
        <label className="block sm:col-span-2"><span className={label}>Comentarios</span>
          <textarea rows={2} value={values.comments} onChange={e => setValues({ ...values, comments: e.target.value })} className={input} /></label>
        <button className={`${btnPrimary} sm:col-span-2`}>Guardar evaluación</button>
      </form>
    </>
  );
}

export function Trajectory({ employee }: { employee: hr.Employee }) {
  const { value, error } = useRows(() => hr.trajectory(employee.id), { salaries: [], positions: [] } as hr.Trajectory);
  const block = (title: string, rows: { text: string; date: string; reason: string; by: string }[]) => (
    <section>
      <h3 className="mb-1 text-sm font-semibold text-gray-900">{title}</h3>
      {!rows.length && <p className="text-sm text-gray-500">Sin cambios registrados.</p>}
      <ul className="divide-y divide-gray-100">
        {rows.map((r, i) => (
          <li key={i} className="py-2"><p className="text-sm text-gray-900">{r.text}</p><p className="text-xs text-gray-500">{[shortDate(r.date), r.reason, r.by].filter(Boolean).join(' · ')}</p></li>
        ))}
      </ul>
    </section>
  );
  const money = (v: string | null) => (v ? formatPrice(Number(v)) : 'Inicio');
  return (
    <>
      <Alert text={error} />
      <div className="grid gap-6 sm:grid-cols-2">
        {block('Salarios', value.salaries.map(s => ({ ...s, text: `${money(s.previous)} → ${money(s.new)}` })))}
        {block('Cargos', value.positions.map(p => ({ ...p, text: `${p.previous || 'Inicio'} → ${p.new}` })))}
      </div>
    </>
  );
}

/** Foto y firma guardadas como archivos privados. */
export function Images({ employee, onSaved }: { employee: hr.Employee; onSaved: () => Promise<unknown> }) {
  const [urls, setUrls] = useState<{ photo?: string; signature?: string }>({});
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    const made: string[] = [];
    (['photo', 'signature'] as const).forEach(kind => {
      if (kind === 'photo' ? !employee.has_photo : !employee.has_signature) return;
      hr.imageBlob(employee.id, kind).then(blob => {
        if (!alive) return;
        const url = URL.createObjectURL(blob);
        made.push(url);
        setUrls(u => ({ ...u, [kind]: url }));
      }).catch(e => setError(errorText(e)));
    });
    return () => { alive = false; made.forEach(URL.revokeObjectURL); };
  }, [employee.id, employee.has_photo, employee.has_signature, version]);

  return (
    <div className="mb-4">
      <Alert text={error} onClose={() => setError('')} />
      <div className="flex flex-wrap gap-4">
        {(['photo', 'signature'] as const).map(kind => (
          <div key={kind} className="flex items-center gap-3 border border-gray-200 p-3">
            {urls[kind] ? <img src={urls[kind]} alt={kind === 'photo' ? 'Foto' : 'Firma'} className={`h-16 ${kind === 'photo' ? 'w-16 object-cover' : 'w-32 object-contain'}`} />
              : <span className="flex h-16 w-16 items-center justify-center bg-gray-100 text-xs text-gray-500">Sin {kind === 'photo' ? 'foto' : 'firma'}</span>}
            <label className={`${btnSecondary} cursor-pointer`}>
              {kind === 'photo' ? 'Subir foto' : 'Subir firma'}
              <input type="file" accept=".png,.jpg,.jpeg" className="hidden" onChange={async e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try { await hr.uploadImage(employee.id, kind, file); await onSaved(); setVersion(v => v + 1); setError(''); } catch (x) { setError(errorText(x)); }
              }} />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
