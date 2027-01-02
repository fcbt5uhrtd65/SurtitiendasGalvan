import { Link } from 'react-router';
import HelpCards from '../components/HelpCards';
import TrustBar from '../components/TrustBar';
import OfferBanners from '../components/OfferBanners';
import OfferShowcase from '../components/OfferShowcase';
import CategoryMosaic from '../components/CategoryMosaic';
import SectionHeading from '../components/SectionHeading';
import ProductCarousel from '../components/ProductCarousel';
import { useStore } from '../context/StoreContext';
import { STATIONERY_IMAGE } from '../data/editorial';
import type { Product } from '../data/products';

function ProductSection({ title, products }: { title: string; products: Product[] }) {
  if (!products.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 pt-9 md:px-6 md:pt-20">
      <SectionHeading title={title} to="/products" />
      <ProductCarousel products={products} />
    </section>
  );
}

export default function Home() {
  const { products, categories, catalogLoading } = useStore();

  return (
    // En el celular las ofertas van de primeras (ver OfferShowcase).
    <div className="flex flex-col [&>*]:w-full [&>*]:min-w-0">
      {/* Portada */}
      <section className="bg-cream">
        <div className="grid md:grid-cols-2">
          <img src={STATIONERY_IMAGE} alt="Pluma estilográfica sobre una hoja manuscrita" className="h-40 w-full object-cover md:h-[520px]" />
          <div className="flex flex-col justify-center px-5 py-7 md:px-[7vw] md:py-12">
            <p className="mb-3 text-xs uppercase tracking-[0.24em] text-navy">Papelería</p>
            <h1 className="max-w-md text-[1.75rem] leading-[1.1] tracking-tight text-navy md:text-6xl">
              <span className="font-extralight">Escribir todavía es</span> <span className="font-bold">un placer</span>
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-stone">
              Cuadernos, colores y bolígrafos para estudiar, trabajar y crear.
            </p>
            <Link to="/categories/papeleria" className="btn-soft group mt-5 self-start px-5 py-3 text-xs md:mt-8 md:px-7 md:py-4 md:text-sm tracking-[0.18em]">
              Explorar papelería
              <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
            </Link>
          </div>
        </div>
      </section>

      {catalogLoading && <p className="py-24 text-center text-sm text-stone">Cargando catálogo…</p>}

      {categories.length > 0 && <CategoryMosaic categories={categories} products={products} />}

      <OfferShowcase />
      <div className="pt-6"><OfferBanners bare ownOnly /></div>

      <ProductSection title="Selección de la casa" products={products.filter(p => p.isBestSeller)} />

      <ProductSection title="Novedades para ti" products={products.filter(p => p.isNew)} />

      <HelpCards />

      <TrustBar />
    </div>
  );
}
