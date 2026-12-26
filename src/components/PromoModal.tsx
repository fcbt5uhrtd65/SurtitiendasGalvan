import { useState } from 'react';
import { useAdmin } from '../context/AdminContext';
import { formatPrice, type Product } from '../data/products';
import type { PromotionKind } from '../services/catalog.service';
import { ApiError } from '../services/http';
import { btnPrimary, btnSecondary } from './admin';

const KINDS: { id: PromotionKind; label: string; unit: string }[] = [
  { id: 'percent', label: 'Porcentaje', unit: '%' },
  { id: 'amount', label: 'Valor fijo', unit: '$' },
  { id: 'price', label: 'Precio especial', unit: '$' },
];

/** Precio anterior de referencia: si ya está en oferta, la nueva reemplaza a la vieja. */
const basePrice = (p: Product) => p.originalPrice ?? p.price;

function promoPrice(base: number, kind: PromotionKind, value: number) {
  if (kind === 'percent') return Math.round(base * (1 - value / 100));
  return kind === 'amount' ? base - value : value;
}

export default function PromoModal({ product, initialCategory, onClose, onDone }: {
  /** Sin producto, la promoción se arma para una categoría completa. */
  product: Product | null;
  initialCategory?: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { products, categories, runPromotion } = useAdmin();
  const [chosen, setCategory] = useState(initialCategory ?? '');
  const category = chosen || categories[0]?.slug || '';
  const [kind, setKind] = useState<PromotionKind>('percent');
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const targets = product ? [product] : products.filter(p => p.categoryId === category);
  const amount = Number(value) || 0;
  const validFor = (p: Product) => {
    const next = promoPrice(basePrice(p), kind, amount);
    return amount > 0 && (kind !== 'percent' || amount <= 90) && next > 0 && next < basePrice(p);
  };
  const affected = targets.filter(validFor);
  const sample = affected[0];
  const onSale = targets.filter(p => p.originalPrice).length;

  const run = async (action: 'apply' | 'remove') => {
    setSaving(true);
    setError('');
    try {
      const { updated, skipped } = await runPromotion({
        scope: product ? 'product' : 'category',
        target: product ? product.id : category,
        action,
        ...(action === 'apply' ? { kind, value: amount } : {}),
      });
      const verb = action === 'apply' ? 'Promoción aplicada a' : 'Promoción retirada de';
      onDone(`${verb} ${updated} producto${updated === 1 ? '' : 's'}${action === 'apply' && skipped ? ` (${skipped} sin cambio)` : ''}.`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar la promoción.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4" role="dialog" aria-modal="true" aria-label="Promoción" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
        <h2 className="text-base font-semibold text-gray-900">{product ? 'Promocionar producto' : 'Promocionar una categoría'}</h2>
        {product
          ? <p className="mt-1 text-sm text-gray-500">{product.name}</p>
          : (
            <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Categoría"
              className="mt-3 w-full border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none">
              {categories.map(c => (
                <option key={c.id} value={c.slug}>{c.name} ({products.filter(p => p.categoryId === c.slug).length} productos)</option>
              ))}
            </select>
          )}

        <p className="mb-2 mt-5 text-xs font-medium text-gray-500">Tipo de promoción</p>
        <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
          {KINDS.filter(k => product || k.id !== 'price').map(k => (
            <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => { setKind(k.id); setValue(''); }}
              className={`flex-1 rounded-md px-2 py-2 text-xs font-semibold ${kind === k.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
              {k.label}
            </button>
          ))}
        </div>

        <label className="mt-4 block text-xs font-medium text-gray-500">
          {kind === 'percent' ? 'Porcentaje de descuento' : kind === 'amount' ? 'Cuánto se descuenta' : 'Precio en promoción'}
          <span className="mt-1.5 flex items-center gap-2">
            <input type="number" min="1" max={kind === 'percent' ? 90 : undefined} value={value} onChange={e => setValue(e.target.value)} autoFocus
              className="w-full border border-gray-200 px-3 py-2.5 text-lg font-semibold text-gray-900 outline-none" placeholder={kind === 'percent' ? '20' : '1000'} />
            <span className="text-sm text-gray-400">{KINDS.find(k => k.id === kind)!.unit}</span>
          </span>
        </label>

        {sample ? (
          <div className="mt-4 rounded-xl bg-emerald-50 p-4">
            {!product && <p className="mb-1 truncate text-xs text-gray-500">Ejemplo: {sample.name}</p>}
            <p className="text-sm text-gray-500 line-through">{formatPrice(basePrice(sample))}</p>
            <p className="text-3xl font-bold text-emerald-700">{formatPrice(promoPrice(basePrice(sample), kind, amount))}</p>
            <p className="text-sm font-semibold text-emerald-700">
              Ahorra {formatPrice(basePrice(sample) - promoPrice(basePrice(sample), kind, amount))}
            </p>
            {!product && <p className="mt-2 text-xs text-gray-600">Se aplica a {affected.length} de {targets.length} productos.</p>}
          </div>
        ) : amount > 0 && <p className="mt-3 text-sm text-red-600">Ese valor no deja un descuento válido (máximo 90 % y menor que el precio).</p>}

        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          {onSale > 0 && (
            <button onClick={() => run('remove')} disabled={saving} className="mr-auto text-xs font-semibold text-red-600 hover:underline">
              Quitar oferta{!product && ` (${onSale})`}
            </button>
          )}
          <button onClick={onClose} className={btnSecondary}>Cancelar</button>
          <button onClick={() => run('apply')} disabled={saving || !sample} className={btnPrimary}>
            {saving ? 'Guardando…' : 'Aplicar promoción'}
          </button>
        </div>
      </div>
    </div>
  );
}
