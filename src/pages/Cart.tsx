import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/products';
import { categoryImage } from '../data/editorial';
import { useDestination, useFreeFrom, useQuote } from '../hooks/useShipping';
import DestinationFields from '../components/DestinationFields';
import { LOYALTY_MILESTONE_ORDER_NUMBER, LOYALTY_DISCOUNT_RATE, countValidPurchases } from '../services/orders.service';
import { checkCode } from '../services/sales.service';
import { ApiError } from '../services/http';
import ProductCarousel from '../components/ProductCarousel';
import SectionHeading from '../components/SectionHeading';
import FreeShippingBar from '../components/FreeShippingBar';
import LoyaltyBanner from '../components/LoyaltyBanner';
import { Plus, Minus, Trash, ChevronDown, Truck, Gift } from '../components/Icons';

const card = 'rounded-2xl bg-white shadow-[0_2px_22px_rgba(0,0,0,0.08)]';

function Accordion({ icon, title, children, className = '' }: { icon: ReactNode; title: string; children: ReactNode; className?: string }) {
  return (
    <details className={`group ${className}`}>
      <summary className="flex cursor-pointer list-none items-center gap-4 p-5 text-xs font-bold uppercase tracking-[0.16em] text-ink [&::-webkit-details-marker]:hidden">
        {icon}
        <span className="flex-1">{title}</span>
        <span className="transition-transform group-open:rotate-180"><ChevronDown size={18} /></span>
      </summary>
      <div className="px-5 pb-5 text-sm text-ink">{children}</div>
    </details>
  );
}

