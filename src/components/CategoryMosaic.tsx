import { Link } from 'react-router';
import type { Category, Product } from '../data/products';
import CategoryCard from './CategoryCard';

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
          const big = i === 0;
          const wide = i === 5 || i === 6;
          return (
            <CategoryCard
              key={category.id}
              category={category}
              products={products}
              big={big}
              className={big ? 'col-span-2 row-span-2' : wide ? 'col-span-2' : ''}
            />
          );
        })}
      </div>
    </section>
  );
}
