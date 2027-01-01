import { Title } from '../../components/admin';
import { localDate } from '../../utils/date';
import { useEffect, useRef, useState } from 'react';
import * as accounting from '../../services/accounting.service';
import { ApiError } from '../../services/http';
import { pesosToWords } from '../../utils/numberToWords';
import { downloadPaymentAccountDocx } from '../../utils/docx';
import { downloadPaymentAccountPdf, formatCOP, formatLongDate, previewPaymentAccountUrl } from '../../utils/pdf';
import { MONTHLY_ZERO_RATE_LIMIT, UVT, UVT_YEAR } from '../../utils/retention';

const SIGNATURE_KEY = 'surtiweb_accounting_signature';
const ACCOUNT_TYPES = ['Ahorros', 'Corriente', 'Nequi / Daviplata'];

const inputClass = 'w-full border border-gray-200 rounded-lg text-sm px-2.5 py-1.5 outline-none focus:border-[#0F2A5F] bg-white';
const labelClass = 'text-[10px] font-bold text-gray-500 uppercase tracking-wide block mb-0.5';

const today = () => localDate();

type Form = Omit<accounting.NewPaymentAccount, 'amount' | 'noWithholdingLetter' | 'monthlyValue'> & { amount: string; monthlyValue: string };

const DRAFT_KEY = 'surtiweb_accounting_draft';
type Draft = { form: Partial<Form>; manualLetter: boolean | null; holderIsContractor: boolean; withSignature: boolean };

const loadDraft = (): Draft | null => {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch { return null; }
};
const hasContent = (draft: Draft | null) => !!draft && !!(draft.form.amount || draft.form.description);

const loadSignature = () => { try { return localStorage.getItem(SIGNATURE_KEY) ?? ''; } catch { return ''; } };

const emptyForm = (): Form => ({
  issueDate: today(), serviceTitle: '',
  contractorName: '', contractorDocument: '', contractorDocumentCity: '', contractorAddress: '', contractorCity: '', contractorEmail: '', contractorPhone: '',
  clientName: 'SURTITIENDAS GALVÁN S.A.S.', clientBranch: '', clientDocument: '900.271.306-5', clientAddress: '', clientCity: '', clientLegalRep: '', clientLegalRepDocument: '',
  description: '', contractReference: '', periodStart: '', periodEnd: '', supervisor: '', requisitionNumber: '', requisitionDate: '',
  amount: '', vatNote: 'No aplica', contractObject: '', monthlyValue: '',
  bankName: '', accountType: 'Ahorros', accountNumber: '', accountHolder: '', accountHolderDocument: '',
  signature: loadSignature(),
});

/** Reduce la imagen de la firma para que pese poco al guardarla. */
function resizeSignature(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 400 / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('imagen inválida')); };
    img.src = url;
  });
}

function Section({ step, title, hint, children }: { step: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="admin-card p-4">
      <div className="flex items-center gap-2.5 mb-3">
        <span className="w-5 h-5 rounded-full bg-[#0F2A5F] text-white text-[11px] font-bold flex items-center justify-center flex-shrink-0">{step}</span>
        <h2 className="font-bold text-[#0F2A5F] leading-tight text-sm">
          {title}{hint && <span className="ml-2 text-[11px] font-normal text-gray-400" style={{ fontFamily: 'inherit' }}>{hint}</span>}
        </h2>
      </div>
      <div className="grid grid-cols-12 gap-x-3 gap-y-2.5 max-sm:[&>*]:col-span-12">{children}</div>
    </section>
  );
}

const COL_SPAN = { 3: 'col-span-3', 4: 'col-span-4', 5: 'col-span-5', 6: 'col-span-6', 7: 'col-span-7', 8: 'col-span-8', 9: 'col-span-9', 12: 'col-span-12' } as const;

function Field({ label, span = 12, required, action, children }: { label: string; span?: keyof typeof COL_SPAN; required?: boolean; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={COL_SPAN[span]}>
      <div className="flex items-baseline justify-between">
        <label className={labelClass}>{label}{required && <span className="text-red-500"> *</span>}</label>
        {action}
      </div>
      {children}
    </div>
  );
}

const PAGE_SIZE = 10;
const REUSABLE_KEYS = ['serviceTitle', 'contractorName', 'contractorDocument', 'contractorDocumentCity', 'contractorAddress', 'contractorCity', 'contractorEmail', 'contractorPhone', 'clientName', 'clientBranch', 'clientDocument', 'clientAddress', 'clientCity', 'clientLegalRep', 'clientLegalRepDocument', 'contractReference', 'supervisor', 'contractObject', 'bankName', 'accountType', 'accountNumber', 'accountHolder', 'accountHolderDocument', 'signature'] as const;

