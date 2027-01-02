import { Link } from 'react-router';
import { useStore } from '../context/StoreContext';
import { formatPrice, type Product } from '../data/products';
import { Heart } from './Icons';

export default function ProductCard({ product }: { product: Product }) {
  const { addToCart, toggleFavorite, isFavorite } = useStore();
  const fav = isFavorite(product.id);
  const soldOut = product.stock <= 0;
  const saving = product.originalPrice && product.originalPrice > product.price ? product.originalPrice - product.price : 0;
  const tag = product.isBestSeller ? 'Más vendido' : product.isNew ? 'Nuevo' : null;
  const options = product.variants?.length ?? 0;
  const href = `/product/${product.id}`;

  return (
    <article className="group relative flex h-full flex-col items-center text-center">
      <Link to={href} className="block aspect-square w-full overflow-hidden bg-white p-2">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className={`h-full w-full object-contain transition-transform duration-500 group-hover:scale-105 ${soldOut ? 'opacity-50' : ''}`}
        />
      </Link>

      {tag && (
        <span className="pointer-events-none absolute right-1 top-1 rounded-full bg-navy px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white md:px-4 md:text-xs">
          {tag}
        </span>
      )}

      <div className="flex w-full flex-1 flex-col items-center pt-3">
        {/* La fila se reserva siempre para que los nombres queden alineados entre tarjetas. */}
        <div className="flex min-h-6 items-center md:min-h-7">
          {saving > 0 && (
            <span className="rounded-full border-[1.5px] border-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 md:px-3 md:text-sm">
              −{product.discount}% oferta
            </span>
          )}
        </div>
        <p className="mt-2 text-xs text-stone">{product.brand || product.category}</p>
        <Link to={href} className="mt-1 line-clamp-2 text-sm leading-snug text-ink hover:underline md:text-base">
          {product.name}
        </Link>

        <div className="mt-auto w-full pt-3">
          <p className="flex flex-wrap items-baseline justify-center gap-x-2">
            <span className={`text-base font-bold md:text-lg ${saving > 0 ? 'text-emerald-700' : 'text-ink'}`}>{formatPrice(product.price)}</span>
            {saving > 0 && <span className="text-xs text-stone line-through">{formatPrice(product.originalPrice!)}</span>}
          </p>
          <p className="min-h-4 text-xs font-semibold text-emerald-700">{saving > 0 && `Ahorras ${formatPrice(saving)}`}</p>
          {options > 1 && (
            <p className="mt-2 inline-block rounded-full border border-line px-3 py-0.5 text-xs text-ink">{options} opciones disponibles</p>
          )}
          <div className="mt-3 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => addToCart(product)}
              disabled={soldOut}
              aria-label={`Agregar ${product.name} al carrito`}
              className="btn-dark h-10 min-w-0 md:h-12 flex-1 px-3 text-xs sm:flex-none sm:px-6"
            >
              {soldOut ? 'Sin stock' : <span>Agregar<span className="hidden xl:inline"> al carrito</span></span>}
            </button>
            <button
              type="button"
              onClick={() => toggleFavorite(product.id)}
              aria-label={fav ? 'Quitar de favoritos' : 'Guardar en favoritos'}
              aria-pressed={fav}
              className={`btn-soft h-10 w-10 flex-shrink-0 md:h-12 md:w-12 ${fav ? '!text-brand-red' : ''}`}
            >
              <Heart size={18} filled={fav} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
