import { checkCode } from '../services/sales.service';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/products';
import { useDestination, useFreeFrom, useQuote, useShippingInfo } from '../hooks/useShipping';
import DestinationFields from '../components/DestinationFields';
import * as authService from '../services/auth.service';
import * as customersService from '../services/customers.service';
import type { Address } from '../services/customers.service';
import { LOYALTY_MILESTONE_ORDER_NUMBER, LOYALTY_DISCOUNT_RATE, countValidPurchases } from '../services/orders.service';
import { ApiError } from '../services/http';
import { Check } from '../components/Icons';
import FreeShippingBar from '../components/FreeShippingBar';
import LoyaltyBanner from '../components/LoyaltyBanner';

type Step = 0 | 1 | 2 | 3;
const steps = ['Datos personales', 'Entrega', 'Método de pago', 'Resumen y confirmación'];

function Field({ label, value, onChange, type = 'text', cls = '', placeholder = '', autoComplete }: {
  label: string; value: string; onChange: (value: string) => void; type?: string; cls?: string; placeholder?: string; autoComplete?: string;
}) {
  return (
    <label className={`block ${cls}`}>
      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5 block">{label}</span>
      <input
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full border border-gray-200 px-3 py-2.5 text-base sm:text-sm outline-none focus:border-gray-600 transition-colors bg-white"
      />
    </label>
  );
}

