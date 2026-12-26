import CategoryCard, { AllProductsCard } from '../components/CategoryCard';
import { useStore } from '../context/StoreContext';

export default function Categories() {
  const { categories, products, catalogLoading } = useStore();

  if (catalogLoading) {
    return <div className="py-24 text-center text-sm text-stone">Cargando categorías…</div>;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 md:px-6">
      <h1 className="mb-10 text-4xl text-ink md:text-5xl">Categorías</h1>
      <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-4">
        {categories.map(cat => <CategoryCard key={cat.id} category={cat} products={products} />)}
        {categories.length % 2 === 1 && <AllProductsCard count={products.length} />}
      </div>
    </div>
  );
}
