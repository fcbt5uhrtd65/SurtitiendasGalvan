import { useNavigate } from 'react-router';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/products';
import { useDestination, useFreeFrom, useQuote } from '../hooks/useShipping';
import DestinationFields from '../components/DestinationFields';
import { LOYALTY_MILESTONE_ORDER_NUMBER, LOYALTY_DISCOUNT_RATE, countValidPurchases } from '../services/orders.service';
import ProductCarousel from '../components/ProductCarousel';
import FreeShippingBar from '../components/FreeShippingBar';
import LoyaltyBanner from '../components/LoyaltyBanner';
import { Plus, Minus, Trash, ChevronRight } from '../components/Icons';

export default function Cart() {
  const navigate = useNavigate();
  const { cart, products, orders, removeFromCart, updateQty, cartTotal } = useStore();

  const [destination, setDestination] = useDestination();
  const quote = useQuote(destination, cartTotal);
  const generalFreeFrom = useFreeFrom();
  const shipping = quote?.available ? quote.cost : 0;
  const isLoyaltyMilestone = countValidPurchases(orders) + 1 === LOYALTY_MILESTONE_ORDER_NUMBER;
  const discount = isLoyaltyMilestone ? Math.round(cartTotal * LOYALTY_DISCOUNT_RATE) : 0;
  const total = cartTotal + shipping - discount;
  const suggested = products.filter(p => !cart.find(i => i.product.id === p.id)).slice(0, 4);

  if (cart.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-20">
        <div className="max-w-sm mx-auto text-center">
          <div className="w-16 h-16 border border-gray-200 flex items-center justify-center mx-auto mb-6">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Carrito vacío</h2>
          <p className="text-sm text-gray-400 mb-6">Agrega productos para comenzar tu compra</p>
          <button onClick={() => navigate('/home')} className="bg-[#0F2A5F] text-white font-bold rounded-full px-8 py-2.5 text-sm hover:bg-[#0A1D45] transition-colors">
            Explorar catálogo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-gray-400 mb-6">
        <button onClick={() => navigate('/home')} className="hover:text-gray-700">Inicio</button>
        <ChevronRight size={12} />
        <span className="text-gray-700 font-medium">Carrito</span>
      </nav>

      <h1 className="text-2xl font-bold text-gray-900 mb-8">
        Mi carrito
        <span className="text-base text-gray-400 font-normal ml-2">
          ({cart.reduce((s, i) => s + i.quantity, 0)} {cart.reduce((s, i) => s + i.quantity, 0) === 1 ? 'producto' : 'productos'})
        </span>
      </h1>

      <div className="grid lg:grid-cols-3 gap-10">
        {/* Items */}
        <div className="lg:col-span-2 divide-y divide-gray-100 border-t border-b border-gray-100 sm:border-none">
          {cart.map(({ product, quantity }) => (
            <div key={product.variantId} className="py-5 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex gap-4 items-start flex-1 min-w-0">
                <img
                  src={product.image} alt={product.name}
                  onClick={() => navigate(`/product/${product.id}`)}
                  className="w-20 h-20 rounded-lg object-cover bg-gray-50 border border-gray-100 cursor-pointer hover:opacity-80 transition-opacity flex-shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-0.5">{product.brand}</p>
                  <p className="text-sm font-semibold text-gray-900 leading-snug">{product.name}</p>
                  <p className="text-sm text-gray-500 mt-1">{formatPrice(product.price)} c/u</p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6">
                <div className="flex items-center justify-center border border-gray-200 rounded-lg w-fit flex-shrink-0">
                  <button aria-label="Quitar una unidad" onClick={() => updateQty(product.variantId, quantity - 1)} className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-50 border-r border-gray-200 transition-colors">
                    <Minus size={12} />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold">{quantity}</span>
                  <button aria-label="Agregar una unidad" disabled={quantity >= product.stock} onClick={() => updateQty(product.variantId, quantity + 1)} className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-50 border-l border-gray-200 transition-colors">
                    <Plus size={12} />
                  </button>
                </div>
                <p className="font-bold text-gray-900 text-sm sm:w-24 sm:text-right flex-shrink-0">{formatPrice(product.price * quantity)}</p>
                <button onClick={() => removeFromCart(product.variantId)} className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0">
                  <Trash size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="space-y-4">
          <FreeShippingBar cartTotal={cartTotal} freeFrom={quote?.available ? quote.freeFrom : generalFreeFrom} />

          <div className="border border-gray-200 p-5">
            <h3 className="mb-3 text-sm font-bold text-gray-900">¿A dónde lo enviamos?</h3>
            <DestinationFields value={destination} onChange={setDestination} className="space-y-3" />
            {quote && (
              <p className={`mt-3 text-sm ${quote.available ? 'text-gray-600' : 'font-semibold text-red-600'}`}>
                {quote.available ? `Llega en ${quote.estimate}.` : 'Todavía no hacemos envíos a ese lugar.'}
              </p>
            )}
          </div>
          <LoyaltyBanner orders={orders} />

          {/* Totals */}
          <div className="border border-gray-200 p-5">
            <h3 className="font-bold text-gray-900 mb-4 text-sm">Resumen del pedido</h3>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span className="text-gray-900">{formatPrice(cartTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Envío</span>
                <span className={quote?.available && shipping === 0 ? 'text-green-600 font-medium' : 'text-gray-900'}>
                  {!quote?.available ? 'Elige tu ubicación' : shipping === 0 ? 'Gratis' : formatPrice(shipping)}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Descuento fidelidad (10ª compra)</span>
                  <span className="text-green-600 font-medium">-{formatPrice(discount)}</span>
                </div>
              )}
              <div className="border-t border-gray-100 pt-2.5 flex justify-between">
                <span className="font-bold text-gray-900">Total</span>
                <span className="font-bold text-gray-900 text-lg">{formatPrice(total)}</span>
              </div>
            </div>
            <button
              onClick={() => navigate('/checkout')}
              className="w-full mt-4 bg-brand-red hover:bg-brand-red-dark text-white font-semibold py-3.5 text-sm uppercase tracking-wider transition-colors"
            >
              Finalizar compra
            </button>
            <button onClick={() => navigate('/home')} className="w-full mt-1.5 text-xs text-gray-400 hover:text-gray-700 transition-colors py-1.5">
              Continuar comprando
            </button>
          </div>
        </div>
      </div>

      {/* Suggested */}
      {suggested.length > 0 && (
        <section className="mt-16 border-t border-gray-100 pt-10">
          <h2 className="text-lg font-bold text-gray-900 mb-6">
            También te puede interesar
          </h2>
          <ProductCarousel products={suggested} />
        </section>
      )}
    </div>
  );
}
