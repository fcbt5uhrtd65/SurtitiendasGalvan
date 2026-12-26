import { Link } from 'react-router';
import { useStore } from '../context/StoreContext';
import { formatPrice, type Product } from '../data/products';
import { Heart, Plus } from './Icons';

export default function ProductCard({ product }: { product: Product }) {
  const { addToCart, toggleFavorite, isFavorite } = useStore();
  const fav = isFavorite(product.id);
  const soldOut = product.stock <= 0;
  const saving = product.originalPrice && product.originalPrice > product.price ? product.originalPrice - product.price : 0;

  return (
    <article className="group relative flex h-full flex-col">
      <Link to={`/product/${product.id}`} className="block aspect-[4/5] overflow-hidden bg-cream">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${soldOut ? 'opacity-50' : ''}`}
        />
      </Link>

      {saving > 0 && (
        <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-emerald-600 px-2.5 py-1 text-sm font-bold text-white">
          −{product.discount}%
        </span>
      )}

      <button
        type="button"
        onClick={() => toggleFavorite(product.id)}
        aria-label={fav ? 'Quitar de favoritos' : 'Guardar en favoritos'}
        aria-pressed={fav}
        className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-bone/90 text-ink hover:text-navy"
      >
        <Heart size={16} filled={fav} />
      </button>

      <div className="flex flex-1 flex-col pt-3">
        <p className="text-[10px] uppercase tracking-[0.18em] text-stone">{product.brand}</p>
        <Link to={`/product/${product.id}`} className="mt-1 line-clamp-2 text-sm leading-snug text-ink hover:underline">
          {product.name}
        </Link>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="min-w-0">
            {saving > 0 && <p className="text-xs text-stone line-through">{formatPrice(product.originalPrice!)}</p>}
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className={saving > 0 ? 'text-xl font-bold text-emerald-700' : 'text-[15px] font-medium text-ink'}>{formatPrice(product.price)}</span>
              {soldOut && <span className="text-xs text-stone">Agotado</span>}
            </p>
            {saving > 0 && <p className="text-xs font-semibold text-emerald-700">Ahorras {formatPrice(saving)}</p>}
          </div>
          <button
            type="button"
            onClick={() => addToCart(product)}
            disabled={soldOut}
            aria-label={`Agregar ${product.name} al carrito`}
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-line text-ink transition-colors hover:border-ink hover:bg-ink hover:text-bone disabled:invisible"
          >
            <Plus size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
