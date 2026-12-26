import { useRef } from 'react';
import { Link } from 'react-router';
import { useStore } from '../context/StoreContext';
import { formatPrice, type Product } from '../data/products';

const discountOf = (p: Product) => (p.originalPrice && p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0);
const FRAME = 'h-[540px] w-[290px] flex-none snap-start rounded-2xl md:w-[340px]';

function Tile({ product, big }: { product: Product; big?: boolean }) {
  return (
    <Link to={`/product/${product.id}`} className="flex min-h-0 flex-col rounded-xl border border-gray-100 bg-white p-2.5 shadow-sm transition-shadow hover:shadow-md">
      <img src={product.image} alt={product.name} loading="lazy" className="min-h-0 w-full flex-1 object-contain" />
      <p className="mt-1 truncate text-xs text-stone">{product.name}</p>
      <div className="flex items-center gap-1.5">
        <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-xs font-bold text-white">-{discountOf(product)}%</span>
        <span className={`font-bold text-emerald-700 ${big ? 'text-xl' : 'text-sm'}`}>{formatPrice(product.price)}</span>
      </div>
      <p className={`truncate font-semibold text-emerald-700 ${big ? 'text-xs' : 'text-[10px]'}`}>Ahorras {formatPrice(product.originalPrice! - product.price)}</p>
    </Link>
  );
}

// Fotos subidas por la tienda (no las de banco de imágenes de los productos de ejemplo).
const isOwnPhoto = (p: Product) => p.image.startsWith('/');

const GROUPS: [RegExp, string][] = [
  [/^marcador/i, 'Marcadores'], [/^l[aá]pi[cz]/i, 'Lápices'], [/^cinta/i, 'Cintas'], [/^bol[ií]grafo/i, 'Bolígrafos'],
  [/^foami/i, 'Foami'], [/^resaltador/i, 'Resaltadores'], [/^(pegante|pasta|plastilina|pintura|acuarela)/i, 'Arte y manualidades'],
];

/** Carrusel de ofertas por tipo de producto. Se llena solo con los productos en promoción. */
export default function OfferShowcase() {
  const { products, categories } = useStore();
  const track = useRef<HTMLDivElement>(null);

  const offers = products.filter(p => discountOf(p) > 0 && p.stock > 0);
  const own = offers.filter(isOwnPhoto);
  const byTitle = new Map<string, { title: string; slug: string; items: Product[] }>();
  for (const product of own.length ? own : offers) {
    const title = GROUPS.find(([pattern]) => pattern.test(product.name))?.[1]
      ?? categories.find(c => c.slug === product.categoryId)?.name ?? product.category;
    const group = byTitle.get(title) ?? { title, slug: product.categoryId, items: [] };
    group.items.push(product);
    byTitle.set(title, group);
  }
  const groups = [...byTitle.values()];
  groups.forEach(g => g.items.sort((a, b) => discountOf(b) - discountOf(a)));
  groups.sort((a, b) => discountOf(b.items[0]) - discountOf(a.items[0]));
  if (!groups.length) return null;

  const scroll = (direction: number) => track.current?.scrollBy({ left: direction * 360, behavior: 'smooth' });
  const arrow = 'absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-2xl text-navy shadow-lg md:flex';

  return (
    <section aria-label="Ofertas por categoría" className="mx-auto max-w-7xl px-4 pt-12 md:px-6 md:pt-16">
      <div className="mb-6 flex items-end justify-between">
        <h2 className="text-3xl text-navy md:text-4xl">Ofertas</h2>
        <Link to="/categories/ofertas" className="border-b border-ink pb-0.5 text-xs uppercase tracking-[0.16em] text-ink">Ver todas</Link>
      </div>
      <div className="relative">
        <button onClick={() => scroll(-1)} aria-label="Ofertas anteriores" className={`${arrow} -left-4`}>‹</button>
        <div ref={track} className="scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
          {groups.flatMap(({ title, slug, items }, index) => {
            const [first, ...rest] = items.slice(0, 3);
            const max = discountOf(first);
            const card = (
              <article key={title} className={`${FRAME} flex flex-col border border-gray-200 bg-white p-3.5`}>
                <Link to={`/categories/${slug}`} className="mb-3 flex items-center gap-3 text-navy">
                  <span className="leading-none">
                    <span className="block text-[9px] font-semibold uppercase">Hasta</span>
                    <span className="text-5xl font-bold">{max}</span><span className="text-sm font-bold">% dcto</span>
                  </span>
                  <span className="flex-1 text-xl font-bold leading-tight">{title}</span>
                  <span aria-hidden className="text-2xl">→</span>
                </Link>
                <div className={`grid min-h-0 flex-1 gap-2.5 ${rest.length ? 'grid-rows-[1.25fr_1fr]' : ''}`}>
                  <Tile product={first} big />
                  {rest.length > 0 && <div className={`grid min-h-0 gap-2.5 ${rest.length > 1 ? 'grid-cols-2' : ''}`}>{rest.map(p => <Tile key={p.id} product={p} />)}</div>}
                </div>
              </article>
            );
            // Cada dos categorías, una tarjeta de campaña a color.
            if (index % 2) return [card];
            return [card, (
              <Link key={`promo-${title}`} to={`/product/${first.id}`}
                className={`${FRAME} flex flex-col p-6 text-bone ${index % 4 ? 'bg-brand-red' : 'bg-navy'}`}>
                <p className="text-3xl font-bold leading-tight">{title} con hasta {max}% de descuento</p>
                <div className="my-5 flex min-h-0 flex-1 items-center justify-center rounded-2xl bg-white p-3">
                  <img src={first.image} alt="" loading="lazy" className="h-full w-full object-contain" />
                </div>
                <span className="self-start rounded-full bg-white px-5 py-2 text-xs font-bold uppercase tracking-wider text-navy">Aprovecha</span>
              </Link>
            )];
          })}
        </div>
        <button onClick={() => scroll(1)} aria-label="Más ofertas" className={`${arrow} -right-4`}>›</button>
      </div>
    </section>
  );
}
