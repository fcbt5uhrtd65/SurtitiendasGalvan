import { useEffect, useState } from 'react';
import * as accounting from '../../services/accounting.service';
import { ApiError } from '../../services/http';
import { downloadPaymentAccountPdf, formatCOP, formatLongDate } from '../../utils/pdf';

// Valor de la UVT 2026 (DIAN). Actualizar cada año; la base mínima de retención por servicios es 4 UVT.
const UVT = 52_374;
const WITHHOLDING_BASE = 4 * UVT;

const inputClass = 'w-full border border-gray-200 rounded-lg text-sm px-3 py-2 outline-none focus:border-[#1976E8]';
const labelClass = 'text-[11px] font-bold text-gray-400 uppercase tracking-widest block mb-1';

const today = () => new Date().toISOString().slice(0, 10);
const emptyForm = () => ({ contractorName: '', contractorDocument: '', contractorPhone: '', issueDate: today(), description: '', amount: '', paymentInfo: '' });

export default function PaymentAccounts() {
  const [accounts, setAccounts] = useState<accounting.PaymentAccount[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [manualLetter, setManualLetter] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<accounting.PaymentAccount | null>(null);

  const refresh = () => accounting.listPaymentAccounts().then(setAccounts).catch(e => setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las cuentas.'));
  useEffect(() => { refresh(); }, []);

  const amount = Number(form.amount.replace(/\D/g, '')) || 0;
  const aboveBase = amount >= WITHHOLDING_BASE;
  const suggestedLetter = aboveBase;
  const withLetter = manualLetter ?? suggestedLetter;

  const set = (key: keyof ReturnType<typeof emptyForm>) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const account = await accounting.createPaymentAccount({
        contractorName: form.contractorName.trim(),
        contractorDocument: form.contractorDocument.trim(),
        contractorPhone: form.contractorPhone.trim(),
        issueDate: form.issueDate,
        description: form.description.trim(),
        amount,
        noWithholdingLetter: withLetter,
        paymentInfo: form.paymentInfo.trim(),
      });
      setCreated(account);
      setForm(emptyForm());
      setManualLetter(null);
      downloadPaymentAccountPdf(account);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear la cuenta de cobro.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (account: accounting.PaymentAccount) => {
    if (!window.confirm(`¿Eliminar la cuenta de cobro No. ${account.consecutive} de ${account.contractorName}?`)) return;
    try {
      await accounting.deletePaymentAccount(account.id);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar.');
    }
  };

  return (
    <div className="p-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[#0B2D6B]" style={{ fontFamily: 'Outfit, sans-serif' }}>Cuentas de cobro</h1>
        <p className="text-sm text-gray-500 mt-0.5">Genera el documento de cobro para contratistas. Se descarga en PDF al crearla.</p>
      </div>

      <div className="flex gap-5 items-start">
        <form onSubmit={submit} className="w-[26rem] flex-shrink-0 bg-white border border-gray-100 rounded-2xl shadow-sm p-5 space-y-3">
          <h2 className="font-bold text-[#0B2D6B]" style={{ fontFamily: 'Outfit, sans-serif' }}>Nueva cuenta de cobro</h2>

          <div><label className={labelClass}>Contratista</label>
            <input required value={form.contractorName} onChange={set('contractorName')} placeholder="Nombre completo" className={inputClass} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelClass}>Cédula / NIT</label>
              <input required value={form.contractorDocument} onChange={set('contractorDocument')} inputMode="numeric" className={inputClass} /></div>
            <div><label className={labelClass}>Teléfono</label>
              <input value={form.contractorPhone} onChange={set('contractorPhone')} className={inputClass} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelClass}>Fecha</label>
              <input required type="date" value={form.issueDate} onChange={set('issueDate')} className={inputClass} /></div>
            <div><label className={labelClass}>Monto (COP)</label>
              <input required inputMode="numeric" value={amount ? amount.toLocaleString('es-CO') : ''} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0" className={inputClass} /></div>
          </div>
          <div><label className={labelClass}>Trabajo realizado</label>
            <textarea required rows={3} value={form.description} onChange={set('description')} placeholder="Describe el trabajo o servicio prestado" className={inputClass} /></div>
          <div><label className={labelClass}>Datos de pago (opcional)</label>
            <input value={form.paymentInfo} onChange={set('paymentInfo')} placeholder="Banco, tipo y número de cuenta" className={inputClass} /></div>

          <div className={`rounded-xl border p-3 ${withLetter ? 'border-[#1976E8]/40 bg-[#EAF2FF]' : 'border-gray-200 bg-gray-50'}`}>
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" checked={withLetter} onChange={e => setManualLetter(e.target.checked)} className="mt-1 accent-[#1976E8]" />
              <span>
                <span className="text-sm font-semibold text-gray-800 block">Incluir carta juramentada de no retención</span>
                <span className="text-xs text-gray-500 block mt-0.5">
                  {amount === 0
                    ? 'Ingresa el monto y te sugerimos si hace falta la carta.'
                    : aboveBase
                      ? `El monto supera la base de retención (4 UVT = ${formatCOP(WITHHOLDING_BASE)}). Sin carta se debería practicar retención.`
                      : `El monto está por debajo de la base de retención (${formatCOP(WITHHOLDING_BASE)}); normalmente la carta no es necesaria.`}
                </span>
                {manualLetter !== null && manualLetter !== suggestedLetter && amount > 0 && (
                  <button type="button" onClick={() => setManualLetter(null)} className="text-xs text-[#1976E8] hover:underline mt-1">
                    Volver a la sugerencia ({suggestedLetter ? 'con carta' : 'sin carta'})
                  </button>
                )}
              </span>
            </label>
          </div>

          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
          {created && !error && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              Cuenta de cobro No. {String(created.consecutive).padStart(4, '0')} creada y descargada.
            </p>
          )}

          <button disabled={saving || !amount}
            className="w-full bg-[#1976E8] text-white font-bold rounded-full py-2.5 text-sm hover:bg-[#125fc0] transition-colors disabled:opacity-40">
            {saving ? 'Generando…' : 'Crear y descargar PDF'}
          </button>
        </form>

        <div className="flex-1 min-w-0 bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                {['No.', 'Contratista', 'Fecha', 'Monto', 'Carta', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[11px] font-bold text-gray-400 uppercase tracking-widest">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {accounts.map(a => (
                <tr key={a.id}>
                  <td className="px-4 py-3 text-sm font-mono font-bold text-gray-600">{String(a.consecutive).padStart(4, '0')}</td>
                  <td className="px-4 py-3">
                    <p className="text-sm font-semibold text-gray-900">{a.contractorName}</p>
                    <p className="text-xs text-gray-400 truncate max-w-[16rem]">{a.description}</p>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">{formatLongDate(a.issueDate)}</td>
                  <td className="px-4 py-3 text-sm font-bold text-gray-900">{formatCOP(a.amount)}</td>
                  <td className="px-4 py-3 text-xs">
                    {a.noWithholdingLetter
                      ? <span className="bg-emerald-50 text-emerald-700 font-bold rounded-full px-2 py-0.5">Con carta</span>
                      : <span className="text-gray-400">Sin carta</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-3 text-xs font-semibold">
                      <button onClick={() => downloadPaymentAccountPdf(a)} className="text-[#1976E8] hover:underline">PDF</button>
                      <button onClick={() => remove(a)} className="text-red-600 hover:underline">Eliminar</button>
                    </div>
                  </td>
                </tr>
              ))}
              {accounts.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-gray-400">Aún no hay cuentas de cobro</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
