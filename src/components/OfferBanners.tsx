import { Link } from 'react-router';

// Toda imagen guardada en src/assets/ofertas/ aparece aquí, en orden de nombre.
// Los archivos "ejemplo-*" son de muestra: se ocultan al agregar imágenes propias.
const files = import.meta.glob('../assets/ofertas/*.{jpg,jpeg,png,webp,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const all = Object.entries(files).sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }));
const own = all.filter(([path]) => !path.includes('/ejemplo-'));
const banners = (own.length ? own : all).map(([, url]) => url);

export default function OfferBanners({ bare = false, ownOnly = false }: { bare?: boolean; ownOnly?: boolean }) {
  if (!banners.length || (ownOnly && !own.length)) return null;

  return (
    <section aria-label="Ofertas" className={`mx-auto max-w-7xl px-4 md:px-6 ${bare ? '' : 'pt-12 md:pt-16'}`}>
      {!bare && <h2 className="mb-6 text-3xl text-navy md:text-4xl">Ofertas</h2>}
      <div className="scrollbar-none flex snap-x snap-mandatory gap-3 overflow-x-auto md:gap-4">
        {banners.map((url, i) => (
          <Link
            key={url}
            to="/categories/ofertas"
            className="aspect-[2/1] w-[86%] flex-none snap-start overflow-hidden bg-cream md:w-[calc((100%-1rem)/2)]"
          >
            <img src={url} alt={`Oferta ${i + 1}`} className="h-full w-full object-cover" />
          </Link>
        ))}
      </div>
    </section>
  );
}
