import { useSearchParams } from 'react-router';
import { useEffect, useState } from 'react';
import { PageHeader, btnPrimary, btnSecondary, card } from '../../components/admin';
import PromoModal from '../../components/PromoModal';
import { useAdmin } from '../../context/AdminContext';
import { formatPrice, type Product } from '../../data/products';
import { getProduct } from '../../services/catalog.service';
import { ApiError } from '../../services/http';
import CategoryManager from './CategoryManager';
import ProductDrawer, { Toggle } from './ProductDrawer';

type Tab = 'all' | 'active' | 'low' | 'out' | 'inactive';
type Sort = 'name' | 'price-asc' | 'price-desc' | 'stock-asc' | 'stock-desc';

const PAGE = 15;
const LOW = 5;
const active = (p: Product) => p.isActive !== false;

const TABS: [Tab, string, (p: Product) => boolean][] = [
  ['all', 'Todos', () => true],
  ['active', 'Activos', p => active(p) && p.stock > 0],
  ['low', 'Por agotarse', p => active(p) && p.stock > 0 && p.stock <= LOW],
  ['out', 'Agotados', p => active(p) && p.stock === 0],
  ['inactive', 'Inactivos', p => !active(p)],
];

function Status({ product }: { product: Product }) {
  const [text, tone, dot] = !active(product) ? ['Inactivo', 'bg-gray-100 text-gray-600', 'bg-gray-400']
    : product.stock === 0 ? ['Agotado', 'bg-red-50 text-red-700', 'bg-red-500']
    : product.stock <= LOW ? ['Por agotarse', 'bg-amber-50 text-amber-800', 'bg-amber-500']
    : ['Activo', 'bg-emerald-50 text-emerald-700', 'bg-emerald-500'];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />{text}
    </span>
  );
}

/** Cantidad editable: Enter o salir del campo guarda, Esc descarta. */
function Stock({ product, onSave }: { product: Product; onSave: (value: number) => void }) {
  const [value, setValue] = useState(String(product.stock));
  useEffect(() => setValue(String(product.stock)), [product.stock]);
  const commit = () => {
    const number = Number(value);
    if (value.trim() === '' || !Number.isInteger(number) || number < 0) return setValue(String(product.stock));
    if (number !== product.stock) onSave(number);
  };
  return (
    <input type="number" min={0} value={value} aria-label={`Cantidad de ${product.name}`} onChange={e => setValue(e.target.value)} onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setValue(String(product.stock)); }}
      className="w-20 border border-transparent bg-[#f5f6fa] px-3 py-1.5 text-sm font-semibold text-gray-900 outline-none hover:border-gray-300" />
  );
}

function Price({ product }: { product: Product }) {
  if (!product.originalPrice) return <p className="whitespace-nowrap text-sm font-bold text-gray-900">{formatPrice(product.price)}</p>;
  return (
    <div className="whitespace-nowrap">
      <p className="text-sm font-bold text-emerald-700">{formatPrice(product.price)} <span className="rounded-md bg-emerald-600 px-1 py-0.5 text-[10px] text-white">−{product.discount}%</span></p>
      <p className="text-[11px] text-gray-400"><s>{formatPrice(product.originalPrice)}</s> · ahorra {formatPrice(product.originalPrice - product.price)}</p>
    </div>
  );
}

