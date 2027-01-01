import { useSearchParams } from 'react-router';
import Carriers from './Carriers';
import ShipmentsBoard from './ShipmentsBoard';
import ShippingRates from './ShippingRates';

const TABS = [
  ['guias', 'Envíos', ShipmentsBoard],
  ['tarifas', 'Tarifas', ShippingRates],
  ['transportadoras', 'Transportadoras', Carriers],
] as const;

export default function AdminShipping() {
  const [params, setParams] = useSearchParams();
  const [current, , Section] = TABS.find(([key]) => key === params.get('tab')) ?? TABS[0];
  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <nav aria-label="Envíos" className="mb-5 flex flex-wrap gap-2">
        {TABS.map(([key, name]) => (
          <button key={key} type="button" aria-current={key === current ? 'page' : undefined} onClick={() => setParams({ tab: key })}
            className={`rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors ${key === current ? 'bg-navy text-white shadow-md' : 'bg-white text-ink shadow-sm hover:text-navy'}`}>
            {name}
          </button>
        ))}
      </nav>
      <Section />
    </div>
  );
}
