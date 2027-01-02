import { useEffect, useState } from 'react';

// Afiches de "Promos Surti". Para cambiarlos: pon la imagen en public/promos y edita esta lista.
const PROMOS = [
  { file: 'bronquisol', name: 'Bronquisol Flem niños 120 ml: antes $29.500, ahora $26.550' },
  { file: 'genoprazol', name: 'Genoprazol 10 mg x 14 cápsulas: antes $9.300, ahora $8.370' },
  { file: 'alivrub', name: 'AlivRub lata 12 g: antes $3.950, ahora $3.555' },
  { file: 'claritromicina', name: 'Claritromicina Memphis 500 mg x 10: antes $17.500, ahora $15.750' },
  { file: 'pestanas', name: 'Pestañas postizas Itis Beauty: antes $1.800, ahora $1.620' },
];

export default function PromoPosters() {
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (open === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') setOpen(i => (i === null ? i : (i + 1) % PROMOS.length));
      if (e.key === 'ArrowLeft') setOpen(i => (i === null ? i : (i + PROMOS.length - 1) % PROMOS.length));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);

  const arrow = 'flex h-10 w-10 flex-none items-center justify-center rounded-lg border border-line bg-white text-lg text-ink hover:border-navy hover:bg-navy hover:text-white';

  return (
    <div aria-label="Promos Surti" role="group" className="mx-auto mb-8 max-w-4xl">
      {/* Un afiche grande y los demás pequeños a su lado. */}
      <div className="scrollbar-none flex snap-x gap-3 overflow-x-auto md:grid md:grid-cols-4 md:gap-4 md:overflow-visible">
        {PROMOS.map((promo, i) => (
          <button key={promo.file} type="button" onClick={() => setOpen(i)}
            className={`group relative overflow-hidden rounded-2xl border border-line bg-white max-md:w-[44%] max-md:flex-none max-md:snap-start ${i === 0 ? 'md:col-span-2 md:row-span-2' : ''}`}>
            <img src={`/promos/${promo.file}.webp`} alt={promo.name} loading="lazy" width={720} height={1280}
              className={`w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${i === 0 ? 'aspect-[9/16] md:absolute md:inset-0 md:aspect-auto md:h-full' : 'aspect-[9/16]'}`} />
          </button>
        ))}
      </div>

      {open !== null && (
        <div role="dialog" aria-modal="true" aria-label={PROMOS[open].name} onClick={() => setOpen(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center gap-3 bg-ink/90 p-4">
          <button type="button" aria-label="Anterior" onClick={e => { e.stopPropagation(); setOpen((open + PROMOS.length - 1) % PROMOS.length); }} className={arrow}>‹</button>
          <img src={`/promos/${PROMOS[open].file}.webp`} alt={PROMOS[open].name} onClick={e => e.stopPropagation()} className="max-h-[92vh] min-w-0 rounded-xl" />
          <button type="button" aria-label="Siguiente" onClick={e => { e.stopPropagation(); setOpen((open + 1) % PROMOS.length); }} className={arrow}>›</button>
          <button type="button" aria-label="Cerrar" onClick={() => setOpen(null)} className={`${arrow} absolute right-4 top-4`}>×</button>
        </div>
      )}
    </div>
  );
}
