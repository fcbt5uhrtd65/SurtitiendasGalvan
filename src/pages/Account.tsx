import ReferralCard from '../components/ReferralCard';
import { orderRef } from '../utils/orderRef';
import { Link, useNavigate } from 'react-router';
import { useStore } from '../context/StoreContext';
import { STAFF_ROLES } from '../context/AdminContext';
import { formatPrice } from '../data/products';
import { LOYALTY_MILESTONE_ORDER_NUMBER, ORDER_STATUS_LABELS, countValidPurchases, isSale } from '../services/orders.service';
import { Package, Heart, MapPin, CreditCard, Gift, Bell, HelpCircle, LogOut, ChevronRight, User, Shield } from '../components/Icons';

const LINKS = [
  { icon: User, label: 'Mi perfil y contraseña', to: '/profile' },
  { icon: Package, label: 'Mis pedidos', to: '/orders' },
  { icon: Heart, label: 'Mis favoritos', to: '/favorites' },
  { icon: MapPin, label: 'Direcciones', to: '/addresses' },
  { icon: CreditCard, label: 'Métodos de pago', to: '/payment-methods' },
  { icon: Gift, label: 'Fidelidad', to: '/coupons' },
  { icon: Bell, label: 'Notificaciones', to: '/notifications' },
  { icon: HelpCircle, label: 'Ayuda', to: '/help' },
];

const heading = 'text-xs font-semibold uppercase tracking-[0.18em] text-navy';
const textLink = 'border-b border-ink pb-0.5 text-xs text-ink hover:border-navy hover:text-navy';

export default function Account() {
  const navigate = useNavigate();
  const { currentUser, logout, orders, favorites, products } = useStore();

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-sm px-6 py-20 text-center">
        <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center border border-line text-navy"><User size={24} /></span>
        <h1 className="mb-2 text-3xl text-navy">Mi cuenta</h1>
        <p className="mb-8 text-sm text-stone">Inicia sesión para ver tus pedidos y favoritos.</p>
        <Link to="/login" className="btn-dark w-full py-4 text-sm">Iniciar sesión</Link>
        <Link to="/register" className="btn-soft mt-3 w-full py-4 text-sm">Crear cuenta</Link>
      </div>
    );
  }

  const validPurchases = countValidPurchases(orders);
  const earned = validPurchases >= LOYALTY_MILESTONE_ORDER_NUMBER;
  const totalSpent = orders.filter(isSale).reduce((sum, o) => sum + o.total, 0);
  const saved = products.filter(p => favorites.includes(p.id));
  const stats = [
    { label: 'Pedidos', value: String(orders.length), to: '/orders' },
    { label: 'Total comprado', value: formatPrice(totalSpent), to: '/orders' },
    { label: 'Favoritos', value: String(favorites.length), to: '/favorites' },
  ];
  const signOut = () => { logout(); navigate('/home'); };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-12">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="min-w-0">
          <p className={heading}>Mi cuenta</p>
          <h1 className="mt-2 text-3xl text-navy md:text-4xl">Hola, {currentUser.name.split(' ')[0]}</h1>
          <p className="mt-1 truncate text-sm text-stone">{currentUser.email}{currentUser.city && ` · ${currentUser.city}`}</p>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          {STAFF_ROLES.has(currentUser.role) && (
            <button type="button" onClick={() => navigate('/admin')} className="flex items-center gap-2 rounded-md bg-navy px-4 py-2.5 text-xs font-semibold text-white">
              <Shield size={14} /> Ir al panel
            </button>
          )}
          <button type="button" onClick={signOut} className="flex items-center gap-2 text-sm text-stone hover:text-brand-red">
            <LogOut size={15} /> Cerrar sesión
          </button>
        </div>
      </header>

      <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Secciones de mi cuenta" className="order-2 lg:order-1">
          <ul className="border-t border-line lg:border-t-0">
            {LINKS.map(({ icon: Icon, label, to }) => (
              <li key={to} className="border-b border-line">
                <Link to={to} className="group flex items-center gap-3 py-3.5 text-sm text-ink hover:text-navy">
                  <span className="text-stone group-hover:text-navy"><Icon size={17} /></span>
                  <span className="flex-1">{label}</span>
                  <span className="text-stone/50 transition-transform group-hover:translate-x-1"><ChevronRight size={14} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="order-1 min-w-0 space-y-10 lg:order-2">
          <dl className="grid grid-cols-3 divide-x divide-line border border-line">
            {stats.map(stat => (
              <Link key={stat.label} to={stat.to} className="min-w-0 px-3 py-5 hover:bg-cream md:px-6">
                <dt className="text-[10px] uppercase tracking-[0.14em] text-stone">{stat.label}</dt>
                <dd className="mt-1 text-[15px] font-semibold text-navy sm:text-xl md:text-2xl">{stat.value}</dd>
              </Link>
            ))}
          </dl>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className={heading}>Últimos pedidos</h2>
              {orders.length > 0 && <Link to="/orders" className={textLink}>Ver todos</Link>}
            </div>
            {orders.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-4 bg-cream px-6 py-7">
                <p className="text-sm text-stone">Todavía no tienes pedidos.</p>
                <Link to="/products" className="rounded-md bg-navy px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-white">Empezar a comprar</Link>
              </div>
            ) : (
              <ul className="divide-y divide-line border border-line">
                {orders.slice(0, 3).map(order => (
                  <li key={order.id}>
                    <Link to="/orders" className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-cream">
                      <span>
                        <span className="block text-sm font-semibold text-ink">Pedido #{orderRef(order)}</span>
                        <span className="block text-xs text-stone">{order.date} · {order.items.length} {order.items.length === 1 ? 'producto' : 'productos'}</span>
                      </span>
                      <span className={`text-xs font-semibold ${order.status === 'CANCELADO' ? 'text-brand-red' : 'text-navy'}`}>{ORDER_STATUS_LABELS[order.status]}</span>
                      <span className="text-sm font-semibold text-ink">{formatPrice(order.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="border border-line p-5 md:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className={heading}>Tu regalo de fidelidad</h2>
              <p className="text-xs text-stone">{Math.min(validPurchases, LOYALTY_MILESTONE_ORDER_NUMBER)} de {LOYALTY_MILESTONE_ORDER_NUMBER} compras</p>
            </div>
            <p className="mt-2 text-sm text-stone">{earned ? 'Ya usaste tu 10% de regalo. ¡Gracias por volver!' : `10% de descuento en tu compra número ${LOYALTY_MILESTONE_ORDER_NUMBER}.`}</p>
            <div className="mt-4 flex gap-1" aria-hidden>
              {Array.from({ length: LOYALTY_MILESTONE_ORDER_NUMBER }, (_, i) => (
                <span key={i} className={`h-1.5 flex-1 ${i < validPurchases ? 'bg-brand-red' : 'bg-line'}`} />
              ))}
            </div>
          </section>

          <ReferralCard />

          {saved.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className={heading}>Guardados</h2>
                <Link to="/favorites" className={textLink}>Ver todos</Link>
              </div>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {saved.slice(0, 4).map(p => (
                  <li key={p.id} className="min-w-0 border border-line p-3">
                    <Link to={`/product/${p.id}`}>
                      <img src={p.image} alt={p.name} loading="lazy" className="h-28 w-full object-contain" />
                      <p className="mt-2 truncate text-xs text-stone">{p.name}</p>
                      <p className="text-sm font-semibold text-ink">{formatPrice(p.price)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
