import { Link } from 'react-router';
import { BUSINESS } from '../data/company';
import { useStore } from '../context/StoreContext';
import SectionHeading from './SectionHeading';

const MAPS = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${BUSINESS.address}, ${BUSINESS.city}, Colombia`)}`;

/** "¿Cómo podemos ayudarte?": accesos a la empresa, la tienda física, la fidelidad y los envíos. */
export default function HelpCards() {
  const { currentUser } = useStore();
  const cards = [
    { title: 'Conócenos', text: 'Quiénes somos y qué encuentras en Surtitiendas Galván.', to: '/nosotros', button: 'Saber más' },
    { title: 'Visítanos', text: `${BUSINESS.address}, ${BUSINESS.city}.`, href: MAPS, button: 'Cómo llegar' },
    { title: 'Premio de fidelidad', text: 'Tu compra número 10 lleva 10 % de descuento, automático.', to: currentUser ? '/account' : '/register', button: currentUser ? 'Ver mis compras' : 'Crear cuenta' },
    { title: 'Envíos', text: 'Mira a dónde llegamos, cuánto cuesta y cuánto demora.', to: '/help#envios', button: 'Ver envíos' },
  ];
  const buttonCls = 'btn-soft mt-auto w-full px-3 py-3 text-xs md:py-3.5 md:text-sm';

  return (
    <section aria-label="Ayuda" className="mx-auto max-w-7xl px-4 pt-16 md:px-6 md:pt-24">
      <SectionHeading title="¿Cómo podemos ayudarte?" boldLast />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {cards.map(card => (
          <article key={card.title} className="flex flex-col items-center rounded-2xl bg-cream px-3 py-5 text-center md:px-5 md:py-8">
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-navy md:text-sm">{card.title}</h3>
            <p className="mb-4 mt-2 text-sm md:mb-6 md:mt-3 leading-relaxed text-ink">{card.text}</p>
            {card.href
              ? <a href={card.href} target="_blank" rel="noreferrer" className={buttonCls}>{card.button}</a>
              : <Link to={card.to!} className={buttonCls}>{card.button}</Link>}
          </article>
        ))}
      </div>
    </section>
  );
}
