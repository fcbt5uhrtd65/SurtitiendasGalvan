import { Link } from 'react-router';
import CategoryCard from '../components/CategoryCard';
import { useStore } from '../context/StoreContext';

export default function Categories() {
  const { categories, products, catalogLoading } = useStore();

  if (catalogLoading) {
    return <div className="py-24 text-center text-sm text-stone">Cargando categorías…</div>;
  }

  // La primera va ancha; si así queda un hueco al final, se ensancha también la última.
  const lastWide = categories.length % 2 === 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-12">
      <h1 className="mb-5 text-center text-[1.6rem] leading-tight tracking-tight text-navy md:mb-10 md:text-6xl">
        <span className="font-bold">Nuestras</span> <span className="font-extralight">categorías</span>
      </h1>
      <div className="grid auto-rows-[130px] grid-cols-2 gap-3 md:auto-rows-[280px] md:grid-cols-4 md:gap-4">
        {categories.map((category, i) => (
          <CategoryCard
            key={category.id}
            category={category}
            products={products}
            className={i === 0 || (lastWide && i === categories.length - 1) ? 'col-span-2' : ''}
          />
        ))}
      </div>
      <div className="mt-6 text-center md:mt-10">
        <Link to="/products" className="btn-dark px-6 py-3.5 text-xs tracking-[0.18em]">
          Ver toda la colección · {products.length}
        </Link>
      </div>
    </div>
  );
}
