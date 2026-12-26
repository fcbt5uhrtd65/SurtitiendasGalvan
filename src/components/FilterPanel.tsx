import { Link } from 'react-router';
import { getCategoryCount, formatPrice, type Category, type Product } from '../data/products';

export interface Filters {
  brands: string[];
  price: [number, number] | null;
  minRating: number | null;
  inStock: boolean;
  onSale: boolean;
}

export const EMPTY_FILTERS: Filters = { brands: [], price: null, minRating: null, inStock: false, onSale: false };

export function applyFilters(list: Product[], f: Filters): Product[] {
  return list.filter(p =>
    (!f.brands.length || f.brands.includes(p.brand)) &&
    (!f.price || (p.price >= f.price[0] && p.price <= f.price[1])) &&
    (f.minRating === null || (p.rating ?? 0) >= f.minRating) &&
    (!f.inStock || p.stock > 0) &&
    (!f.onSale || !!p.isOnSale)
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details open className="border-t border-line py-4">
      <summary className="cursor-pointer text-xs font-medium uppercase tracking-[0.16em] text-ink">{title}</summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

function Check({ label, count, ...input }: { label: string; count?: number } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-1.5 text-sm text-ink">
      <input type="checkbox" className="h-4 w-4 accent-navy" {...input} />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-xs text-stone">{count}</span>}
    </label>
  );
}

interface Props {
  categories: Category[];
  products: Product[];
  /** Productos de la sección actual, antes de aplicar filtros. */
  base: Product[];
  activeSlug?: string;
  filters: Filters;
  onChange: (filters: Filters) => void;
}

export default function FilterPanel({ categories, products, base, activeSlug, filters, onChange }: Props) {
  const set = (changes: Partial<Filters>) => onChange({ ...filters, ...changes });

  const brands = [...new Set(base.map(p => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const prices = base.map(p => p.price);
  const floor = prices.length ? Math.floor(Math.min(...prices) / 1000) * 1000 : 0;
  const ceil = prices.length ? Math.ceil(Math.max(...prices) / 1000) * 1000 : 0;
  const [low, high] = filters.price ?? [floor, ceil];
  const setPrice = (min: number, max: number) => set({ price: min <= floor && max >= ceil ? null : [min, max] });
  const percent = (value: number) => ((value - floor) / (ceil - floor)) * 100;
  // Solo se ofrece filtrar por valoración cuando existen reseñas reales.
  const hasRatings = base.some(p => p.rating !== undefined);

  const categoryRows = [
    { to: '/products', slug: undefined as string | undefined, label: 'Todo', count: products.length },
    ...categories.map(c => ({ to: `/categories/${c.slug}`, slug: c.slug, label: c.name, count: getCategoryCount(c.slug, products) })),
  ];

  return (
    <div>
      <Group title="Categoría">
        {categoryRows.map(row => (
          <Link
            key={row.to}
            to={row.to}
            aria-current={row.slug === activeSlug ? 'page' : undefined}
            className={`flex items-center justify-between py-1.5 text-sm hover:text-navy ${row.slug === activeSlug ? 'font-semibold text-navy' : 'text-ink'}`}
          >
            {row.label}
            <span className="text-xs font-normal text-stone">{row.count}</span>
          </Link>
        ))}
      </Group>

      {brands.length > 0 && (
        <Group title="Marca">
          <div className="max-h-56 overflow-y-auto pr-1">
            {brands.map(brand => (
              <Check
                key={brand}
                label={brand}
                count={base.filter(p => p.brand === brand).length}
                checked={filters.brands.includes(brand)}
                onChange={e => set({ brands: e.target.checked ? [...filters.brands, brand] : filters.brands.filter(b => b !== brand) })}
              />
            ))}
          </div>
        </Group>
      )}

      {ceil > floor && (
        <Group title="Precio">
          <div className="relative mx-1 h-6">
            <div className="absolute top-1/2 h-px w-full bg-line" />
            <div
              className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-navy"
              style={{ left: `${percent(low)}%`, right: `${100 - percent(high)}%` }}
            />
            <input
              type="range" aria-label="Precio mínimo" min={floor} max={ceil} step={1000} value={low}
              onChange={e => setPrice(Math.min(Number(e.target.value), high - 1000), high)}
              className={`range-thumb pointer-events-none absolute inset-0 w-full ${percent(low) > 50 ? 'z-10' : ''}`}
            />
            <input
              type="range" aria-label="Precio máximo" min={floor} max={ceil} step={1000} value={high}
              onChange={e => setPrice(low, Math.max(Number(e.target.value), low + 1000))}
              className="range-thumb pointer-events-none absolute inset-0 w-full"
            />
          </div>
          <p className="mt-2 flex justify-between text-xs text-stone">
            <span>{formatPrice(low)}</span>
            <span>{formatPrice(high)}</span>
          </p>
        </Group>
      )}

      {hasRatings && (
        <Group title="Valoración">
          {[4, 3].map(stars => (
            <Check
              key={stars}
              label={`${stars} estrellas o más`}
              checked={filters.minRating === stars}
              onChange={e => set({ minRating: e.target.checked ? stars : null })}
            />
          ))}
        </Group>
      )}

      <Group title="Disponibilidad">
        <Check label="Solo disponibles" checked={filters.inStock} onChange={e => set({ inStock: e.target.checked })} />
        <Check label="En oferta" checked={filters.onSale} onChange={e => set({ onSale: e.target.checked })} />
      </Group>
    </div>
  );
}
