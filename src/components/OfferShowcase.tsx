import { useStore } from '../context/StoreContext';
import type { Product } from '../data/products';
import ProductCarousel from './ProductCarousel';
import SectionHeading from './SectionHeading';
import PromoPosters from './PromoPosters';

const discountOf = (p: Product) => (p.originalPrice && p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0);
const kindOf = (p: Product) => p.name.split(' ')[0].toLowerCase();

/** Ofertas de la portada: una sola fila de tarjetas iguales y, debajo, los afiches. */
export default function OfferShowcase() {
  const { products } = useStore();
  const all = products.filter(p => discountOf(p) > 0 && p.stock > 0);
  // Las fotos propias de la tienda (rutas "/...") mandan sobre las de ejemplo de banco de imágenes.
  const own = all.filter(p => p.image.startsWith('/'));
  const offers = (own.length ? own : all).sort((a, b) => discountOf(b) - discountOf(a));
  // Primero uno de cada tipo, para que la fila no repita el mismo producto en varios colores.
  const first = offers.filter((p, i) => offers.findIndex(o => kindOf(o) === kindOf(p)) === i);
  const ordered = [...first, ...offers.filter(p => !first.includes(p))].slice(0, 12);

  return (
    <>
      {ordered.length > 0 && (
        <section aria-label="Ofertas" className="mx-auto max-w-7xl px-4 pt-5 max-md:order-first max-md:pb-8 md:px-6 md:pt-20">
          <SectionHeading title="Ofertas del momento" to="/categories/ofertas" linkLabel="Ver todas" />
          <ProductCarousel products={ordered} />
        </section>
      )}
      <section className="mx-auto max-w-7xl px-4 pt-9 md:px-6 md:pt-20">
        <SectionHeading title="Promos Surti" />
        <PromoPosters />
      </section>
    </>
  );
}
