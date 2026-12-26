import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import FilterPanel, { applyFilters, EMPTY_FILTERS, type Filters } from '../components/FilterPanel';
import OfferBanners from '../components/OfferBanners';
import HomeHero from '../components/HomeHero';
import ProductCard from '../components/ProductCard';
import { X } from '../components/Icons';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/products';

type SortKey = 'relevance' | 'price-asc' | 'price-desc' | 'newest';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'relevance', label: 'Relevancia' },
  { key: 'price-asc', label: 'Precio: menor a mayor' },
  { key: 'price-desc', label: 'Precio: mayor a menor' },
  { key: 'newest', label: 'Novedades' },
];

export default function ProductList() {
  const { categoryId } = useParams();
  // La key reinicia los filtros al cambiar de categoría (marcas y precios cambian).
  return <Catalog key={categoryId ?? 'all'} categoryId={categoryId} />;
}

function Catalog({ categoryId }: { categoryId?: string }) {
  const navigate = useNavigate();
  const { products, categories, catalogLoading } = useStore();
  const [sort, setSort] = useState<SortKey>('relevance');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawerOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  const isOffers = categoryId === 'ofertas';
  const category = categories.find(c => c.slug === categoryId);
  const title = isOffers ? 'En oferta' : (category?.name ?? 'Toda la colección');
  const base = products.filter(p => (isOffers ? p.isOnSale : !categoryId || p.categoryId === categoryId));

  const results = applyFilters(base, filters).sort((a, b) => {
    if (sort === 'price-asc') return a.price - b.price;
    if (sort === 'price-desc') return b.price - a.price;
    if (sort === 'newest') return Number(!!b.isNew) - Number(!!a.isNew);
    return Number(!!b.isBestSeller) - Number(!!a.isBestSeller);
  });

  const set = (changes: Partial<Filters>) => setFilters({ ...filters, ...changes });
  const chips = [
    ...(category || isOffers ? [{ label: title, remove: () => navigate('/products') }] : []),
    ...filters.brands.map(brand => ({ label: brand, remove: () => set({ brands: filters.brands.filter(b => b !== brand) }) })),
    ...(filters.price ? [{ label: `${formatPrice(filters.price[0])} – ${formatPrice(filters.price[1])}`, remove: () => set({ price: null }) }] : []),
    ...(filters.minRating !== null ? [{ label: `${filters.minRating} estrellas o más`, remove: () => set({ minRating: null }) }] : []),
    ...(filters.inStock ? [{ label: 'Disponibles', remove: () => set({ inStock: false }) }] : []),
    ...(filters.onSale ? [{ label: 'En oferta', remove: () => set({ onSale: false }) }] : []),
  ];

  if (catalogLoading) {
    return <div className="py-24 text-center text-sm text-stone">Cargando productos…</div>;
  }

  const panel = (
    <FilterPanel
      categories={categories}
      products={products}
      base={base}
      activeSlug={categoryId}
      filters={filters}
      onChange={setFilters}
    />
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-6 md:py-12">
      {isOffers ? (
        <>
          <h1 className="sr-only">{title}</h1>
          <div className="-mx-4 -mt-4 mb-10 md:-mx-6 md:-mt-6"><HomeHero offersOnly /></div>
          <div className="-mx-4 mb-8 md:-mx-6"><OfferBanners bare ownOnly /></div>
        </>
      ) : (
        <>
          <nav className="mb-4 flex gap-2 text-xs text-stone">
            <Link to="/home" className="hover:text-ink">Inicio</Link>
            <span>/</span>
            <span className="text-ink">{title}</span>
          </nav>
          <h1 className="mb-8 text-4xl text-ink md:text-5xl">{title}</h1>
        </>
      )}

      <div className="flex gap-10">
        <aside className="hidden w-60 flex-shrink-0 lg:block">{panel}</aside>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3 border-y border-line py-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="text-xs font-medium uppercase tracking-[0.16em] text-ink lg:hidden"
            >
              Filtrar{chips.length > 0 && ` (${chips.length})`}
            </button>
            <p className="hidden text-sm text-stone sm:block">{results.length} producto{results.length !== 1 ? 's' : ''}</p>
            <label className="flex items-center gap-2 text-sm text-stone">
              <span className="hidden sm:inline">Ordenar por</span>
              <select
                value={sort}
                onChange={e => setSort(e.target.value as SortKey)}
                aria-label="Ordenar por"
                className="bg-transparent text-sm text-ink outline-none focus-visible:ring-1 focus-visible:ring-navy"
              >
                {SORT_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
            </label>
          </div>

          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-4">
              {chips.map(chip => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.remove}
                  aria-label={`Quitar filtro ${chip.label}`}
                  className="flex items-center gap-2 border border-line px-3 py-1.5 text-xs text-ink hover:border-ink"
                >
                  {chip.label}
                  <X size={12} />
                </button>
              ))}
              {chips.length > 1 && (
                <button
                  type="button"
                  onClick={() => { setFilters(EMPTY_FILTERS); if (categoryId) navigate('/products'); }}
                  className="text-xs text-stone underline hover:text-ink"
                >
                  Limpiar todo
                </button>
              )}
            </div>
          )}

          {results.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-10 pt-6 md:grid-cols-3 md:gap-x-4">
              {results.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          ) : (
            <div className="py-28 text-center">
              <p className="font-serif text-2xl text-ink">No hay productos con estos filtros</p>
              <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="mt-3 text-sm text-navy underline">
                Limpiar filtros
              </button>
            </div>
          )}
        </div>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Filtros">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-bone">
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="text-2xl">Filtros</h2>
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Cerrar filtros" className="p-2">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5">{panel}</div>
            <div className="border-t border-line p-4">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-full bg-ink py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-bone"
              >
                Ver {results.length} producto{results.length !== 1 ? 's' : ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
