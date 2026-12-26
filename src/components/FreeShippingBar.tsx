import { formatPrice } from '../data/products';
import { Truck, Check } from './Icons';

export default function FreeShippingBar({ cartTotal, freeFrom }: { cartTotal: number; freeFrom: number | null }) {
  if (!freeFrom) return null;
  const remaining = freeFrom - cartTotal;
  const qualifies = remaining <= 0;
  const progress = Math.min(100, Math.round((cartTotal / freeFrom) * 100));

  return (
    <div className={`border p-4 ${qualifies ? 'border-green-200 bg-green-50' : 'border-[#E1E5EE] bg-[#EEF1F8]'}`}>
      <div className="flex items-center gap-2.5 mb-2.5">
        <span className={qualifies ? 'text-green-600' : 'text-[#0F2A5F]'}>
          {qualifies ? <Check size={16} /> : <Truck size={16} />}
        </span>
        <p className={`text-sm font-semibold ${qualifies ? 'text-green-700' : 'text-gray-800'}`}>
          {qualifies
            ? '¡Tu pedido tiene envío gratis!'
            : <>Te faltan <span className="text-[#0F2A5F] font-bold">{formatPrice(remaining)}</span> para envío gratis</>}
        </p>
      </div>
      <div className="h-1.5 bg-white overflow-hidden border border-black/5">
        <div className={`h-full transition-all duration-500 ${qualifies ? 'bg-green-500' : 'bg-[#0F2A5F]'}`} style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
