import { Link } from 'react-router';

/** Título centrado: la primera palabra gruesa y el resto delgado. */
export default function SectionHeading({ title, to, linkLabel = 'Ver todo', boldLast = false }: { title: string; to?: string; linkLabel?: string; boldLast?: boolean }) {
  const words = title.split(' ');
  const cut = boldLast ? words.length - 1 : 1;
  const parts = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
  return (
    <div className="mb-4 text-center md:mb-10">
      <h2 className="text-[1.6rem] leading-tight tracking-tight text-navy md:text-6xl">
        <span className={boldLast ? 'font-extralight' : 'font-bold'}>{parts[0]}</span> <span className={boldLast ? 'font-bold' : 'font-extralight'}>{parts[1]}</span>
      </h2>
      {to && (
        <Link to={to} className="btn-soft group mt-3 px-4 py-2 text-[11px] md:mt-5 md:px-6 md:py-3 md:text-xs tracking-[0.18em]">
          {linkLabel}
          <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
        </Link>
      )}
    </div>
  );
}
