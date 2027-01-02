import { Link } from 'react-router';
import { categoryImage, isCutout } from '../data/editorial';
import { getCategoryCount, type Category, type Product } from '../data/products';

const TINTS: Record<string, string> = { papeleria: '#fdf0c4', belleza: '#ffdee4', capilar: '#e8dff9', facial: '#fbe9d6' };

// Parte de la foto que debe quedar visible al recortarla en la tarjeta.
const FOCUS: Record<string, string> = { capilar: '72% 60%', libros: '25% 70%' };

/** Tarjeta de categoría: la foto llena el recuadro y el nombre va encima. */
export default function CategoryCard({ category, products, big = false, className = '' }: {
  category: Category;
  products: Product[];
  big?: boolean;
  className?: string;
}) {
  const image = categoryImage(category.slug) ?? products.find(p => p.categoryId === category.slug)?.image;
  const cutout = isCutout(image); // foto sobre blanco: se funde con el color de la tarjeta
  const count = getCategoryCount(category.slug, products);

  return (
    <Link
      to={`/categories/${category.slug}`}
      className={`group relative isolate overflow-hidden rounded-2xl ${className}`}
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
}
