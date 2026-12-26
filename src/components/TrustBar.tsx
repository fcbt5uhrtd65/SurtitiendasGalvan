import { Link } from 'react-router';
import { formatPrice } from '../data/products';
import { useFreeFrom } from '../hooks/useShipping';
import ubicacion from '../assets/trust/ubicacion.png';
import enviosGratis from '../assets/trust/envios-gratis.png';
import wompi from '../assets/trust/wompi.png';
import devoluciones from '../assets/trust/devoluciones.png';

const ITEMS = [
  { image: devoluciones, size: 'h-16', to: '/help#devoluciones', lead: 'Devoluciones', text: 'hasta 30 días después de recibir tu pedido' },
  { image: ubicacion, size: 'h-14', to: '/help#faq', lead: 'Asesoría', text: 'en diferentes canales' },
  { image: enviosGratis, size: 'h-20', to: '/help#envios', lead: 'Envío gratis', text: '' },
  { image: wompi, size: 'h-8', to: '/help#privacidad', lead: 'Paga seguro', text: 'con tarjeta, PSE, Nequi o contra entrega' },
];

export default function TrustBar() {
  const freeFrom = useFreeFrom();
  const items = ITEMS.map(item => item.image !== enviosGratis ? item
    : freeFrom ? { ...item, text: `por compras desde ${formatPrice(freeFrom)}` }
    : { ...item, lead: 'Envíos', text: 'a domicilio o recoge en tienda' });
  return (
    <section aria-label="Garantías de compra" className="mx-auto mt-16 max-w-7xl px-4 py-10 md:mt-24 md:px-6">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-4">
        {items.map(item => (
          <li key={item.lead}>
            <Link to={item.to} className="group flex flex-col items-center text-center">
              <span className="flex h-20 items-center justify-center transition-opacity group-hover:opacity-70">
                <img src={item.image} alt="" className={`${item.size} w-auto max-w-full object-contain`} />
              </span>
              <span className="mt-3 max-w-[16rem] text-sm leading-relaxed text-stone">
                <strong className="font-semibold text-ink">{item.lead}</strong> {item.text}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
