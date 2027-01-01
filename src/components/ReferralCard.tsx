import { useEffect, useState } from 'react';
import { ApiError } from '../services/http';
import { myReferral, redeemReferral, type MyReferral } from '../services/sales.service';

export default function ReferralCard() {
  const [data, setData] = useState<MyReferral | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => { myReferral().then(setData).catch(() => {}); }, []);
  if (!data) return null;

  const redeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    try {
      setData(await redeemReferral(code.trim()));
      setMessage('Código registrado.');
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'No se pudo registrar el código.');
    }
  };

  return (
    <section className="border border-line p-5">
      <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-navy">Recomienda la tienda</h2>
      <p className="mt-3 text-sm text-stone">Comparte tu código con quien no haya comprado todavía.</p>
      <p className="mt-2 inline-block select-all border border-dashed border-navy px-4 py-2 text-lg font-bold tracking-widest text-navy">{data.code}</p>
      <p className="mt-2 text-xs text-stone">Personas que lo han usado: {data.invited}</p>
      {data.can_redeem && !data.redeemed && (
        <form onSubmit={redeem} className="mt-4 flex gap-2">
          <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="¿Te recomendaron? Escribe el código" aria-label="Código de recomendación" className="min-w-0 flex-1 border border-line px-3 py-2 text-sm outline-none focus:border-navy" />
          <button disabled={!code.trim()} className="bg-navy px-4 text-sm font-semibold text-white disabled:opacity-40">Usar</button>
        </form>
      )}
      {message && <p role="status" className="mt-2 text-sm text-ink">{message}</p>}
    </section>
  );
}
