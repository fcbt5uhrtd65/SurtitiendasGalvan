import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAdmin } from '../context/AdminContext';
import { Search } from './Icons';

type Result = { group: string; label: string; hint?: string; to: string };

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Buscador general del panel (Ctrl + K): secciones, productos, pedidos y clientes. */
export default function AdminSearch({ sections }: { sections: { to: string; label: string }[] }) {
  const navigate = useNavigate();
  const { products, orders, customers } = useAdmin();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const can = (path: string) => sections.some(s => s.to === path);

  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  const results = useMemo<Result[]>(() => {
    const q = plain(query.trim());
    const has = (...texts: (string | undefined)[]) => texts.some(t => t && plain(t).includes(q));
    const pages = sections.filter(s => !q || has(s.label)).map(s => ({ group: 'Ir a', label: s.label, to: s.to }));
    if (!q) return pages.slice(0, 7);
    return [
      ...pages.slice(0, 4),
      ...(can('/admin/products') ? products.filter(p => has(p.name, p.sku, p.brand)).slice(0, 5)
        .map(p => ({ group: 'Productos', label: p.name, hint: `${p.stock} en inventario`, to: `/admin/products?q=${encodeURIComponent(p.name)}` })) : []),
      ...(can('/admin/orders') ? orders.filter(o => has(o.customerName, o.id)).slice(0, 4)
        .map(o => ({ group: 'Pedidos', label: o.customerName, hint: o.date, to: `/admin/orders?q=${encodeURIComponent(o.customerName)}` })) : []),
      ...(can('/admin/customers') ? customers.filter(c => has(`${c.firstName} ${c.lastName}`, c.email)).slice(0, 4)
        .map(c => ({ group: 'Clientes', label: `${c.firstName} ${c.lastName}`.trim() || c.email, hint: c.email, to: `/admin/customers?q=${encodeURIComponent(c.email)}` })) : []),
    ];
  }, [query, sections, products, orders, customers]);

  const go = (result?: Result) => {
    if (!result) return;
    setOpen(false);
    setQuery('');
    input.current?.blur();
    navigate(result.to);
  };

  return (
    <div className="relative hidden w-full max-w-md md:block">
      <div className="flex items-center gap-2 rounded-xl bg-white px-3 shadow-sm focus-within:shadow-md">
        <span className="text-stone"><Search size={16} /></span>
        <input
          ref={input}
          value={query}
          role="combobox"
          aria-expanded={open}
          aria-label="Buscar en el panel"
          placeholder="Buscar productos, clientes o secciones…"
          onChange={e => { setQuery(e.target.value); setIndex(0); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setIndex(i => Math.min(i + 1, results.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setIndex(i => Math.max(i - 1, 0)); }
            if (e.key === 'Enter') go(results[index]);
            if (e.key === 'Escape') input.current?.blur();
          }}
          className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
        <kbd className="rounded-md bg-cream px-1.5 py-0.5 text-[10px] font-semibold text-stone">Ctrl K</kbd>
      </div>
      {open && (
        <ul role="listbox" className="absolute inset-x-0 top-12 z-50 max-h-96 overflow-y-auto rounded-xl bg-white p-2 shadow-2xl">
          {results.length === 0 && <li className="px-3 py-4 text-sm text-stone">No encontré nada con “{query}”.</li>}
          {results.map((r, i) => (
            <li key={`${r.group}-${r.to}-${i}`} role="option" aria-selected={i === index}>
              {(i === 0 || results[i - 1].group !== r.group) && <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-stone">{r.group}</p>}
              <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => go(r)} onMouseEnter={() => setIndex(i)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm ${i === index ? 'bg-cream text-navy' : 'text-ink'}`}>
                <span className="truncate">{r.label}</span>
                {r.hint && <span className="whitespace-nowrap text-xs text-stone">{r.hint}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