export default function AdminProducts() {
  const [managingCategories, setManagingCategories] = useState(false);
  const { products, productsLoading, categories, updateProduct, deleteProduct, setProductsActive } = useAdmin();
  const [tab, setTab] = useState<Tab>('all');
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  useEffect(() => { const q = params.get('q'); if (q !== null) setSearch(q); }, [params]);
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<Sort>('name');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drawer, setDrawer] = useState<{ product: Product | null } | null>(null);
  const [promo, setPromo] = useState<{ product: Product | null } | null>(null);
  const [menu, setMenu] = useState<{ product: Product; x: number; y: number } | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const query = search.trim().toLowerCase();
  const scoped = products.filter(p =>
    (category === 'all' || p.categoryId === category) && `${p.name} ${p.brand} ${p.sku}`.toLowerCase().includes(query));
  const rows = scoped.filter(TABS.find(t => t[0] === tab)![2]).sort((a, b) =>
    sort === 'price-asc' ? a.price - b.price : sort === 'price-desc' ? b.price - a.price
    : sort === 'stock-asc' ? a.stock - b.stock : sort === 'stock-desc' ? b.stock - a.stock : a.name.localeCompare(b.name));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages - 1);
  const visible = rows.slice(current * PAGE, (current + 1) * PAGE);

  // Cambiar de filtro vuelve a la primera página y olvida la selección, para no actuar sobre filas ocultas.
  useEffect(() => { setPage(0); setSelected(new Set()); }, [tab, search, category]);

  const run = async (action: () => Promise<unknown>, done?: string) => {
    setBusy(true); setError('');
    try { await action(); if (done) setNotice(done); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'No se pudo completar la acción.'); }
    finally { setBusy(false); }
  };
  const edit = (p: Product) => run(async () => setDrawer({ product: await getProduct(p.id, true) }));
  const toggle = (p: Product) => run(() => setProductsActive([p.id], !active(p)), active(p) ? `"${p.name}" ya no se ve en la tienda.` : `"${p.name}" está activo.`);
  const bulk = (value: boolean) => run(async () => {
    await setProductsActive([...selected], value);
    setSelected(new Set());
  }, `${selected.size} productos ${value ? 'activados' : 'desactivados'}.`);
  const remove = (p: Product) => {
    if (window.confirm(`¿Eliminar "${p.name}"?\n\nSi solo quieres ocultarlo, mejor desactívalo.`)) run(() => deleteProduct(p.id), 'Producto eliminado.');
  };
  const pick = (id: string) => setSelected(s => { const next = new Set(s); if (!next.delete(id)) next.add(id); return next; });
  const allPicked = visible.length > 0 && visible.every(p => selected.has(p.id));

  const onSale = products.filter(p => p.originalPrice).length;
  const summary: [string, string | number, string][] = [
    ['Productos', products.length, `${categories.length} categorías`],
    ['Activos', products.filter(TABS[1][2]).length, `${onSale} en oferta`],
    ['Agotados', products.filter(TABS[3][2]).length, `${products.filter(TABS[2][2]).length} por agotarse`],
    ['Inventario a precio de venta', formatPrice(products.filter(active).reduce((sum, p) => sum + p.price * p.stock, 0)), 'solo activos'],
  ];

  const select = 'border border-gray-200 bg-white px-3 py-2.5 text-[13px] font-medium text-gray-700 outline-none';
  const identity = (p: Product) => (
    <button onClick={() => edit(p)} className="flex min-w-0 items-center gap-3 text-left">
      <span className="flex h-14 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-100 bg-white">
        <img src={p.image} alt="" loading="lazy" className={`h-full w-full object-contain ${active(p) ? '' : 'opacity-40 grayscale'}`} />
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-gray-900">{p.name}</span>
        <span className="block truncate text-[11px] text-gray-400">{[p.brand, p.sku].filter(Boolean).join(' · ')}</span>
      </span>
    </button>
  );
  const kebab = (p: Product) => (
    <button aria-label={`Acciones de ${p.name}`} className="rounded-lg px-2.5 py-1 text-lg leading-none text-gray-400 hover:bg-gray-100 hover:text-gray-900"
      onClick={e => {
        const box = e.currentTarget.getBoundingClientRect();
        setMenu({ product: p, x: Math.max(8, box.right - 208), y: Math.min(box.bottom + 4, window.innerHeight - 230) });
      }}>⋮</button>
  );

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <PageHeader title="Productos" subtitle="Catálogo, precios, existencias y ofertas">
        <button type="button" onClick={() => setManagingCategories(true)} className={btnSecondary}>Categorías</button>
        <button onClick={() => setPromo({ product: null })} className={btnSecondary}>% Promocionar categoría</button>
        <button onClick={() => setDrawer({ product: null })} className={btnPrimary}>+ Nuevo producto</button>
      </PageHeader>

      {notice && <div role="status" className="mb-4 flex justify-between rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}<button onClick={() => setNotice('')} aria-label="Cerrar aviso">×</button></div>}
      {error && <div role="alert" className="mb-4 flex justify-between rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}<button onClick={() => setError('')} aria-label="Cerrar aviso">×</button></div>}

      <div className={`${card} mb-5 grid grid-cols-2 overflow-hidden lg:grid-cols-4`}>
        {summary.map(([name, value, hint]) => (
          <div key={name} className="border-b border-r border-[#e8ebf2] px-5 py-4 lg:border-b-0">
            <p className="text-[10px] uppercase tracking-[0.14em] text-stone">{name}</p>
            <p className="mt-1 text-lg font-extrabold tracking-tight text-gray-900 sm:text-2xl">{value}</p>
            <p className="text-[11px] text-gray-400">{hint}</p>
          </div>
        ))}
      </div>

      <div className={card}>
        <div className="flex gap-6 overflow-x-auto overflow-y-hidden border-b border-[#e8ebf2] px-5" role="tablist">
          {TABS.map(([key, name, match]) => (
            <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 py-3.5 text-[13px] font-semibold ${tab === key ? 'border-[#0F2A5F] text-[#0F2A5F]' : 'border-transparent text-gray-500 hover:text-gray-900'}`}>
              {name}<span className={`rounded-full px-2 py-0.5 text-[11px] ${tab === key ? 'bg-[#0F2A5F] text-white' : 'bg-gray-100 text-gray-500'}`}>{scoped.filter(match).length}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-5 py-4">
          {selected.size > 0 ? (
            <div className="flex w-full flex-wrap items-center gap-2 rounded-xl bg-[#eef1f8] px-4 py-2">
              <p className="mr-auto text-[13px] font-semibold text-[#0F2A5F]">{selected.size} seleccionados</p>
              <button disabled={busy} onClick={() => bulk(true)} className={btnSecondary}>Activar</button>
              <button disabled={busy} onClick={() => bulk(false)} className={btnSecondary}>Desactivar</button>
              <button onClick={() => setSelected(new Set())} className="text-xs font-semibold text-gray-500">Cancelar</button>
            </div>
          ) : (
            <>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nombre, marca o código…"
                className="min-w-[220px] flex-1 border border-gray-200 bg-white px-4 py-2.5 text-[13px] outline-none" />
              <select aria-label="Categoría" value={category} onChange={e => setCategory(e.target.value)} className={select}>
                <option value="all">Todas las categorías</option>
                {categories.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
              </select>
              <select aria-label="Ordenar" value={sort} onChange={e => setSort(e.target.value as Sort)} className={select}>
                <option value="name">Nombre A-Z</option>
                <option value="price-asc">Menor precio</option>
                <option value="price-desc">Mayor precio</option>
                <option value="stock-asc">Menor cantidad</option>
                <option value="stock-desc">Mayor cantidad</option>
              </select>
            </>
          )}
        </div>

        {!rows.length && <p className="border-t border-[#e8ebf2] py-16 text-center text-sm text-gray-500">{productsLoading ? 'Cargando productos…' : products.length ? 'Ningún producto en esta vista.' : 'Todavía no hay productos.'}</p>}

        {rows.length > 0 && (
          <>
            <table className="hidden w-full border-t border-[#e8ebf2] md:table">
              <thead>
                <tr>
                  <th className="w-8"><input type="checkbox" aria-label="Seleccionar esta página" checked={allPicked}
                    onChange={() => setSelected(allPicked ? new Set() : new Set(visible.map(p => p.id)))} /></th>
                  <th>Producto</th><th className="hidden xl:table-cell">Categoría</th><th>Precio</th><th>Cantidad</th><th>Estado</th><th>En tienda</th><th />
                </tr>
              </thead>
              <tbody>
                {visible.map(p => (
                  <tr key={p.id}>
                    <td><input type="checkbox" aria-label={`Seleccionar ${p.name}`} checked={selected.has(p.id)} onChange={() => pick(p.id)} /></td>
                    <td className="max-w-[320px]">{identity(p)}</td>
                    <td className="hidden text-[13px] text-gray-500 xl:table-cell">{p.category}</td>
                    <td><Price product={p} /></td>
                    <td><Stock product={p} onSave={stock => run(() => updateProduct(p.id, { stock }), 'Cantidad actualizada.')} /></td>
                    <td><Status product={p} /></td>
                    <td><Toggle label={`${active(p) ? 'Desactivar' : 'Activar'} ${p.name}`} checked={active(p)} disabled={busy} onChange={() => toggle(p)} /></td>
                    <td className="text-right">{kebab(p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="divide-y divide-[#f0f2f7] border-t border-[#e8ebf2] md:hidden">
              {visible.map(p => (
                <li key={p.id} className="space-y-3 px-4 py-4">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">{identity(p)}</div>
                    {kebab(p)}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Price product={p} />
                    <Status product={p} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <label className="flex items-center gap-2">Cantidad <Stock product={p} onSave={stock => run(() => updateProduct(p.id, { stock }), 'Cantidad actualizada.')} /></label>
                    <Toggle label={`${active(p) ? 'Desactivar' : 'Activar'} ${p.name}`} checked={active(p)} disabled={busy} onChange={() => toggle(p)} />
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between gap-3 border-t border-[#e8ebf2] px-5 py-3 text-xs text-gray-500">
              <span>{current * PAGE + 1}–{current * PAGE + visible.length} de {rows.length}</span>
              <span className="flex items-center gap-2">
                <button disabled={current === 0} onClick={() => setPage(current - 1)} className={btnSecondary}>Anterior</button>
                <span>{current + 1} / {pages}</span>
                <button disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className={btnSecondary}>Siguiente</button>
              </span>
            </div>
          </>
        )}
      </div>

      {menu && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenu(null)} />
          <div role="menu" className="fixed z-40 w-52 rounded-2xl border border-gray-100 bg-white p-1.5 shadow-xl" style={{ left: menu.x, top: menu.y }}>
            {([
              ['Editar', () => edit(menu.product)],
              [menu.product.originalPrice ? 'Cambiar oferta' : 'Poner en oferta', () => setPromo({ product: menu.product })],
              ['Ver en la tienda', () => window.open(`/product/${menu.product.id}`, '_blank')],
            ] as [string, () => void][]).filter(([name]) => name !== 'Ver en la tienda' || active(menu.product)).map(([name, action]) => (
              <button key={name} role="menuitem" onClick={() => { setMenu(null); action(); }} className="block w-full rounded-xl px-3 py-2 text-left text-[13px] font-medium text-gray-700 hover:bg-gray-50">{name}</button>
            ))}
            <button role="menuitem" onClick={() => { const p = menu.product; setMenu(null); remove(p); }} className="block w-full rounded-xl px-3 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50">Eliminar</button>
          </div>
        </>
      )}

      {drawer && <ProductDrawer product={drawer.product} onClose={() => setDrawer(null)} onSaved={text => { setDrawer(null); setNotice(text); }} />}
      {promo && (
        <PromoModal product={promo.product} initialCategory={category === 'all' ? undefined : category} onClose={() => setPromo(null)}
          onDone={text => { setPromo(null); setNotice(text); }} />
      )}
      {managingCategories && <CategoryManager onClose={() => setManagingCategories(false)} />}
    </div>
  );
}