const pad = (n: number) => String(n).padStart(3, '0');
const digits = (value: string) => Number(value.replace(/\D/g, '')) || 0;

function PdfViewer({ account, title, onClose }: { account: accounting.PaymentAccount; title: string; onClose: () => void }) {
  const hasSignature = !!account.signature;
  const [withSignature, setWithSignature] = useState(hasSignature);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let created = '';
    try {
      created = previewPaymentAccountUrl(account, { signature: withSignature });
      setUrl(created);
    } catch {
      setProblem('No se pudo generar la vista previa del documento.');
    }
    return () => { if (created) URL.revokeObjectURL(created); };
  }, [account, withSignature]);

  const downloadWord = async () => {
    setBusy(true);
    try { await downloadPaymentAccountDocx(account, { signature: withSignature }); }
    catch { setProblem('No se pudo generar el documento de Word.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl h-[92vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-gray-100">
          <h2 className="font-bold text-[#0F2A5F]">{title}</h2>
          <div className="flex items-center gap-4 text-sm">
            <label className={`flex items-center gap-1.5 ${hasSignature ? 'cursor-pointer text-gray-700' : 'text-gray-300'}`} title={hasSignature ? '' : 'Esta cuenta no tiene firma guardada'}>
              <input type="checkbox" disabled={!hasSignature} checked={withSignature} onChange={e => setWithSignature(e.target.checked)} className="accent-[#0F2A5F]" />
              Con firma
            </label>
            <button onClick={() => downloadPaymentAccountPdf(account, { signature: withSignature })} className="font-semibold text-[#0F2A5F] hover:underline">Descargar PDF</button>
            <button onClick={downloadWord} disabled={busy} className="font-semibold text-[#0F2A5F] hover:underline disabled:opacity-50">{busy ? 'Generando…' : 'Descargar Word'}</button>
            <button onClick={onClose} className="text-2xl leading-none text-gray-400 hover:text-gray-700" aria-label="Cerrar">×</button>
          </div>
        </div>
        {problem && <p className="px-5 py-2 text-xs text-red-600 bg-red-50">{problem}</p>}
        {url && <iframe src={url} title={title} className="flex-1 w-full bg-gray-100" />}
      </div>
    </div>
  );
}

function SignaturePad({ onSave, onClose }: { onSave: (dataUrl: string) => void; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const bounds = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [empty, setEmpty] = useState(true);

  const WIDTH = 520;
  const HEIGHT = 200;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = WIDTH * ratio;
    canvas.height = HEIGHT * ratio;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#14213d';
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * WIDTH, y: ((e.clientY - rect.top) / rect.height) * HEIGHT };
  };

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const { x, y } = point(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y); // un toque deja un punto
    ctx.stroke();
    extend(x, y);
  };

  const extend = (x: number, y: number) => {
    const b = bounds.current;
    bounds.current = b
      ? { x0: Math.min(b.x0, x), y0: Math.min(b.y0, y), x1: Math.max(b.x1, x), y1: Math.max(b.y1, y) }
      : { x0: x, y0: y, x1: x, y1: y };
    setEmpty(false);
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = point(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    extend(x, y);
  };

  const stop = () => { drawing.current = false; };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    bounds.current = null;
    setEmpty(true);
  };

  const save = () => {
    const canvas = canvasRef.current;
    const b = bounds.current;
    if (!canvas || !b) return;
    // Recorta al trazo (con un pequeño margen) para que la firma ocupe bien el documento.
    const ratio = canvas.width / WIDTH;
    const margin = 6;
    const x = Math.max(0, (b.x0 - margin) * ratio);
    const y = Math.max(0, (b.y0 - margin) * ratio);
    const w = Math.min(canvas.width - x, (b.x1 - b.x0 + margin * 2) * ratio);
    const h = Math.min(canvas.height - y, (b.y1 - b.y0 + margin * 2) * ratio);
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(w));
    out.height = Math.max(1, Math.round(h));
    out.getContext('2d')?.drawImage(canvas, x, y, w, h, 0, 0, out.width, out.height);
    onSave(out.toDataURL('image/png'));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl w-full max-w-xl p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-[#0F2A5F]">Dibuja tu firma</h2>
          <button onClick={onClose} className="text-2xl leading-none text-gray-400 hover:text-gray-700" aria-label="Cerrar">×</button>
        </div>
        <div className="relative border border-dashed border-gray-300 rounded-lg bg-gray-50 overflow-hidden">
          <canvas ref={canvasRef} onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}
            className="w-full block cursor-crosshair" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}`, touchAction: 'none' }} />
          {empty && <span className="absolute inset-0 flex items-center justify-center text-sm text-gray-300 pointer-events-none">Firma aquí con el mouse, el dedo o un lápiz</span>}
          <div className="absolute left-6 right-6 bottom-8 border-b border-gray-300 pointer-events-none" />
        </div>
        <div className="flex items-center justify-between mt-4">
          <button type="button" onClick={clear} disabled={empty} className="text-sm text-gray-500 hover:underline disabled:opacity-40">Borrar</button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="text-sm text-gray-500 px-4 py-2">Cancelar</button>
            <button type="button" onClick={save} disabled={empty} className="bg-[#0F2A5F] text-white text-sm font-bold rounded-lg px-6 py-2 disabled:opacity-40">Usar esta firma</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentAccounts() {
  const [tab, setTab] = useState<'new' | 'history'>('new');
  const [draft] = useState(loadDraft);
  const [form, setForm] = useState<Form>(() => ({ ...emptyForm(), ...(draft?.form ?? {}) }));
  const [manualLetter, setManualLetter] = useState<boolean | null>(draft?.manualLetter ?? null);
  const [holderIsContractor, setHolderIsContractor] = useState(draft?.holderIsContractor ?? true);
  const [withSignature, setWithSignature] = useState(draft?.withSignature ?? true);
  const [format, setFormat] = useState<'pdf' | 'docx'>('pdf');
  const [draftNotice, setDraftNotice] = useState(hasContent(draft));
  const [drawingSignature, setDrawingSignature] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; consecutive: number } | null>(null);
  const [created, setCreated] = useState<accounting.PaymentAccount | null>(null);
  const [viewer, setViewer] = useState<{ title: string; account: accounting.PaymentAccount } | null>(null);

  // Cuentas recientes: sirven para copiar datos y para numerar el borrador.
  const [recent, setRecent] = useState<accounting.PaymentAccount[]>([]);
  const [lastConsecutive, setLastConsecutive] = useState(0);

  // Historial con filtros y paginación en el servidor.
  const [filters, setFilters] = useState({ name: '', idNumber: '', dateFrom: '', dateTo: '' });
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState<accounting.PaymentAccountPage>({ results: [], count: 0, totalPages: 1 });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const fail = (e: unknown, fallback: string) => setError(e instanceof ApiError ? e.message : fallback);

  const loadRecent = () => accounting.listPaymentAccounts({ pageSize: 20 })
    .then(data => { setRecent(data.results); setLastConsecutive(data.results[0]?.consecutive ?? 0); })
    .catch(e => fail(e, 'No se pudieron cargar las cuentas.'));
  useEffect(() => { loadRecent(); }, []);

  useEffect(() => {
    if (tab !== 'history') return;
    setHistoryLoading(true);
    const timer = setTimeout(() => {
      accounting.listPaymentAccounts({ ...filters, page, pageSize: PAGE_SIZE })
        .then(setHistory)
        .catch(e => fail(e, 'No se pudo cargar el historial.'))
        .finally(() => setHistoryLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [tab, filters, page, reloadKey]);

  const setFilter = (key: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilters(f => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };
  const hasFilters = Object.values(filters).some(Boolean);

  useEffect(() => {
    const timer = setTimeout(() => {
      const { signature: _signature, ...rest } = form;
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ form: rest, manualLetter, holderIsContractor, withSignature } satisfies Draft)); } catch { /* sin almacenamiento local */ }
    }, 400);
    return () => clearTimeout(timer);
  }, [form, manualLetter, holderIsContractor, withSignature]);

  const amount = digits(form.amount);
  const monthlyValue = digits(form.monthlyValue);
  const baseValue = monthlyValue || amount;
  const withinZeroRate = baseValue > 0 && baseValue <= MONTHLY_ZERO_RATE_LIMIT;
  const withLetter = manualLetter ?? withinZeroRate;

  const missing = [
    !form.contractorName.trim() && 'nombre del prestador',
    !form.contractorDocument.trim() && 'cédula o NIT',
    !form.description.trim() && 'trabajo realizado',
    !amount && 'valor total',
    withLetter && !form.contractObject.trim() && 'objeto del contrato',
  ].filter((m): m is string => !!m);

  const set = (key: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [key]: e.target.value }));
  const text = (key: keyof Form, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input value={form[key]} onChange={set(key)} className={inputClass} {...props} />
  );

  const reuse = (id: string) => {
    const source = recent.find(a => a.id === id);
    if (!source) return;
    setForm(f => ({
      ...f,
      ...pick(source, [...REUSABLE_KEYS]),
      monthlyValue: source.monthlyValue ? String(source.monthlyValue) : '',
      signature: source.signature || f.signature,
    }));
  };

  const saveSignature = (signature: string) => {
    setForm(f => ({ ...f, signature }));
    try { localStorage.setItem(SIGNATURE_KEY, signature); } catch { /* sin almacenamiento local */ }
  };

  const onSignature = async (file?: File) => {
    if (!file) return;
    try {
      saveSignature(await resizeSignature(file));
    } catch {
      setError('No se pudo leer la imagen de la firma.');
    }
  };

  const buildPayload = (): accounting.NewPaymentAccount => ({
    ...form,
    amount,
    monthlyValue: withLetter ? (monthlyValue || amount) : null,
    noWithholdingLetter: withLetter,
    accountHolder: holderIsContractor ? form.contractorName : form.accountHolder,
    accountHolderDocument: holderIsContractor ? form.contractorDocument : form.accountHolderDocument,
  });

  const openViewer = (account: accounting.PaymentAccount, title: string) => setViewer({ title, account });

  const previewDraft = () => {
    if (!amount || !form.contractorName) { setError('Completa al menos el nombre del contratista y el valor para ver el documento.'); return; }
    setError(null);
    openViewer({ id: 'draft', consecutive: lastConsecutive + 1, ...buildPayload(), signature: withSignature ? form.signature : '' }, 'Vista previa (borrador)');
  };

  const download = async (account: accounting.PaymentAccount, as: 'pdf' | 'docx', signature = true) => {
    try {
      if (as === 'docx') await downloadPaymentAccountDocx(account, { signature });
      else downloadPaymentAccountPdf(account, { signature });
    } catch {
      setError('No se pudo generar el documento. Inténtalo de nuevo desde el historial.');
    }
  };

  // Rellena el formulario con una cuenta existente para emitir una nueva parecida.
  const duplicate = (source: accounting.PaymentAccount) => {
    setForm({
      ...emptyForm(),
      ...pick(source, [...REUSABLE_KEYS]),
      description: source.description,
      periodStart: source.periodStart,
      periodEnd: source.periodEnd,
      requisitionNumber: source.requisitionNumber,
      requisitionDate: source.requisitionDate,
      amount: String(source.amount),
      monthlyValue: source.monthlyValue ? String(source.monthlyValue) : '',
      vatNote: source.vatNote,
      signature: source.signature || loadSignature(),
    });
    setManualLetter(source.noWithholdingLetter);
    setHolderIsContractor(source.accountHolder === source.contractorName);
    setCreated(null);
    setEditing(null);
    setDraftNotice(false);
    setTab('new');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Carga una cuenta ya emitida para corregirla sin cambiar su número.
  const edit = (source: accounting.PaymentAccount) => {
    duplicate(source);
    setForm(f => ({ ...f, issueDate: source.issueDate }));
    setEditing({ id: source.id, consecutive: source.consecutive });
  };

  const resetForm = () => {
    setEditing(null);
    setForm(emptyForm());
    setManualLetter(null);
    setHolderIsContractor(true);
    setDraftNotice(false);
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* nada que limpiar */ }
  };

  const setPeriod = (monthsAgo: 0 | 1) => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
    const last = new Date(now.getFullYear(), now.getMonth() - monthsAgo + 1, 0);
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setForm(f => ({ ...f, periodStart: iso(first), periodEnd: iso(last) }));
  };

  // Al escribir el nombre de un contratista conocido se completan sus datos.
  const onContractorName = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const known = recent.find(a => a.contractorName.toLowerCase() === value.trim().toLowerCase());
    if (known && !form.contractorDocument) {
      setForm(f => ({ ...f, ...pick(known, [...REUSABLE_KEYS]), contractorName: known.contractorName, monthlyValue: known.monthlyValue ? String(known.monthlyValue) : '', signature: known.signature || f.signature }));
      setHolderIsContractor(known.accountHolder === known.contractorName);
    } else {
      setForm(f => ({ ...f, contractorName: value }));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const account = editing
        ? await accounting.updatePaymentAccount(editing.id, buildPayload())
        : await accounting.createPaymentAccount(buildPayload());
      setEditing(null);
      setCreated(account);
      setForm({ ...emptyForm(), ...pick(form, [...REUSABLE_KEYS]) });
      setManualLetter(null);
      await download(account, format, withSignature);
      localStorage.removeItem(DRAFT_KEY);
      await loadRecent();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      fail(err, 'No se pudo crear la cuenta de cobro.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (account: accounting.PaymentAccount) => {
    if (!window.confirm(`¿Eliminar la cuenta de cobro No. ${pad(account.consecutive)} de ${account.contractorName}?`)) return;
    try {
      await accounting.deletePaymentAccount(account.id);
      if (history.results.length === 1 && page > 1) setPage(page - 1);
      setReloadKey(k => k + 1);
      await loadRecent();
    } catch (err) {
      fail(err, 'No se pudo eliminar.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <Title>Cuentas de cobro</Title>
          <p className="text-sm text-gray-500 mt-0.5">Genera el documento de cobro para contratistas. Se descarga en PDF al crearla.</p>
        </div>
        <div className="flex bg-gray-100 rounded-lg p-1 text-sm font-semibold">
          {([['new', 'Nueva cuenta'], ['history', 'Historial']] as const).map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)}
              className={`px-4 py-1.5 rounded-full transition-colors ${tab === key ? 'bg-white text-[#0F2A5F] shadow-sm' : 'text-gray-500'}`}>{label}</button>
          ))}
        </div>
      </div>

      {editing && tab === 'new' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 bg-cream px-4 py-3 text-sm">
          <span>Estás editando la cuenta de cobro No. {pad(editing.consecutive)}. Al guardar se conserva su número.</span>
          <button type="button" onClick={resetForm} className="font-semibold text-navy underline">Cancelar edición</button>
        </div>
      )}

      {error && (
        <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 flex justify-between">
          {error}<button onClick={() => setError(null)} className="font-bold">×</button>
        </div>
      )}
      {draftNotice && tab === 'new' && (
        <div className="mb-3 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2 flex items-center justify-between gap-3">
          <span>Recuperamos el borrador que dejaste a medias.</span>
          <button onClick={resetForm} className="font-semibold underline whitespace-nowrap">Descartar y empezar de cero</button>
        </div>
      )}
      {created && tab === 'new' && !error && (
        <div className="mb-4 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
          <span>Cuenta de cobro No. {pad(created.consecutive)} guardada y descargada. Los datos del prestador, cliente y pago quedaron listos para la siguiente.</span>
          <button onClick={() => openViewer(created, `Cuenta de cobro No. ${pad(created.consecutive)}`)} className="font-semibold underline whitespace-nowrap">Ver documento</button>
        </div>
      )}

      {tab === 'new' && (
        <form onSubmit={submit} className="space-y-3 lg:pb-20">
          {recent.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 bg-[#EEF1F8] border border-[#0F2A5F]/20 rounded-md px-4 py-2">
              <span className="text-sm text-[#0F2A5F] font-semibold whitespace-nowrap">¿Mismo contratista de antes?</span>
              <select defaultValue="" onChange={e => reuse(e.target.value)} className="min-w-0 flex-1 basis-56 border border-gray-200 rounded-lg text-sm px-3 py-1 bg-white">
                <option value="" disabled>Copiar datos de una cuenta anterior…</option>
                {recent.map(a => <option key={a.id} value={a.id}>No. {pad(a.consecutive)} · {a.contractorName} → {a.clientName || 'sin cliente'}</option>)}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
            <Section step={1} title="Prestador (contratista)" hint="Quien realiza el trabajo y cobra">
              <Field label="Nombre completo" span={8} required><input required list="known-contractors" value={form.contractorName} onChange={onContractorName} className={inputClass} />
                <datalist id="known-contractors">{[...new Set(recent.map(a => a.contractorName))].map(name => <option key={name} value={name} />)}</datalist></Field>
              <Field label="Cédula / NIT" span={4} required>{text('contractorDocument', { required: true, inputMode: 'numeric', placeholder: '1.041.771.426' })}</Field>
              <Field label="Cédula expedida en" span={6}>{text('contractorDocumentCity', { placeholder: 'Barranquilla' })}</Field>
              <Field label="Ciudad, departamento" span={6}>{text('contractorCity', { placeholder: 'Barranquilla, Atlántico' })}</Field>
              <Field label="Dirección" span={12}>{text('contractorAddress')}</Field>
              <Field label="Correo" span={6}>{text('contractorEmail', { type: 'email' })}</Field>
              <Field label="Teléfono" span={6}>{text('contractorPhone')}</Field>
            </Section>

            <Section step={2} title="Cliente" hint="Quien recibe y paga la cuenta de cobro">
              <Field label="Nombre o razón social" span={8}>{text('clientName')}</Field>
              <Field label="NIT" span={4}>{text('clientDocument', { placeholder: '900.271.306-5' })}</Field>
              <Field label="Sede / seccional" span={6}>{text('clientBranch')}</Field>
              <Field label="Ciudad, departamento" span={6}>{text('clientCity')}</Field>
              <Field label="Dirección" span={12}>{text('clientAddress')}</Field>
              <Field label="Representante legal" span={6}>{text('clientLegalRep')}</Field>
              <Field label="Cédula del representante" span={6}>{text('clientLegalRepDocument', { placeholder: '45.505.143 de Cartagena' })}</Field>
            </Section>
          </div>

          <Section step={3} title="Documento y concepto" hint="Fecha, qué trabajo se realizó y datos del contrato (opcionales)">
            <Field label="Fecha" span={3} required><input required type="date" value={form.issueDate} onChange={set('issueDate')} className={inputClass} /></Field>
            <Field label="Título del servicio" span={9}>{text('serviceTitle', { placeholder: 'Ej. Servicios de desarrollo de software' })}</Field>
            <Field label="Trabajo realizado" span={12} required>
              <textarea required rows={2} value={form.description} onChange={set('description')} className={inputClass}
                placeholder="Prestación de servicios conforme al contrato… para el desarrollo de…" />
            </Field>
            <Field label="Periodo — desde" span={3} action={
              <span className="text-[10px] text-[#0F2A5F] font-semibold whitespace-nowrap">
                <button type="button" onClick={() => setPeriod(0)} className="hover:underline">Este mes</button>
                {' · '}
                <button type="button" onClick={() => setPeriod(1)} className="hover:underline">Mes anterior</button>
              </span>
            }><input type="date" value={form.periodStart} onChange={set('periodStart')} className={inputClass} /></Field>
            <Field label="Periodo — hasta" span={3}><input type="date" min={form.periodStart} value={form.periodEnd} onChange={set('periodEnd')} className={inputClass} /></Field>
            <Field label="Referencia del contrato" span={3}>{text('contractReference', { placeholder: 'CPS-2026-859' })}</Field>
            <Field label="Interventor" span={3}>{text('supervisor', { placeholder: 'Jefe Sistemas y Comunicaciones' })}</Field>
            <Field label="No. de requisición" span={3}>{text('requisitionNumber')}</Field>
            <Field label="Fecha de requisición" span={3}><input type="date" value={form.requisitionDate} onChange={set('requisitionDate')} className={inputClass} /></Field>
          </Section>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
            <Section step={4} title="Valor y retención">
              <Field label="Valor total (COP)" span={8} required>
                <input required inputMode="numeric" value={amount ? amount.toLocaleString('es-CO') : ''} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                  placeholder="3.500.000" className={`${inputClass} text-base font-bold`} />
                {amount > 0 && <p className="text-[11px] text-gray-400 mt-1 uppercase leading-tight">{pesosToWords(amount)}</p>}
              </Field>
              <Field label="IVA" span={4}>{text('vatNote')}</Field>
              <div className={`col-span-12 rounded-md border p-3 ${withLetter ? 'border-[#0F2A5F]/40 bg-[#EEF1F8]' : 'border-gray-200 bg-gray-50'}`}>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={withLetter} onChange={e => setManualLetter(e.target.checked)} className="mt-1 accent-[#0F2A5F]" />
                  <span>
                    <span className="text-sm font-semibold text-gray-800 block">Incluir certificado bajo juramento para no practicar retención</span>
                    <span className="text-xs text-gray-500 block mt-0.5">
                      {baseValue === 0
                        ? 'Ingresa el valor y te sugerimos si hace falta el certificado.'
                        : withinZeroRate
                          ? `El valor mensual no supera 95 UVT (${formatCOP(MONTHLY_ZERO_RATE_LIMIT)}, UVT ${UVT_YEAR} = ${formatCOP(UVT)}): tarifa de retención 0% según el art. 383 E.T. El certificado respalda no practicarla.`
                          : `El valor mensual supera 95 UVT (${formatCOP(MONTHLY_ZERO_RATE_LIMIT)}): según la tabla del art. 383 E.T. sí aplica retención. Solo incluye el certificado si, depurados los aportes a salud y pensión, la base queda dentro del primer rango.`}
                    </span>
                    {manualLetter !== null && manualLetter !== withinZeroRate && baseValue > 0 && (
                      <button type="button" onClick={() => setManualLetter(null)} className="text-xs text-[#0F2A5F] hover:underline mt-1">
                        Volver a la sugerencia ({withinZeroRate ? 'con certificado' : 'sin certificado'})
                      </button>
                    )}
                  </span>
                </label>
                {withLetter && (
                  <div className="grid grid-cols-12 gap-x-3 gap-y-2.5 mt-3 pt-3 border-t border-[#0F2A5F]/20">
                    <Field label="Objeto del contrato" span={7} required>{text('contractObject', { required: true, placeholder: 'desarrollo web y móvil' })}</Field>
                    <Field label="Valor mensual del contrato" span={5}>
                      <input inputMode="numeric" value={monthlyValue ? monthlyValue.toLocaleString('es-CO') : ''} onChange={e => setForm(f => ({ ...f, monthlyValue: e.target.value }))}
                        placeholder={amount ? amount.toLocaleString('es-CO') : 'Igual al total'} className={inputClass} />
                    </Field>
                  </div>
                )}
              </div>
            </Section>

            <div className="space-y-3">
              <Section step={5} title="Información de pago">
                <Field label="Entidad financiera" span={6}>{text('bankName', { placeholder: 'Banco AV Villas' })}</Field>
                <Field label="Tipo de cuenta" span={6}>
                  <select value={form.accountType} onChange={set('accountType')} className={inputClass}>
                    {ACCOUNT_TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Número de cuenta" span={6}>{text('accountNumber', { inputMode: 'numeric' })}</Field>
                <div className="col-span-6 flex items-end pb-2">
                  <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                    <input type="checkbox" checked={holderIsContractor} onChange={e => setHolderIsContractor(e.target.checked)} className="accent-[#0F2A5F]" />
                    El titular es el prestador
                  </label>
                </div>
                {!holderIsContractor && (
                  <>
                    <Field label="Titular" span={6}>{text('accountHolder')}</Field>
                    <Field label="Cédula del titular" span={6}>{text('accountHolderDocument')}</Field>
                  </>
                )}
              </Section>

              <Section step={6} title="Firma" hint="Opcional · se recuerda en este navegador">
                <div className="col-span-12 flex items-center gap-4">
                  <div className="w-40 h-14 border border-dashed border-gray-300 rounded-lg flex items-center justify-center bg-gray-50 overflow-hidden">
                    {form.signature
                      ? <img src={form.signature} alt="Firma" className="max-h-full max-w-full object-contain" />
                      : <span className="text-xs text-gray-400">Sin firma</span>}
                  </div>
                  <div className="flex flex-col gap-1 text-sm">
                    <button type="button" onClick={() => setDrawingSignature(true)} className="text-left text-[#0F2A5F] font-semibold hover:underline">
                      {form.signature ? 'Dibujar de nuevo' : 'Dibujar firma'}
                    </button>
                    <label className="text-[#0F2A5F] font-semibold cursor-pointer hover:underline">
                      Subir imagen
                      <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={e => onSignature(e.target.files?.[0])} />
                    </label>
                    {form.signature && (
                      <button type="button" className="text-left text-gray-500 hover:underline"
                        onClick={() => { setForm(f => ({ ...f, signature: '' })); try { localStorage.removeItem(SIGNATURE_KEY); } catch { /* nada que limpiar */ } }}>
                        Quitar
                      </button>
                    )}
                  </div>
                </div>
                <label className="col-span-12 flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                  <input type="checkbox" checked={withSignature} onChange={e => setWithSignature(e.target.checked)} className="accent-[#0F2A5F]" />
                  Poner la firma en el documento
                  <span className="text-[11px] text-gray-400">(si no, queda el espacio en blanco para firmar a mano)</span>
                </label>
              </Section>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-gray-200 bg-white/95 px-4 py-3 backdrop-blur">
            <div className="flex items-center gap-6 min-w-0">
              <div>
                <p className="text-[11px] text-gray-400 uppercase tracking-wide">Valor total</p>
                <p className="text-lg font-bold text-[#0F2A5F] leading-tight">{amount ? formatCOP(amount) : '—'}</p>
              </div>
              {missing.length > 0
                ? <p className="text-xs text-amber-700 truncate">Falta: {missing.join(', ')}</p>
                : <p className="text-xs text-emerald-700">Listo para crear</p>}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={resetForm} className="text-sm text-gray-500 hover:underline">Limpiar</button>
              <button type="button" onClick={previewDraft}
                className="border border-[#0F2A5F] text-[#0F2A5F] font-bold rounded-lg px-6 py-2.5 text-sm hover:bg-[#EEF1F8] transition-colors">
                Visualizar documento
              </button>
              <div className="flex bg-gray-100 rounded-lg p-0.5 text-xs font-bold" role="group" aria-label="Formato de descarga">
                {(['pdf', 'docx'] as const).map(f => (
                  <button key={f} type="button" onClick={() => setFormat(f)}
                    className={`px-3 py-1.5 rounded-full transition-colors ${format === f ? 'bg-white text-[#0F2A5F] shadow-sm' : 'text-gray-500'}`}>{f === 'pdf' ? 'PDF' : 'Word'}</button>
                ))}
              </div>
              <button disabled={saving || missing.length > 0}
                className="bg-[#0F2A5F] text-white font-bold rounded-lg px-7 py-2.5 text-sm hover:bg-[#0A1D45] transition-colors disabled:opacity-40">
                {saving ? 'Generando…' : `${editing ? 'Guardar cambios' : 'Crear'} y descargar ${format === 'pdf' ? 'PDF' : 'Word'}`}
              </button>
            </div>
          </div>
        </form>
      )}

      {tab === 'history' && (
        <div className="space-y-3">
          <div className="admin-card p-4 grid grid-cols-12 gap-3 items-end max-sm:[&>*]:col-span-12">
            <div className="col-span-4"><label className={labelClass}>Nombre (prestador o cliente)</label>
              <input value={filters.name} onChange={setFilter('name')} placeholder="Buscar por nombre…" className={inputClass} /></div>
            <div className="col-span-2"><label className={labelClass}>No.</label>
              <input value={filters.idNumber} onChange={setFilter('idNumber')} inputMode="numeric" placeholder="Ej. 12" className={inputClass} /></div>
            <div className="col-span-2"><label className={labelClass}>Desde</label>
              <input type="date" value={filters.dateFrom} max={filters.dateTo || undefined} onChange={setFilter('dateFrom')} className={inputClass} /></div>
            <div className="col-span-2"><label className={labelClass}>Hasta</label>
              <input type="date" value={filters.dateTo} min={filters.dateFrom || undefined} onChange={setFilter('dateTo')} className={inputClass} /></div>
            <div className="col-span-2 pb-2">
              {hasFilters && <button onClick={() => { setFilters({ name: '', idNumber: '', dateFrom: '', dateTo: '' }); setPage(1); }} className="text-xs text-[#0F2A5F] font-semibold hover:underline">Limpiar filtros</button>}
            </div>
          </div>

          <div className={`admin-card overflow-hidden transition-opacity ${historyLoading ? 'opacity-60' : ''}`}>
            <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  {['No.', 'Prestador', 'Cliente', 'Fecha', 'Valor', 'Certificado', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[11px] font-bold text-gray-400 uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {history.results.map(a => (
                  <tr key={a.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-mono font-bold text-gray-600">{pad(a.consecutive)}</td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-semibold text-gray-900">{a.contractorName}</p>
                      <p className="text-xs text-gray-400 truncate max-w-[16rem]">{a.description}</p>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{a.clientName || '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-500 whitespace-nowrap">{formatLongDate(a.issueDate)}</td>
                    <td className="px-4 py-3 text-sm font-bold text-gray-900 whitespace-nowrap">{formatCOP(a.amount)}</td>
                    <td className="px-4 py-3 text-xs">
                      {a.noWithholdingLetter
                        ? <span className="bg-emerald-50 text-emerald-700 font-bold rounded-full px-2 py-0.5">Incluido</span>
                        : <span className="text-gray-400">No</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-3 text-xs font-semibold whitespace-nowrap">
                        <button onClick={() => openViewer(a, `Cuenta de cobro No. ${pad(a.consecutive)}`)} className="text-[#0F2A5F] hover:underline">Ver</button>
                        <button onClick={() => download(a, 'pdf')} className="text-gray-600 hover:underline">PDF</button>
                        <button onClick={() => download(a, 'docx')} className="text-gray-600 hover:underline">Word</button>
                        <button onClick={() => edit(a)} className="text-gray-600 hover:underline">Editar</button>
                        <button onClick={() => duplicate(a)} className="text-gray-600 hover:underline" title="Crear una nueva cuenta con estos datos">Duplicar</button>
                        <button onClick={() => remove(a)} className="text-red-600 hover:underline">Eliminar</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!historyLoading && history.results.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-gray-400">
                    {hasFilters ? 'Ninguna cuenta coincide con los filtros' : 'Aún no hay cuentas de cobro'}
                  </td></tr>
                )}
              </tbody>
            </table>
</div>
            <div className="px-4 py-2.5 border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">
              <span>{history.count} cuenta{history.count !== 1 ? 's' : ''} · página {Math.min(page, history.totalPages)} de {history.totalPages}</span>
              <div className="flex items-center gap-2">
                <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 rounded-lg border border-gray-200 text-gray-600 disabled:opacity-40 hover:bg-gray-50">Anterior</button>
                <button disabled={page >= history.totalPages} onClick={() => setPage(p => p + 1)} className="px-3 py-1 rounded-lg border border-gray-200 text-gray-600 disabled:opacity-40 hover:bg-gray-50">Siguiente</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {drawingSignature && (
        <SignaturePad onClose={() => setDrawingSignature(false)} onSave={dataUrl => { saveSignature(dataUrl); setDrawingSignature(false); }} />
      )}

      {viewer && <PdfViewer account={viewer.account} title={viewer.title} onClose={() => setViewer(null)} />}
    </div>
  );
}

function pick<T extends object, K extends keyof T>(source: T, keys: K[]): Pick<T, K> {
  return Object.fromEntries(keys.map(k => [k, source[k]])) as Pick<T, K>;
}
