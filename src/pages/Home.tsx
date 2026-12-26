import { Link } from 'react-router';
import HomeHero from '../components/HomeHero';
import TrustBar from '../components/TrustBar';
import OfferBanners from '../components/OfferBanners';
import OfferShowcase from '../components/OfferShowcase';
import CategoryCard, { AllProductsCard } from '../components/CategoryCard';
import ProductCarousel from '../components/ProductCarousel';
import { useStore } from '../context/StoreContext';
import { STATIONERY_IMAGE } from '../data/editorial';
import type { Product } from '../data/products';

function SectionTitle({ title, to }: { title: string; to: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <h2 className="text-3xl text-ink md:text-4xl">{title}</h2>
      <Link to={to} className="whitespace-nowrap border-b border-ink pb-0.5 text-xs uppercase tracking-[0.16em] text-ink hover:border-navy hover:text-navy">
        Ver todo
      </Link>
    </div>
  );
}

function ProductSection({ title, products }: { title: string; products: Product[] }) {
  if (!products.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 pt-20 md:px-6 md:pt-28">
      <SectionTitle title={title} to="/products" />
      <ProductCarousel products={products} />
    </section>
  );
}

export default function Home() {
  const { products, categories, catalogLoading } = useStore();

  return (
    <div>
      <HomeHero />

      <OfferShowcase />
      <div className="pt-6"><OfferBanners bare ownOnly /></div>

      {catalogLoading && <p className="py-24 text-center text-sm text-stone">Cargando catálogo…</p>}

      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-20 md:px-6 md:pt-28">
          <SectionTitle title="Categorías" to="/categories" />
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-4">
            {categories.map(cat => <CategoryCard key={cat.id} category={cat} products={products} />)}
        {categories.length % 2 === 1 && <AllProductsCard count={products.length} />}
          </div>
        </section>
      )}

      <ProductSection title="Selección de la casa" products={products.filter(p => p.isBestSeller)} />

      {/* Bloque editorial */}
      <section className="mt-20 bg-cream md:mt-28">
        <div className="mx-auto grid max-w-7xl md:grid-cols-2">
          <img src={STATIONERY_IMAGE} alt="Pluma estilográfica sobre una hoja manuscrita" loading="lazy" className="h-72 w-full object-cover md:h-[460px]" />
          <div className="flex flex-col justify-center px-6 py-12 md:px-16">
            <p className="mb-3 text-xs uppercase tracking-[0.24em] text-navy">Papelería</p>
            <h2 className="max-w-sm text-4xl leading-tight text-ink">Escribir todavía es un placer</h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-stone">
              Cuadernos, colores y bolígrafos para estudiar, trabajar y crear.
            </p>
            <Link to="/categories/papeleria" className="mt-6 self-start border-b border-ink pb-0.5 text-xs uppercase tracking-[0.16em] text-ink hover:border-navy hover:text-navy">
              Explorar papelería
            </Link>
          </div>
        </div>
      </section>

      <ProductSection title="Novedades" products={products.filter(p => p.isNew)} />

      <TrustBar />
    </div>
  );
}
