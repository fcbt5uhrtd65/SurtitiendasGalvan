import { Link, useLocation } from 'react-router';
import { useStore } from '../context/StoreContext';
import { Home as HomeIcon, Grid, Package, ShoppingCart, User } from './Icons';

// "paths": páginas que pertenecen a cada sección.
const ITEMS = [
  { to: '/home', Icon: HomeIcon, label: 'Inicio', paths: ['/home'] },
  { to: '/categories', Icon: Grid, label: 'Categorías', paths: ['/categories'] },
  { to: '/cart', Icon: ShoppingCart, label: 'Carrito', paths: ['/cart', '/checkout', '/order-confirmed'] },
  { to: '/products', Icon: Package, label: 'Productos', paths: ['/products', '/product', '/search'] },
  { to: '/account', Icon: User, label: 'Mi cuenta', paths: ['/account', '/profile', '/orders', '/addresses', '/login', '/register'] },
];
const CART = 2;

/** Barra del celular: la bola roja se desliza hasta la sección en la que está el cliente. */
export default function MobileNav() {
  const { cartCount } = useStore();
  const { pathname } = useLocation();

  const found = pathname === '/' ? 0 : ITEMS.findIndex(i => i.paths.some(p => pathname === p || pathname.startsWith(`${p}/`)));
  // En las demás páginas (un producto, la ayuda…) la bola descansa en el carrito.
  const active = found < 0 ? CART : found;
  const { Icon: ActiveIcon } = ITEMS[active];

  const badge = (
    <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-[999px] border-2 border-brand-red bg-white px-1 text-[10px] font-bold leading-none text-brand-red">
      {cartCount > 9 ? '9+' : cartCount}
    </span>
  );

  return (
    <nav aria-label="Navegación" className="fixed inset-x-3 z-40 md:hidden" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
      <div className="relative grid h-16 grid-cols-5 rounded-[26px] bg-navy shadow-[0_8px_26px_rgba(15,42,95,0.4)]">
        {/* Bola roja */}
        <span
          aria-hidden
          className="pointer-events-none absolute -top-6 z-10 -translate-x-1/2 transition-[left] duration-500 ease-[cubic-bezier(.34,1.4,.64,1)] motion-reduce:transition-none"
          style={{ left: `${active * 20 + 10}%` }}
        >
          {/* La "key" reinicia el salto al cambiar de sección o de cantidad */}
          <span key={`${active}-${cartCount}`} className="cart-pop relative flex h-14 w-14 items-center justify-center rounded-[50%] bg-brand-red text-white shadow-lg ring-[5px] ring-white">
            <ActiveIcon size={24} />
            {active === CART && cartCount > 0 && badge}
          </span>
        </span>

        {ITEMS.map(({ to, Icon, label }, i) => {
          const here = i === active;
          return (
            <Link key={to} to={to} aria-current={here ? 'page' : undefined}
              aria-label={i === CART ? `Carrito, ${cartCount} productos` : undefined}
              className="flex min-w-0 flex-col items-center justify-end gap-1 pb-2 outline-none">
              <span className={`relative text-white/70 transition-opacity ${here ? 'opacity-0' : 'opacity-100'}`}>
                <Icon size={22} />
                {i === CART && !here && cartCount > 0 && badge}
              </span>
              <span className={`max-w-full truncate text-[10px] ${here ? 'font-bold text-white' : 'font-medium text-white/70'}`}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
