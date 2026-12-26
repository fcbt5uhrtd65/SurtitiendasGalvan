import { Link } from 'react-router';
import logo from '../assets/logo-claro.png';
import { MapPin } from './Icons';
import { useStore } from '../context/StoreContext';

const HELP_LINKS = [
  { label: 'Preguntas frecuentes', to: '/help#faq' },
  { label: 'Envíos y entregas', to: '/help#envios' },
  { label: 'Devoluciones', to: '/help#devoluciones' },
  { label: 'Política de privacidad', to: '/help#privacidad' },
  { label: 'Términos y condiciones', to: '/help#terminos' },
];
const COMPANY_LINKS = [
  { label: 'Nosotros', to: '/nosotros#nosotros' },
  { label: 'Trabaja con nosotros', to: '/nosotros#trabaja-con-nosotros' },
  { label: 'Blog', to: '/nosotros#blog' },
  { label: 'Contacto', to: '/nosotros#contacto' },
];
const SOCIALS = ['Instagram', 'Facebook', 'Twitter', 'YouTube'];
const PAYMENTS = ['Visa', 'Mastercard', 'PSE', 'Nequi', 'Daviplata', 'Efectivo'];

function Column({ title, links }: { title: string; links: { label: string; to: string }[] }) {
  return (
    <div>
      <h4 className="mb-4 text-[11px] font-medium uppercase tracking-[0.2em] text-bone">{title}</h4>
      <ul className="space-y-2.5">
        {links.map(link => (
          <li key={link.to}>
            <Link to={link.to} className="text-sm hover:text-bone hover:underline">{link.label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Footer() {
  const { categories } = useStore();

  return (
    <footer className="mt-24 bg-navy text-bone/70">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-16 md:grid-cols-5 md:px-6">
        <div className="col-span-2">
          <img src={logo} alt="Surtitiendas Galván" className="-ml-1 h-20 w-auto" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">
            Papelería, belleza, libros, pinturas y artículos para el hogar. Desde 1998.
          </p>
          <address className="mt-4 flex gap-2.5 text-sm not-italic leading-relaxed">
            <span aria-hidden className="mt-0.5 flex-none text-bone"><MapPin size={16} /></span>
            <span>
              Calle 32 # 42D - 11, Barranquilla<br />
              Tel. <a href="tel:+573046377598" className="hover:text-bone hover:underline">304 637 7598</a><br />
              NIT 900271306-5
            </span>
          </address>
          <ul className="mt-6 flex max-w-xs flex-wrap justify-between gap-x-3 gap-y-2 border-t border-bone/15 pt-4 text-[11px] uppercase tracking-[0.1em]">
            {SOCIALS.map(network => <li key={network}>{network}</li>)}
          </ul>
        </div>
        <Column title="Tienda" links={categories.map(c => ({ label: c.name, to: `/categories/${c.slug}` }))} />
        <Column title="Ayuda" links={HELP_LINKS} />
        <Column title="La empresa" links={COMPANY_LINKS} />
      </div>

      <div className="border-t border-bone/15">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 pb-24 md:flex-row md:px-6 md:pb-6">
          <p className="text-xs">© 2026 Surtitiendas Galván</p>
          <ul aria-label="Medios de pago" className="flex flex-wrap justify-center gap-2">
            {PAYMENTS.map(method => (
              <li key={method} className="border border-bone/25 px-2.5 py-1 text-[11px]">{method}</li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