export default function Cart() {
  const navigate = useNavigate();
  const { cart, products, categories, orders, removeFromCart, updateQty, cartTotal, currentUser } = useStore();

  const [destination, setDestination] = useDestination();
  const quote = useQuote(destination, cartTotal);
  const generalFreeFrom = useFreeFrom();
  const empty = cart.length === 0;
  const units = cart.reduce((s, i) => s + i.quantity, 0);

  const [codeText, setCodeText] = useState(() => sessionStorage.getItem('sg_codigo') ?? '');
  const [code, setCode] = useState<{ code: string; amount: number; subtotal: number } | null>(null);
  const [codeError, setCodeError] = useState('');

  const applyCode = async () => {
    setCodeError('');
    try {
      const result = await checkCode(codeText.trim(), cartTotal);
      sessionStorage.setItem('sg_codigo', result.code);
      setCode({ code: result.code, amount: Number(result.amount), subtotal: cartTotal });
    } catch (e) {
      setCode(null);
      sessionStorage.removeItem('sg_codigo');
      setCodeError(e instanceof ApiError ? e.message : 'No se pudo revisar el código.');
    }
  };

  // Si cambia el carrito, el código guardado se vuelve a calcular.
  useEffect(() => {
    if (cartTotal > 0 && sessionStorage.getItem('sg_codigo')) applyCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartTotal]);

  const shipping = !empty && quote?.available ? quote.cost : 0;
  const isLoyaltyMilestone = countValidPurchases(orders) + 1 === LOYALTY_MILESTONE_ORDER_NUMBER;
  const loyalty = isLoyaltyMilestone ? Math.round(cartTotal * LOYALTY_DISCOUNT_RATE) : 0;
  const codeAmount = !empty && code && code.subtotal === cartTotal ? code.amount : 0;
  const discount = Math.max(loyalty, codeAmount);
  const total = cartTotal + shipping - discount;
  const suggested = products.filter(p => !cart.find(i => i.product.id === p.id) && p.stock > 0 && p.image.startsWith('/')).slice(0, 8);

  // Dos accesos para empezar a comprar cuando no hay nada en el carrito.
  const shortcuts = ['papeleria', 'facial'].flatMap(slug => {
    const category = categories.find(c => c.slug === slug);
    if (!category) return [];
    const image = slug === 'facial' ? categoryImage(slug) : products.find(p => p.categoryId === slug && p.image.startsWith('/'))?.image;
    return [{ slug, name: category.name, image }];
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-6">
      <h1 className="mb-8 text-center text-base font-bold uppercase tracking-[0.2em] text-navy md:text-lg">Tu carrito ({units})</h1>

      <div className="grid items-start gap-10 lg:grid-cols-[1fr_400px]">
        <div>
          {empty ? (
            <div className="text-center">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mx-auto text-ink">
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /><path d="m12 13-1-1 2-2-3-3 2-2" />
              </svg>
              <p className="mt-3 text-2xl text-ink">¡Tu carrito está vacío!</p>
              <p className="mt-2 text-sm text-stone">¿Buscas ideas? Mira nuestra papelería o los productos para el cuidado de tu piel.</p>
              <div className="mt-10 flex justify-center gap-8 md:gap-16">
                {shortcuts.map(item => (
                  <Link key={item.slug} to={`/categories/${item.slug}`} className="group w-40">
                    <div className="flex aspect-square items-center justify-center">
                      {item.image && <img src={item.image} alt="" className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105" />}
                    </div>
                    <p className="mt-6 text-sm uppercase tracking-[0.18em] text-ink group-hover:text-brand-red">{item.name}</p>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <ul className="space-y-4">
              {cart.map(({ product, quantity }) => (
                <li key={product.variantId} className={`${card} flex flex-col gap-4 p-4 sm:flex-row sm:items-center`}>
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <Link to={`/product/${product.id}`} className="flex-shrink-0">
                      <img src={product.image} alt={product.name} className="h-24 w-24 object-contain" />
                    </Link>
                    <div className="min-w-0">
                      <p className="text-xs text-stone">{product.brand}</p>
                      <p className="text-sm leading-snug text-ink">{product.name}</p>
                      <p className="mt-1 text-sm text-stone">{formatPrice(product.price)} c/u</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="flex items-center rounded-lg border border-line">
                      <button aria-label="Quitar una unidad" onClick={() => updateQty(product.variantId, quantity - 1)} className="flex h-9 w-9 items-center justify-center"><Minus size={12} /></button>
                      <span className="w-8 text-center text-sm font-bold">{quantity}</span>
                      <button aria-label="Agregar una unidad" disabled={quantity >= product.stock} onClick={() => updateQty(product.variantId, quantity + 1)} className="flex h-9 w-9 items-center justify-center disabled:opacity-30"><Plus size={12} /></button>
                    </div>
                    <p className="w-24 text-right text-base font-bold text-ink">{formatPrice(product.price * quantity)}</p>
                    <button aria-label={`Quitar ${product.name}`} onClick={() => removeFromCart(product.variantId)} className="text-stone hover:text-brand-red"><Trash size={16} /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-5">
          {currentUser ? <LoyaltyBanner orders={orders} /> : (
            <Link to="/register" className="flex items-center overflow-hidden rounded-2xl bg-gradient-to-r from-[#ffe3e8] to-[#e6ebfa] shadow-sm">
              <img src="/ayuda/premio.webp" alt="" className="h-24 w-24 flex-shrink-0 bg-white object-contain p-1" />
              <p className="px-4 text-center text-sm text-ink">Este pedido puede darte más: crea tu cuenta y en tu compra 10 tienes 10 % de descuento.</p>
            </Link>
          )}

          <Accordion icon={<Gift size={20} />} title="Cupón" className="rounded-2xl bg-[#dfe5f5]">
            <div className="flex gap-2">
              <input value={codeText} onChange={e => setCodeText(e.target.value.toUpperCase())} onKeyDown={e => { if (e.key === 'Enter') applyCode(); }}
                placeholder="Código de descuento" aria-label="Código de descuento" className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 outline-none focus:border-navy" />
              <button type="button" onClick={applyCode} disabled={empty || !codeText.trim()} className="rounded-lg bg-navy px-4 text-xs font-bold uppercase text-white disabled:opacity-40">Aplicar</button>
            </div>
            {empty && <p className="mt-2 text-xs text-stone">Agrega productos para usar tu código.</p>}
            {codeError && <p role="alert" className="mt-2 text-xs text-red-600">{codeError}</p>}
            {codeAmount > 0 && <p className="mt-2 text-xs text-emerald-700">Código {code?.code}: ahorras {formatPrice(codeAmount)}{loyalty >= codeAmount && '. Tu descuento de fidelidad es mayor y es el que se aplica'}.</p>}
          </Accordion>

          <div className={`${card} p-6`}>
            <div className="flex justify-between text-base text-ink"><span>Subtotal</span><span className="font-bold">{formatPrice(cartTotal)}</span></div>
            {!empty && (
              <div className="mt-2 flex justify-between text-sm text-stone">
                <span>Envío</span>
                <span>{!quote?.available ? 'Elige tu ubicación' : shipping === 0 ? 'Gratis' : formatPrice(shipping)}</span>
              </div>
            )}
            {!empty && discount > 0 && (
              <div className="mt-2 flex justify-between text-sm text-emerald-700">
                <span>{codeAmount > loyalty ? `Código ${code?.code}` : 'Descuento fidelidad (10ª compra)'}</span>
                <span className="font-bold">-{formatPrice(discount)}</span>
              </div>
            )}
            <div className="mt-4 flex justify-between border-t border-line pt-4 text-lg font-bold text-ink"><span>Total</span><span>{formatPrice(total)}</span></div>
            <button onClick={() => navigate('/checkout')} disabled={empty}
              className="btn-dark mt-4 w-full py-4 text-sm">
              Finalizar compra
            </button>
          </div>

          <p className="px-4 text-center text-sm text-ink">
            <span className="font-bold uppercase text-brand-red">¿Necesitas ayuda?</span> Estamos para ti.{' '}
            <Link to="/help" className="underline underline-offset-2">Ver el centro de ayuda</Link>
          </p>

          <div className={`${card} divide-y divide-line`}>
            <Accordion icon={<Truck size={22} />} title="Envío a tu municipio">
              <DestinationFields value={destination} onChange={setDestination} className="space-y-3" />
              {quote && (
                <p className={`mt-3 ${quote.available ? 'text-stone' : 'font-bold text-red-600'}`}>
                  {quote.available ? `Llega en ${quote.estimate}.` : 'Todavía no hacemos envíos a ese lugar.'}
                </p>
              )}
              {!empty && <div className="mt-3"><FreeShippingBar cartTotal={cartTotal} freeFrom={quote?.available ? quote.freeFrom : generalFreeFrom} /></div>}
            </Accordion>
            <Accordion icon={<Gift size={22} />} title="Cambios y devoluciones">
              Tienes hasta 30 días después de recibir tu pedido. <Link to="/help#devoluciones" className="underline">Ver condiciones</Link>
            </Accordion>
          </div>
        </div>
      </div>

      {suggested.length > 0 && (
        <section className="mt-20">
          <SectionHeading title="También te puede gustar" />
          <ProductCarousel products={suggested} />
        </section>
      )}
    </div>
  );
}
