import { Link } from 'react-router';
import { categoryImage, isCutout } from '../data/editorial';
import { getCategoryCount, type Category, type Product } from '../data/products';

export default function CategoryCard({ category, products }: { category: Category; products: Product[] }) {
  const image = categoryImage(category.slug) ?? products.find(p => p.categoryId === category.slug)?.image;
  const ownPhoto = isCutout(image); // producto sobre blanco: se muestra completo y sin filtro
  const count = getCategoryCount(category.slug, products);

  return (
    <Link to={`/categories/${category.slug}`} className="group block">
      <div className={`aspect-[4/5] overflow-hidden ${ownPhoto ? 'border border-line bg-white' : 'bg-cream'}`}>
        {image && (
          <img
            src={image}
            alt=""
            loading="lazy"
            className={`h-full w-full transition-transform duration-500 group-hover:scale-[1.03] ${ownPhoto ? 'object-contain p-1' : 'object-cover saturate-[.7] sepia-[.12]'}`}
          />
        )}
      </div>
      <h3 className="mt-3 text-sm font-medium text-ink group-hover:text-navy">{category.name}</h3>
      <p className="text-xs text-stone">{count} producto{count !== 1 ? 's' : ''}</p>
    </Link>
  );
}

/** Completa la rejilla cuando el número de categorías es impar. */
export function AllProductsCard({ count }: { count: number }) {
  return (
    <Link to="/products" className="group block">
      <div className="flex aspect-[4/5] items-center justify-center bg-cream px-2 text-center font-serif text-xl text-ink group-hover:text-navy">
        Toda la colección
      </div>
      <p className="mt-3 text-sm font-medium text-ink">Ver todo</p>
      <p className="text-xs text-stone">{count} productos</p>
    </Link>
  );
}