function RadioOption({ value, current, onSelect, children }: {
  value: string; current: string; onSelect: () => void; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={value === current}
      onClick={onSelect}
      className={`w-full flex items-start gap-4 p-4 border text-left transition-colors ${
        value === current ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-400'
      }`}
    >
      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${
        value === current ? 'border-gray-900' : 'border-gray-300'
      }`}>
        {value === current && <div className="w-1.5 h-1.5 rounded-full bg-gray-900" />}
      </div>
      {children}
    </button>
  );
}

export default function Checkout() {
  const navigate = useNavigate();
  const { cart, cartTotal, orders, placeOrder, currentUser, authLoading, refreshUser } = useStore();
  const [step, setStep] = useState<Step>(0);
  const [delivery, setDelivery] = useState<'home' | 'store'>('home');
  const [payment, setPayment] = useState<'card' | 'transfer' | 'cod'>('card');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [form, setForm] = useState({
    name: '', lastName: '', phone: '', email: '',
    address: '', notes: '',
  });
  const [destination, setDestination] = useDestination();
  const info = useShippingInfo();
  const generalFreeFrom = useFreeFrom();
  const quote = useQuote(destination, cartTotal);
  const rate = quote?.available ? quote : null;
  const [saved, setSaved] = useState<Address[]>([]);
  const [remember, setRemember] = useState(true);
  const [codeText, setCodeText] = useState(() => sessionStorage.getItem('sg_codigo') ?? '');
  const [code, setCode] = useState<{ code: string; amount: number; subtotal: number } | null>(null);
  const [codeError, setCodeError] = useState('');

  const applyCode = async () => {
    setCodeError('');
    try {
      const result = await checkCode(codeText.trim(), cartTotal);
      setCode({ code: result.code, amount: Number(result.amount), subtotal: cartTotal });
    } catch (e) {
      setCode(null);
      setCodeError(e instanceof ApiError ? e.message : 'No se pudo revisar el código.');
    }
  };

  useEffect(() => {
    if (cartTotal > 0 && sessionStorage.getItem('sg_codigo')) applyCode();
    // solo al entrar o cuando termina de cargar el carrito
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartTotal > 0]);

  const useAddress = (address: Address) => {
    setDestination({ department: address.department, city: address.city });
    setForm(f => ({ ...f, address: address.addressLine }));
  };
  const isUsing = (a: Address) =>
    a.addressLine === form.address && a.city === destination.city && a.department === destination.department;

  // Con los datos de la cuenta completos, la compra empieza directamente en la entrega.
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.name.trim() && currentUser.phone.replace(/\D/g, '').length >= 7) setStep(s => (s === 0 ? 1 : s));
    customersService.listAddresses().then(list => {
      setSaved(list);
      const main = list.find(a => a.isDefault) ?? list[0];
      if (main?.department) useAddress(main);
    }).catch(() => {});
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser) return;
    const [name, ...rest] = currentUser.name.split(' ');
    setForm(f => ({
      ...f,
      name: f.name || name, lastName: f.lastName || rest.join(' '),
      email: f.email || currentUser.email, phone: f.phone || currentUser.phone,
    }));
  }, [currentUser]);

  useEffect(() => {
    if (!authLoading && !currentUser) navigate('/login');
  }, [authLoading, currentUser, navigate]);

  const shipping = delivery === 'store' ? 0 : rate?.cost ?? 0;
  const shippingKnown = delivery === 'store' || rate !== null;
  const toQuote = delivery === 'home' && !!rate?.requiresQuote;
  const shippingText = !shippingKnown ? 'Por calcular' : toQuote ? 'Se cotiza' : shipping === 0 ? 'Gratis' : formatPrice(shipping);
  const cashAllowed = delivery === 'store' || rate?.cashOnDelivery !== false;
  const isLoyaltyMilestone = countValidPurchases(orders) + 1 === LOYALTY_MILESTONE_ORDER_NUMBER;
  const loyalty = isLoyaltyMilestone ? Math.round(cartTotal * LOYALTY_DISCOUNT_RATE) : 0;
  // El servidor aplica un solo descuento: el que más convenga.
  const codeAmount = code && code.subtotal === cartTotal ? code.amount : 0;
  const discount = Math.max(loyalty, codeAmount);
  const total = cartTotal + shipping - discount;
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const missingField = (): string => {
    if (step === 0) {
      if (!form.name.trim()) return 'Escribe tu nombre.';
      if (form.phone.replace(/\D/g, '').length < 7) return 'Escribe un teléfono válido.';
      if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return 'Escribe un correo válido.';
    }
    if (step === 1 && delivery === 'home') {
      if (!destination.department || !destination.city.trim()) return 'Elige el departamento y el municipio.';
      if (!form.address.trim()) return 'Escribe la dirección.';
      if (!quote) return 'Estamos calculando el envío, espera un momento.';
      if (!quote.available) return 'Todavía no hacemos envíos a ese lugar.';
    }
    if (step === 2 && payment === 'cod' && !cashAllowed) return 'En tu ciudad no está disponible el pago contra entrega.';
    return '';
  };

  const next = () => {
    const problem = missingField();
    setSubmitError(problem);
    if (!problem) setStep(s => (s + 1) as Step);
  };

  const paymentLabel = { card: 'Tarjeta crédito/débito', transfer: 'Transferencia electrónica', cod: 'Pago contra entrega' };
  const deliveryLabel = { home: 'Envío a domicilio', store: 'Recoger en tienda' };

  const handleConfirm = async () => {
    setSubmitting(true);
    setSubmitError('');
    try {
      const order = await placeOrder({
        shippingCity: delivery === 'store' ? 'Recoge en tienda' : destination.city.trim(),
        shippingDepartment: delivery === 'store' ? '' : destination.department,
        shippingAddress: delivery === 'store' ? 'Recoge en tienda'
          : [form.address, destination.department, form.notes].map(v => v.trim()).filter(Boolean).join(' · ').slice(0, 255),
        paymentMethod: paymentLabel[payment],
        deliveryMethod: deliveryLabel[delivery],
        discountCode: codeAmount ? code?.code : undefined,
      });
      // Si la cuenta no tenía teléfono, queda guardado para no volver a pedirlo.
      if (currentUser && !currentUser.phone) {
        const [firstName, ...rest] = currentUser.name.split(' ');
        authService.updateProfile({ firstName, lastName: rest.join(' '), phone: form.phone.trim() })
          .then(() => refreshUser()).catch(() => {});
      }
      // Se guarda para la próxima compra; si falla, el pedido ya quedó hecho.
      if (delivery === 'home' && remember && !saved.some(isUsing)) {
        customersService.createAddress({
          label: saved.length ? `Dirección ${saved.length + 1}` : 'Casa', department: destination.department,
          city: destination.city, addressLine: form.address.trim(), isDefault: saved.length === 0,
        }).catch(() => {});
      }
      navigate('/order-confirmed', {
        state: { orderId: order.id, total: order.total, pickup: delivery === 'store', estimate: order.deliveryEstimate, discountAmount: order.discountAmount, discountReason: order.discountReason },
      });
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : 'No se pudo confirmar el pedido. Inténtalo de nuevo.');
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-6 py-20 text-center">
        <p className="text-gray-500 text-sm mb-4">Tu carrito está vacío.</p>
        <button onClick={() => navigate('/home')} className="bg-[#0F2A5F] text-white font-semibold px-6 py-2.5 text-sm hover:bg-[#0A1D45] transition-colors">
          Ir a la tienda
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-8">Finalizar compra</h1>

      {/* Progress */}
      <div className="flex items-center mb-10 overflow-x-auto">
        {steps.map((label, i) => (
          <div key={label} className="flex items-center flex-shrink-0">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 flex items-center justify-center text-xs font-bold border transition-colors ${
                i < step  ? 'bg-gray-900 border-gray-900 text-white' :
                i === step ? 'border-gray-900 text-gray-900 bg-white' :
                'border-gray-200 text-gray-300 bg-white'
              }`}>
                {i < step ? <Check size={12} /> : i + 1}
              </div>
              <span className={`text-xs font-medium hidden md:block ${
                i === step ? 'text-gray-900' : i < step ? 'text-gray-500' : 'text-gray-300'
              }`}>{label}</span>
            </div>
            {i < steps.length - 1 && <div className={`h-px w-6 md:w-10 mx-2 ${i < step ? 'bg-gray-900' : 'bg-gray-200'}`} />}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="min-w-0 lg:col-span-2">
          <div className="border border-gray-200 p-4 sm:p-6">
            <h2 className="font-bold text-gray-900 text-base mb-5">{steps[step]}</h2>

            {step === 0 && (
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Nombre" value={form.name} onChange={v => set('name', v)} autoComplete="given-name" />
                <Field label="Apellido" value={form.lastName} onChange={v => set('lastName', v)} autoComplete="family-name" />
                <Field label="Teléfono" value={form.phone} onChange={v => set('phone', v)} autoComplete="tel" type="tel" />
                <Field label="Correo electrónico" value={form.email} onChange={v => set('email', v)} autoComplete="email" type="email" />
              </div>
            )}

            {step === 1 && (
              <div className="space-y-3">
                <RadioOption value="home" current={delivery} onSelect={() => setDelivery('home')}>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Envío a domicilio</p>
                    <p className="text-xs text-gray-500 mt-0.5">Te lo llevamos a la dirección que indiques</p>
                  </div>
                </RadioOption>
                {info?.pickupEnabled !== false && (
                  <RadioOption value="store" current={delivery} onSelect={() => setDelivery('store')}>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">Recoger en tienda</p>
                      <p className="text-xs text-gray-500 mt-0.5">Gratis{info ? ` — ${info.pickupNote}` : ''}</p>
                    </div>
                  </RadioOption>
                )}
                {delivery === 'home' && (
                  <div className="space-y-4 border-t border-gray-100 pt-5">
                    {saved.length > 0 && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {saved.map(a => (
                          <button key={a.id} type="button" aria-pressed={isUsing(a)} onClick={() => useAddress(a)}
                            className={`border p-3 text-left ${isUsing(a) ? 'border-navy bg-cream' : 'border-gray-200 hover:border-gray-400'}`}>
                            <span className="block text-sm font-semibold text-gray-900">{a.label}</span>
                            <span className="block text-xs text-gray-500">{[a.addressLine, a.city].join(', ')}</span>
                          </button>
                        ))}
                        <button type="button" onClick={() => { setDestination({ department: '', city: '' }); set('address', ''); }}
                          className="border border-dashed border-gray-300 p-3 text-sm font-semibold text-navy">+ Otra dirección</button>
                      </div>
                    )}
                    <DestinationFields value={destination} onChange={setDestination} />
                    <Field label="Dirección" value={form.address} onChange={v => set('address', v)} autoComplete="street-address" />
                    <Field label="Notas para el domiciliario" value={form.notes} onChange={v => set('notes', v)} placeholder="Opcional" />
                    {!saved.some(isUsing) && (
                      <label className="flex items-center gap-2.5 text-sm text-gray-600">
                        <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
                        Guardar esta dirección para la próxima vez
                      </label>
                    )}
                    {quote && (quote.available ? (
                      <div className="flex items-center justify-between gap-4 border border-green-200 bg-green-50 px-4 py-3">
                        <p className="text-sm text-gray-700">Llega en <strong>{quote.estimate}</strong></p>
                        <p className="text-base font-bold text-green-700">{quote.cost === 0 ? 'Envío gratis' : formatPrice(quote.cost)}</p>
                      </div>
                    ) : (
                      <p className="border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">Todavía no hacemos envíos a ese lugar.</p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-3">
                <p className="text-xs text-gray-500">No se hace ningún cobro en línea: el pago se coordina al confirmar el pedido.</p>
                {[
                  { key: 'card',     title: 'Tarjeta crédito o débito', desc: 'Visa, Mastercard, American Express' },
                  { key: 'transfer', title: 'Transferencia electrónica', desc: 'Nequi, Daviplata, PSE' },
                  { key: 'cod',      title: 'Pago contra entrega',      desc: 'Efectivo al recibir el pedido' },
                ].filter(opt => opt.key !== 'cod' || cashAllowed).map(opt => (
                  <RadioOption key={opt.key} value={opt.key} current={payment} onSelect={() => setPayment(opt.key as typeof payment)}>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{opt.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{opt.desc}</p>
                    </div>
                  </RadioOption>
                ))}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4 text-sm">
                <div className="bg-gray-50 border border-gray-100 p-4 space-y-2 text-gray-600">
                  <p><strong className="text-gray-900 font-semibold">Contacto:</strong> {form.name} {form.lastName} · {form.phone} · {form.email}</p>
                  {delivery === 'home' && <p><strong className="text-gray-900 font-semibold">Dirección:</strong> {form.address}, {destination.city}, {destination.department}</p>}
                  <p><strong className="text-gray-900 font-semibold">Entrega:</strong> {deliveryLabel[delivery]}</p>
                  <p><strong className="text-gray-900 font-semibold">Pago:</strong> {paymentLabel[payment]}</p>
                </div>
                <div className="divide-y divide-gray-100">
                  {cart.map(({ product, quantity }) => (
                    <div key={product.variantId} className="flex gap-3 py-3 items-center">
                      <img src={product.image} alt={product.name} className="w-12 h-12 object-cover bg-gray-50 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{product.name}</p>
                        <p className="text-xs text-gray-400">x{quantity}</p>
                      </div>
                      <p className="text-sm font-semibold text-gray-900 flex-shrink-0">{formatPrice(product.price * quantity)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {submitError && (
              <div className="mt-6 flex items-start gap-2.5 text-xs text-red-600 bg-red-50 border border-red-100 px-3 py-2.5">
                <svg className="flex-shrink-0 mt-0.5" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <span>{submitError}</span>
              </div>
            )}

            <div className="flex gap-3 mt-6 pt-5 border-t border-gray-100">
              {step > 0 && (
                <button
                  onClick={() => { setSubmitError(''); setStep(s => (s - 1) as Step); }}
                  disabled={submitting}
                  className="px-5 py-2.5 border border-gray-200 text-sm font-semibold text-gray-600 hover:border-gray-400 transition-colors disabled:opacity-50"
                >
                  Atrás
                </button>
              )}
              <button
                onClick={() => (step === 3 ? handleConfirm() : next())}
                disabled={submitting}
                className="flex-1 bg-[#0F2A5F] text-white font-semibold py-2.5 text-sm hover:bg-[#0A1D45] transition-colors disabled:opacity-50"
              >
                {step === 3 ? (submitting ? 'Confirmando…' : 'Confirmar pedido') : 'Continuar'}
              </button>
            </div>
          </div>
        </div>

        {/* Summary sidebar */}
        <div className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          <FreeShippingBar cartTotal={cartTotal} freeFrom={rate?.freeFrom ?? generalFreeFrom} />
          <LoyaltyBanner orders={orders} />
          <div className="border border-gray-200 p-5">
            <h3 className="font-bold text-gray-900 text-sm mb-4">Resumen del pedido</h3>
            <div className="space-y-3 divide-y divide-gray-50">
              {cart.map(({ product, quantity }) => (
                <div key={product.variantId} className="flex gap-3 items-center pt-3 first:pt-0">
                  <img src={product.image} alt={product.name} className="w-10 h-10 object-cover bg-gray-50 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-800 truncate">{product.name}</p>
                    <p className="text-[11px] text-gray-400">x{quantity}</p>
                  </div>
                  <p className="text-xs font-semibold text-gray-900">{formatPrice(product.price * quantity)}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-gray-100 pt-4">
              <div className="flex gap-2">
                <input value={codeText} onChange={e => setCodeText(e.target.value.toUpperCase())} placeholder="Código de descuento" aria-label="Código de descuento"
                  onKeyDown={e => { if (e.key === 'Enter') applyCode(); }} className="min-w-0 flex-1 border border-gray-200 px-3 py-2 text-sm outline-none focus:border-navy" />
                <button type="button" onClick={applyCode} disabled={!codeText.trim()} className="border border-navy px-4 text-sm font-semibold text-navy disabled:opacity-40">Aplicar</button>
              </div>
              {codeError && <p role="alert" className="mt-1.5 text-xs text-red-600">{codeError}</p>}
              {codeAmount > 0 && <p className="mt-1.5 text-xs text-green-700">Código {code?.code}: ahorras {formatPrice(codeAmount)}{loyalty >= codeAmount && '. Tu descuento de fidelidad es mayor y es el que se aplica'}.</p>}
              {code && code.subtotal !== cartTotal && <p className="mt-1.5 text-xs text-gray-500">El carrito cambió: vuelve a aplicar el código.</p>}
            </div>
            <div className="border-t border-gray-100 mt-4 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>{formatPrice(cartTotal)}</span></div>
              <div className="flex justify-between text-gray-500"><span>Envío</span><span>{shippingText}</span></div>
              {discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-500">{codeAmount > loyalty ? `Código ${code?.code}` : 'Descuento fidelidad (10ª compra)'}</span>
                  <span className="text-green-600 font-medium">-{formatPrice(discount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-gray-900 text-base border-t border-gray-100 pt-2">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
