import { Link } from 'react-router';
import { LOYALTY_DISCOUNT_RATE, LOYALTY_MILESTONE_ORDER_NUMBER } from '../services/orders.service';

export const authTitle = 'text-center text-lg font-bold uppercase tracking-[0.16em] text-ink';
export const authButton = 'w-full rounded-xl bg-navy py-3.5 text-sm font-bold uppercase tracking-wide text-white transition-colors hover:bg-navy-dark disabled:opacity-50';
export const authInput = (hasError = false) =>
  `w-full rounded-xl border bg-white px-4 py-4 text-sm outline-none transition-colors ${hasError ? 'border-red-400' : 'border-gray-300 focus:border-navy'}`;

/** Campo con el nombre montado sobre el borde. */
export function AuthField({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="relative pt-2">
      <span className="pointer-events-none absolute left-3 top-0 z-10 bg-white px-1.5 text-xs text-ink">{label}</span>
      {children}
      {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

const BENEFITS = [
  { icon: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13" /><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" /><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" /></>, title: 'Premio por fidelidad', text: `Tu compra número ${LOYALTY_MILESTONE_ORDER_NUMBER} lleva ${LOYALTY_DISCOUNT_RATE * 100} % de descuento.` },
  { icon: <><path d="m16 16 2 2 4-4" /><path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14" /><path d="m7.5 4.27 9 5.15" /><polyline points="3.29 7 12 12 20.71 7" /><line x1="12" x2="12" y1="22" y2="12" /></>, title: 'Sigue tus pedidos', text: 'Mira en qué va cada compra y su guía de envío.' },
  { icon: <><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></>, title: 'Compra más rápido', text: 'Guarda tus direcciones y no vuelvas a escribirlas.' },
  { icon: <><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></>, title: 'Tus favoritos', text: 'Guarda lo que te gusta para después.' },
];

/** Dos paneles: el formulario y, al lado, por qué vale la pena tener cuenta. */
export default function AuthLayout({ children, register = false }: { children: React.ReactNode; register?: boolean }) {
  const panel = 'rounded-2xl border border-white/70 bg-white/70 p-5 backdrop-blur sm:p-6';
  return (
    <div className="relative overflow-hidden bg-white px-4 py-10 md:py-14">
      <div aria-hidden className="absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-brand-red/15 blur-3xl" />
      <div aria-hidden className="absolute -right-24 bottom-0 h-[28rem] w-[28rem] rounded-full bg-navy/15 blur-3xl" />
      <div className="relative mx-auto grid max-w-4xl items-stretch gap-4 md:grid-cols-2">
        <div className={panel}>{children}</div>
        <aside className={`${panel} flex flex-col`}>
          <h2 className={authTitle}>{register ? '¿Ya tienes cuenta?' : 'Crea tu cuenta y gana'}</h2>
          <p className="mt-5 text-center text-sm leading-relaxed text-ink/75">
            {register ? 'Ingresa para ver tus pedidos, direcciones y favoritos.' : 'Registrarte es gratis y te toma un minuto.'}
          </p>
          <Link to={register ? '/login' : '/register'} className={`${authButton} mt-5 block text-center`}>
            {register ? 'Iniciar sesión' : 'Crear cuenta'}
          </Link>
          <ul className="mt-5 flex-1 divide-y divide-line rounded-xl bg-white px-5 shadow-md">
            {BENEFITS.map(({ icon, title, text }) => (
              <li key={title} className="flex items-center gap-4 py-4">
                <span aria-hidden className="flex h-11 w-11 flex-none items-center justify-center rounded-lg bg-cream text-navy">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
                </span>
                <span>
                  <span className="block text-sm font-semibold text-ink">{title}</span>
                  <span className="block text-sm text-ink/70">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
