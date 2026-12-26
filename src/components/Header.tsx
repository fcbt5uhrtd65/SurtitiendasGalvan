import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { useStore } from '../context/StoreContext';
import { searchProducts } from '../utils/search';
import logo from '../assets/logo.png';
import { Search, ShoppingCart, Heart, User, X, Package, LogOut } from './Icons';

export default function Header() {
  const navigate = useNavigate();
  const { cartCount, favorites, searchHistory, addSearch, currentUser, logout, products, categories } = useStore();
  const [query, setQuery] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const suggestions = suggestionsOpen ? searchProducts(products, query).slice(0, 6) : [];

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSuggestionsOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const submitSearch = () => {
    if (!query.trim()) return;
    addSearch(query.trim());
    navigate(`/search?q=${encodeURIComponent(query)}`);
    setSuggestionsOpen(false);
    setSearchFocused(false);
  };

  const iconLink = 'relative flex h-10 w-10 items-center justify-center text-ink hover:text-navy';
  const badge = 'absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-red px-1 text-[9px] font-medium leading-none text-bone';

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bone">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 px-4 py-3 md:flex-nowrap md:px-6">
        <Link to="/home" className="order-1 flex-shrink-0">
          <img src={logo} alt="Surtitiendas Galván" className="h-11 w-auto md:h-14" />
        </Link>

        <div className="relative order-3 mt-2 w-full md:order-2 md:mx-auto md:mt-0 md:max-w-md md:flex-1" ref={searchRef}>
          <div className="flex items-center gap-3 border-b border-line focus-within:border-ink">
            <button type="button" onClick={submitSearch} aria-label="Buscar" className="py-2 text-stone hover:text-ink">
              <Search size={16} />
            </button>
            <input
              value={query}
              onChange={e => { setQuery(e.target.value); setSuggestionsOpen(true); }}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
              onKeyDown={e => { if (e.key === 'Enter') submitSearch(); }}
              placeholder="Buscar productos o marcas"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink outline-none"
            />
            {query && (
              <button type="button" onClick={() => { setQuery(''); setSuggestionsOpen(false); }} aria-label="Borrar búsqueda" className="text-stone hover:text-ink">
                <X size={14} />
              </button>
            )}
          </div>

              {/* Suggestions dropdown */}
              {suggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 shadow-sm mt-1.5 z-50  overflow-hidden">
                  {suggestions.map(p => (
                    <button
                      key={p.id}
                      onClick={() => { addSearch(p.name); navigate(`/product/${p.id}`); setQuery(''); setSuggestionsOpen(false); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 text-left border-b border-gray-50 last:border-0"
                    >
                      <img src={p.image} alt={p.name} className="w-9 h-9 object-cover bg-gray-100 rounded-md flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm text-gray-800 font-medium truncate">{p.name}</p>
                        <p className="text-xs text-gray-400">{p.brand}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Recent searches (shown when input focused and empty) */}
              {!query && searchFocused && searchHistory.length > 0 && (
                <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 shadow-sm mt-1.5 z-50  overflow-hidden">
                  <p className="px-4 pt-3 pb-1 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Búsquedas recientes</p>
                  {searchHistory.slice(0, 5).map(term => (
                    <button
                      key={term}
                      onClick={() => { addSearch(term); navigate(`/search?q=${encodeURIComponent(term)}`); }}
                      className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-50 text-left"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4.75"/>
                      </svg>
                      <span className="text-sm text-gray-600">{term}</span>
                    </button>
                  ))}
                </div>
              )}
        </div>

        <div className="order-2 ml-auto flex flex-shrink-0 items-center md:order-3 md:ml-0">
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => currentUser ? setAccountOpen(o => !o) : navigate('/login')}
              aria-label={currentUser ? `Mi cuenta: ${currentUser.name}` : 'Ingresar a mi cuenta'}
              className={iconLink}
            >
              <User size={20} />
              {currentUser && <span className="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-navy" />}
            </button>

                {accountOpen && currentUser && (
                  <div className="absolute top-full right-0 mt-1.5 bg-white border border-gray-200 shadow-sm  overflow-hidden w-52 z-50">
                    <button onClick={() => { navigate('/account'); setAccountOpen(false); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 text-left">
                      <User size={15} /> Mi cuenta
                    </button>
                    <button onClick={() => { navigate('/orders'); setAccountOpen(false); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 text-left">
                      <Package size={15} /> Mis pedidos
                    </button>
                    <button onClick={() => { logout(); setAccountOpen(false); navigate('/home'); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-stone hover:bg-gray-50 text-left border-t border-gray-100">
                      <LogOut size={15} /> Cerrar sesión
                    </button>
                  </div>
                )}
          </div>

          <NavLink to="/favorites" aria-label="Favoritos" className={iconLink}>
            <Heart size={20} />
            {favorites.length > 0 && <span className={badge}>{favorites.length}</span>}
          </NavLink>
          <NavLink to="/cart" aria-label="Carrito" className={iconLink}>
            <ShoppingCart size={20} />
            {cartCount > 0 && <span className={badge}>{cartCount}</span>}
          </NavLink>
        </div>
      </div>

      <nav aria-label="Categorías" className="scrollbar-none overflow-x-auto bg-navy">
        <ul className="mx-auto flex w-max gap-7 px-4 md:px-6">
          {[{ to: '/categories/ofertas', label: 'Ofertas' }, ...categories.map(c => ({ to: `/categories/${c.slug}`, label: c.name }))].map(item => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  `block whitespace-nowrap border-b-2 py-2.5 text-[11px] uppercase tracking-[0.16em] ${
                    item.to === '/categories/ofertas' ? 'bg-brand-red px-4 font-semibold text-bone' : 'text-bone/80 hover:text-bone'
                  } ${isActive ? 'border-bone text-bone' : 'border-transparent'}`
                }
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
