import { useEffect, useState } from 'react';
import Combobox from '../../components/Combobox';
import { card } from '../../components/admin';
import { useMunicipios } from '../../components/DestinationFields';
import { DEPARTMENTS } from '../../data/colombia';
import { formatPrice } from '../../data/products';
import { apiFetch } from '../../services/http';

interface Quote { available: boolean; cost?: number | string; requires_quote?: boolean; estimate?: string; cash_on_delivery?: boolean }

/** Lo mismo que verá el cliente: comprueba una tarifa sin hacer un pedido. */
export default function QuoteTester() {
  const [department, setDepartment] = useState('');
  const [city, setCity] = useState('');
  const [subtotal, setSubtotal] = useState('50000');
  const [quote, setQuote] = useState<Quote | null>(null);
  const municipios = useMunicipios(department);

  useEffect(() => {
    setQuote(null);
    if (!department) return;
    let current = true;
    const query = new URLSearchParams({ department, city, subtotal: String(Number(subtotal) || 0) });
    apiFetch<Quote>(`/shipping/quote/?${query}`).then(q => { if (current) setQuote(q); }).catch(() => {});
    return () => { current = false; };
  }, [department, city, subtotal]);

  return (
    <section className={`${card} p-5`}>
      <h2 className="mb-4">Probar un envío</h2>
      <div className="grid gap-3">
        <Combobox label="Departamento" value={department} options={DEPARTMENTS} onChange={value => { setDepartment(value); setCity(''); }} />
        <Combobox label="Municipio" value={city} options={municipios} disabled={!department} onChange={setCity} />
        <label><span className="mb-1.5 block text-xs font-semibold text-gray-600">Valor de la compra</span>
          <input type="number" min={0} value={subtotal} onChange={e => setSubtotal(e.target.value)} className="h-11 w-full rounded-xl px-3 text-sm outline-none" /></label>
      </div>
      {quote && (
        <p role="status" className="mt-4 rounded-xl bg-cream px-4 py-3 text-sm text-ink">
          {!quote.available ? 'No hacemos envíos a ese lugar.'
            : quote.requires_quote ? 'El envío se cotiza aparte.'
              : <><b className="text-lg">{Number(quote.cost) === 0 ? 'Gratis' : formatPrice(Number(quote.cost))}</b> · {quote.estimate} · {quote.cash_on_delivery ? 'acepta contra entrega' : 'sin contra entrega'}</>}
        </p>
      )}
    </section>
  );
}
