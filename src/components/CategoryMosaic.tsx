import { Link } from 'react-router';
import { categoryImage, isCutout } from '../data/editorial';
import { getCategoryCount, type Category, type Product } from '../data/products';

const TINTS: Record<string, string> = { papeleria: '#fdf0c4', belleza: '#ffdee4', capilar: '#e8dff9', facial: '#fbe9d6' };

// Parte de la foto que debe quedar visible al recortarla en la tarjeta.
const FOCUS: Record<string, string> = { capilar: '72% 60%', libros: '25% 70%' };

/** Mosaico de categorías: la primera grande y las dos que siguen a las cuatro primeras, anchas. */
export default function CategoryMosaic({ categories, products }: { categories: Category[]; products: Product[] }) {
  return (
    <section aria-label="Categorías" className="mx-auto max-w-7xl px-4 pt-9 md:px-6 md:pt-20 lg:grid lg:grid-cols-[240px_1fr] lg:gap-10">
      <div className="mb-4 md:mb-8 lg:mb-0">
        <h2 className="text-[1.6rem] leading-[1.05] tracking-tight text-navy md:text-5xl">
          <span className="font-bold">Explora</span> <span className="font-extralight">por categoría</span>
        </h2>
        <p className="mt-5 hidden max-w-sm text-sm leading-relaxed text-stone md:block">
          Todo lo que necesitas para tu casa, tu estudio y tu belleza, en un solo lugar.
        </p>
        <Link to="/products" className="btn-soft mt-3 px-4 py-2 text-[11px] md:mt-6 md:px-6 md:py-3.5 md:text-xs tracking-[0.18em]">
          Ver todo · {products.length}
        </Link>
      </div>

      <div className="grid auto-rows-[120px] grid-cols-2 gap-3 md:auto-rows-[240px] md:grid-cols-4 md:gap-4">
        {categories.map((category, i) => {
          const image = categoryImage(category.slug) ?? products.find(p => p.categoryId === category.slug)?.image;
          const cutout = isCutout(image); // foto sobre blanco: se funde con el color de la tarjeta
          const big = i === 0;
          const wide = i === 5 || i === 6;
          const count = getCategoryCount(category.slug, products);
          return (
            <Link
              key={category.id}
              to={`/categories/${category.slug}`}
              className={`group relative isolate overflow-hidden rounded-2xl ${big ? 'col-span-2 row-span-2' : wide ? 'col-span-2' : ''}`}
              style={{ backgroundColor: TINTS[category.slug] ?? '#f1f2f6' }}
            >
              {image && (
                <img
                  src={image}
                  alt=""
                  style={{ objectPosition: cutout ? undefined : FOCUS[category.slug] }}
                  loading="lazy"
                  className={`absolute transition-transform duration-500 group-hover:scale-105 ${
                    cutout
                      ? `inset-x-2 top-2 w-[calc(100%-1rem)] object-contain mix-blend-multiply ${big ? 'h-[calc(100%-5.5rem)]' : 'h-[calc(100%-4rem)]'}`
                      : 'inset-0 h-full w-full object-cover'
                  }`}
                />
              )}
              {!cutout && <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />}
              <span className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 md:p-4 ${big ? 'md:p-6' : ''} ${cutout ? 'text-navy' : 'text-white'}`}>
                <span>
                  <span className={`block font-bold leading-tight ${big ? 'text-xl md:text-4xl' : 'text-base md:text-xl'}`}>{category.name}</span>
                  <span className="block text-xs opacity-80">{count} producto{count !== 1 ? 's' : ''}</span>
                </span>
                <span aria-hidden className="text-xl">→</span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
