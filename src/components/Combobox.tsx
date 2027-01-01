import { useEffect, useId, useRef, useState } from 'react';

export const normalizePlace = (value: string) =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Lista con buscador: se escribe para filtrar y solo se puede elegir una opción real. */
export default function Combobox({ label, value, options, onChange, placeholder = 'Escribe para buscar…', disabled = false, emptyOption, floating = false }: {
  label: string; value: string; options: string[]; onChange: (value: string) => void;
  placeholder?: string; disabled?: boolean; emptyOption?: string;
  /** Nombre montado sobre el borde, como en el ingreso y el registro. */
  floating?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const term = normalizePlace(query);
  const starts = options.filter(o => normalizePlace(o).startsWith(term));
  const matches = term ? [...starts, ...options.filter(o => !starts.includes(o) && normalizePlace(o).includes(term))] : options;
  const items = emptyOption && !term ? ['', ...matches] : matches;

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const choose = (option: string) => { onChange(option); setOpen(false); setQuery(''); };
  const openList = () => { setOpen(true); setQuery(''); setActive(0); };

  // Al salir, si lo escrito es exactamente una opción se toma; si no, queda la anterior.
  const leave = () => {
    const exact = options.find(o => normalizePlace(o) === term);
    if (term && exact) onChange(exact);
    setOpen(false);
    setQuery('');
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return openList();
      setActive(a => Math.max(0, Math.min(items.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (items[active] !== undefined) choose(items[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  };

  return (
    <div className={floating ? 'relative pt-2' : 'relative'}>
      <label htmlFor={id} className={floating ? 'absolute left-3 top-0 z-10 bg-white px-1.5 text-xs text-ink' : 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-500'}>{label}</label>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && items[active] !== undefined ? `${id}-${active}` : undefined}
        autoComplete="off"
        disabled={disabled}
        value={open ? query : value}
        placeholder={open && value ? value : placeholder}
        onFocus={openList}
        onClick={() => !open && openList()}
        onBlur={leave}
        onChange={e => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onKeyDown={onKeyDown}
        className={`w-full border bg-white pr-9 text-base outline-none disabled:bg-gray-50 disabled:text-gray-400 sm:text-sm ${
          floating ? 'rounded-xl border-gray-300 py-4 pl-4 focus:border-navy' : 'border-gray-200 py-2.5 pl-3 focus:border-gray-600'
        }`}
      />
      <svg aria-hidden="true" className={`pointer-events-none absolute right-3 text-gray-400 ${floating ? 'bottom-5' : 'bottom-3.5'}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg>
      {open && !disabled && (
        <ul ref={list} id={`${id}-list`} role="listbox"
          className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto border border-gray-300 bg-white shadow-lg">
          {items.map((option, i) => (
            <li key={option || '(vacío)'} id={`${id}-${i}`} role="option" aria-selected={option === value}
              onMouseDown={e => e.preventDefault()}
              onClick={() => choose(option)}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2.5 text-sm ${i === active ? 'bg-cream text-navy' : 'text-gray-700'} ${option === value ? 'font-semibold' : ''}`}>
              {option || emptyOption}
            </li>
          ))}
          {items.length === 0 && <li className="px-3 py-2.5 text-sm text-gray-500">No hay resultados</li>}
        </ul>
      )}
    </div>
  );
}
