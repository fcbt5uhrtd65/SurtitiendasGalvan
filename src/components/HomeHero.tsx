import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useStore } from '../context/StoreContext';
import { formatPrice, type Product } from '../data/products';

const discountOf = (p: Product) => (p.originalPrice && p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0);
const kindOf = (p: Product) => p.name.split(' ')[0].toLowerCase();

const CELLS = 12; // 2 filas de 6 en computador
const SWAP_MS = 2200;

/** Alterna los tipos (marcador, lápiz, cinta…) para que el surtido se vea variado. */
function mixByKind(items: Product[]) {
  const groups = new Map<string, Product[]>();
  for (const p of items) groups.set(kindOf(p), [...(groups.get(kindOf(p)) ?? []), p]);
  const lists = [...groups.values()];
  const longest = Math.max(0, ...lists.map(l => l.length));
  return Array.from({ length: longest }, (_, i) => lists.flatMap(l => l.slice(i, i + 1))).flat();
}

/** Portada: una vitrina del surtido que se renueva de a un producto. */
export default function HomeHero({ offersOnly = false }: { offersOnly?: boolean }) {
  const { products } = useStore();
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);

  const pool = useMemo(
    () => mixByKind(products.filter(p => p.image.startsWith('/') && p.stock > 0 && (!offersOnly || discountOf(p) > 0))),
    [products, offersOnly],
  );
  const rotates = pool.length > CELLS;

  useEffect(() => {
    if (paused || !rotates || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setTick(t => t + 1), SWAP_MS);
    return () => clearInterval(timer);
  }, [paused, rotates]);

  if (!pool.length) return null;
  // Cada paso cambia una sola casilla por el siguiente producto de la lista.
  const cells = Array.from({ length: pool.length >= CELLS ? CELLS : pool.length }, (_, cell) => {
    const rounds = Math.floor((tick + CELLS - 1 - cell) / CELLS);
    return pool[(cell + rounds * CELLS) % pool.length];
  });

  return (
    <section aria-label={offersOnly ? 'Ofertas destacadas' : 'Nuestro surtido'} className="mx-auto max-w-7xl px-4 pt-4 md:px-6 md:pt-6">
      <h1 className="sr-only">{offersOnly ? 'Productos en oferta' : 'Surtitiendas Galván: papelería, oficina y estudio'}</h1>
      <div className="border border-line">
        <ul
          onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}
          className="grid grid-cols-2 gap-px bg-line md:grid-cols-4 lg:grid-cols-6"
        >
          {cells.map((p, cell) => (
            <li key={cell} className={`min-w-0 bg-white ${cell > 7 ? 'hidden lg:block' : cell > 3 ? 'hidden md:block' : ''}`}>
              <Link key={p.id} to={`/product/${p.id}`} className="hero-fade group flex h-full flex-col p-3 md:p-4">
                <div className="flex h-32 items-center justify-center overflow-hidden md:h-44">
                  <img src={p.image} alt={p.name} className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-110" />
                </div>
                <p className="mt-3 truncate text-xs text-stone">{p.name}</p>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                  <span className={`text-base font-semibold ${discountOf(p) ? 'text-emerald-700' : 'text-ink'}`}>{formatPrice(p.price)}</span>
                  {discountOf(p) > 0 && <span className="text-xs font-medium text-brand-red">-{discountOf(p)}%</span>}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
