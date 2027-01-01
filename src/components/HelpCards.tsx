import { Link } from 'react-router';
import logo from '../assets/logo.png';
import { BUSINESS } from '../data/company';
import { useStore } from '../context/StoreContext';
import SectionHeading from './SectionHeading';
import { Truck } from './Icons';

const MAPS = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${BUSINESS.address}, ${BUSINESS.city}, Colombia`)}`;

/** "¿Cómo podemos ayudarte?": accesos a la empresa, la tienda física, la fidelidad y los envíos. */
export default function HelpCards() {
  const { currentUser } = useStore();
  const cards = [
    { title: 'Conócenos', text: 'Quiénes somos y qué encuentras en Surtitiendas Galván.', to: '/nosotros', button: 'Saber más', tint: '#fdf0c4', image: '/ayuda/conocenos.webp' },
    { title: 'Visítanos', text: `${BUSINESS.address}, ${BUSINESS.city}.`, href: MAPS, button: 'Cómo llegar', tint: '#f1f2f6', image: logo },
    { title: 'Premio de fidelidad', text: 'Tu compra número 10 lleva 10 % de descuento, automático.', to: currentUser ? '/account' : '/register', button: currentUser ? 'Ver mis compras' : 'Crear cuenta', tint: '#ffdee4', image: '/ayuda/premio.webp' },
    { title: 'Envíos', text: 'Mira a dónde llegamos, cuánto cuesta y cuánto demora.', to: '/help#envios', button: 'Ver envíos', tint: '#dfe5f5' },
  ];
  const buttonCls = 'btn-soft mt-auto w-full px-3 py-3.5 text-xs md:text-sm';

  return (
    <section aria-label="Ayuda" className="mx-auto max-w-7xl px-4 pt-16 md:px-6 md:pt-24">
      <SectionHeading title="¿Cómo podemos ayudarte?" boldLast />
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-4 md:gap-x-8">
        {cards.map(card => (
          <article key={card.title} className="flex flex-col items-center text-center">
            <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl p-4" style={{ backgroundColor: card.tint }}>
              {card.image
                ? <img src={card.image} alt="" loading="lazy" className="h-full w-full object-contain mix-blend-multiply" />
                : <span className="text-navy [&>svg]:h-24 [&>svg]:w-24 md:[&>svg]:h-32 md:[&>svg]:w-32"><Truck /></span>}
            </div>
            <h3 className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-navy md:text-sm">{card.title}</h3>
            <p className="mb-5 mt-3 text-sm leading-relaxed text-ink">{card.text}</p>
            {card.href
              ? <a href={card.href} target="_blank" rel="noreferrer" className={buttonCls}>{card.button}</a>
              : <Link to={card.to!} className={buttonCls}>{card.button}</Link>}
          </article>
        ))}
      </div>
    </section>
  );
}
