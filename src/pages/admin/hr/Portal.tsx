import { useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card, usePdfPreview } from '../../../components/admin';
import * as hr from '../../../services/hr.service';
import { buildCertificate, buildRequest } from '../../../utils/hrPdf';
import { REQUEST_TYPES } from './fields';
import Policies from './Policies';
import ProfileForm from '../../../components/ProfileForm';
import RequestForm from './RequestForm';
import { Tracking, isOpen, statusChip, summary } from './Requests';
import { MyAttendance, MyPayroll } from './PortalExtras';
import { Alert, Empty, errorText, shortDate, useLoad } from './ui';

const load = async () => {
  const me = await hr.myEmployee();
  if (!me) return { me, requests: [] as hr.HrRequest[], slips: [] as hr.Payslip[] };
  const [requests, slips] = await Promise.all([hr.listRequests(true), hr.listPayslips(true)]);
  return { me, requests, slips };
};

export default function Portal() {
  const { value: { me, requests, slips }, loading, error, setError, reload } = useLoad(load, { me: null as hr.Employee | null, requests: [] as hr.HrRequest[], slips: [] as hr.Payslip[] });
  const [tab, setTab] = useState<'solicitudes' | 'nomina' | 'horario' | 'volantes' | 'normativa' | 'datos'>('solicitudes');
  const [sent, setSent] = useState(false);
  const { open, viewer } = usePdfPreview();

  if (loading) return <Empty>Cargando…</Empty>;
  if (!me) return <div className="p-6"><Alert text={error || 'Tu cuenta todavía no tiene un expediente. Pide a Talento Humano que lo cree.'} /></div>;

  const pending = requests.filter(isOpen).length;
  const approved = requests.filter(r => r.status === 'APROBADA').length;
  const sections = [['solicitudes', 'Mis solicitudes'], ['nomina', 'Mi nómina'], ['horario', 'Mi asistencia'], ['volantes', 'Mis volantes'], ['normativa', 'Reglamento interno'], ['datos', 'Mis datos']] as const;
  const stats = [['Solicitudes pendientes', pending], ['Aprobadas', approved], ['Volantes', slips.length]] as const;
  const details = [
    ['Documento', me.doc_number], ['Correo', me.email], ['Cargo', me.position], ['Área', me.area], ['Sede', me.sede_name],
    ['Contrato', me.contract_type], ['Fecha de ingreso', me.hire_date ? shortDate(me.hire_date) : ''], ['Jefe inmediato', me.boss_names.join(', ')],
  ] as const;

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <PageHeader title={`Hola, ${me.first_name}`} subtitle={`${me.position || 'Sin cargo'} · ${me.code}`}>
        <button onClick={() => open(() => buildCertificate(me, false))} className={btnPrimary}>Certificado laboral</button>
      </PageHeader>
      <Alert text={error} onClose={() => setError('')} />

      <div className="grid gap-8 lg:grid-cols-[200px_1fr]">
        <nav aria-label="Secciones de mi portal" className="flex gap-1 overflow-x-auto lg:block lg:border-t lg:border-line">
          {sections.map(([key, name]) => (
            <button key={key} type="button" aria-current={tab === key} onClick={() => setTab(key)}
              className={`whitespace-nowrap border-b px-3 py-3 text-left text-sm lg:block lg:w-full ${tab === key ? 'border-navy font-semibold text-navy lg:border-line lg:bg-cream' : 'border-line text-ink hover:text-navy'}`}>{name}</button>
          ))}
        </nav>

        <div className="min-w-0 space-y-6">
          <dl className="grid grid-cols-3 divide-x divide-line border border-line">
            {stats.map(([name, value]) => (
              <div key={name} className="min-w-0 px-3 py-5 md:px-6">
                <dt className="text-[10px] uppercase tracking-[0.14em] text-stone">{name}</dt>
                <dd className="mt-1 text-xl font-semibold text-navy md:text-2xl">{value}</dd>
              </div>
            ))}
          </dl>

          {tab === 'solicitudes' && (
            <>
              <section className={`${card} p-5`}>
                <h2 className="mb-4">Nueva solicitud</h2>
                {sent && <Alert ok text="Solicitud enviada. Revisa su estado en el historial." onClose={() => setSent(false)} />}
                <RequestForm onSent={async () => { setSent(true); await reload(); }} />
              </section>
              <section className={card}>
                <h2 className="border-b border-line px-5 py-3">Historial</h2>
                {!requests.length && <Empty>No has enviado solicitudes todavía.</Empty>}
                <ul className="divide-y divide-line">
                  {requests.map(r => (
                    <li key={r.id} className="px-5 py-4">
                      <div className="flex justify-between gap-2"><p className="text-sm font-semibold text-ink">{REQUEST_TYPES[r.type]}</p>{statusChip(r.status)}</div>
                      <p className="text-xs text-stone">{summary(r) || shortDate(r.created_at)}</p>
                      {r.review_note && <p className="text-xs text-ink">Nota: {r.review_note}</p>}
                      <div className="mt-2 flex gap-2">
                        <button onClick={() => open(() => buildRequest(r, me))} className={btnSecondary}>PDF</button>
                        {isOpen(r) && <button onClick={() => window.confirm('¿Retirar esta solicitud?') && hr.cancelRequest(r.id).then(reload).catch(e => setError(errorText(e)))} className={`${btnSecondary} !text-red-600`}>Retirar</button>}
                      </div>
                      <Tracking request={r} onChange={reload} onError={setError} />
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          {tab === 'volantes' && (
            <section className={card}>
              {!slips.length && <Empty>Aún no tienes volantes publicados.</Empty>}
              <ul className="divide-y divide-line">
                {slips.map(s => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div><p className="text-sm font-semibold text-ink">{s.title}</p><p className="text-xs text-stone">{shortDate(s.period_from)} – {shortDate(s.period_to)}</p></div>
                    <button onClick={() => hr.openFile('payslip', s.id).then(reload).catch(e => setError(errorText(e)))} className={btnPrimary}>Ver volante</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tab === 'nomina' && <MyPayroll />}
          {tab === 'horario' && <MyAttendance />}
          {tab === 'normativa' && <Policies readOnly />}

          {tab === 'datos' && <ProfileForm passwordOnly />}

          {tab === 'datos' && (
            <section className={card}>
              <dl className="grid sm:grid-cols-2">
                {details.map(([name, value]) => (
                  <div key={name} className="border-b border-line px-5 py-4">
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-stone">{name}</dt>
                    <dd className="mt-1 break-words text-sm text-ink">{value || 'Sin registrar'}</dd>
                  </div>
                ))}
              </dl>
              <p className="px-5 py-4 text-xs text-stone">Si algún dato está mal, pide a Talento Humano que lo corrija.</p>
            </section>
          )}
        </div>
      </div>
      {viewer}
    </div>
  );
}
