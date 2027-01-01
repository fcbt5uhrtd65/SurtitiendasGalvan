import { useSearchParams } from 'react-router';
import CustomerCrm from './CustomerCrm';
import { orderRef } from '../../utils/orderRef';
import { useEffect, useState } from 'react';
import { btnPrimary, btnSecondary } from '../../components/admin';
import { ApiError } from '../../services/http';
import { useAdmin } from '../../context/AdminContext';
import { formatPrice } from '../../data/products';
import { ORDER_STATUS_LABELS } from '../../services/orders.service';

type SortKey = 'name' | 'spent-desc' | 'orders-desc' | 'date-desc' | 'date-asc';

export default function Customers() {
  const { customers, orders, updateCustomer, currentUser } = useAdmin();
  const [editing, setEditing] = useState<{ id: string; firstName: string; lastName: string; phone: string } | null>(null);
  const [error, setError] = useState('');
  const canEdit = currentUser?.role === 'ADMIN';

  const change = async (id: string, changes: Parameters<typeof updateCustomer>[1]) => {
    setError('');
    try {
      await updateCustomer(id, changes);
      setEditing(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar el cliente.');
    }
  };
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  useEffect(() => { const q = params.get('q'); if (q !== null) setSearch(q); }, [params]);
  const [sort, setSort] = useState<SortKey>('spent-desc');
  const [selected, setSelected] = useState<string | null>(null);

  const filtered = customers
    .filter(c =>
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      c.city.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'spent-desc') return b.totalSpent - a.totalSpent;
      if (sort === 'orders-desc') return b.totalOrders - a.totalOrders;
      if (sort === 'date-desc') return b.registeredAt.localeCompare(a.registeredAt);
      return a.registeredAt.localeCompare(b.registeredAt);
    });

  const selectedCustomer = customers.find(c => c.id === selected);
  const customerOrders = selectedCustomer
    ? orders.filter(o => o.customerName === selectedCustomer.name || o.customerEmail === selectedCustomer.email)
    : [];

  // Stats
  const totalRevenue = customers.reduce((s, c) => s + c.totalSpent, 0);
  const activeCustomers = customers.filter(c => c.totalOrders > 0).length;
  const avgSpend = activeCustomers > 0 ? totalRevenue / activeCustomers : 0;
  const cityBreakdown = customers.reduce<Record<string, number>>((acc, c) => {
    acc[c.city] = (acc[c.city] || 0) + 1;
    return acc;
  }, {});
  const topCity = Object.entries(cityBreakdown).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-[#0F2A5F]">Clientes</h1>
          <p className="text-sm text-gray-500 mt-0.5">{customers.length} registrados · {activeCustomers} con compras</p>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
        {[
          { label: 'Clientes totales', value: customers.length, sub: 'registrados' },
          { label: 'Con compras', value: activeCustomers, sub: `${customers.length - activeCustomers} sin compras` },
          { label: 'Gasto promedio', value: formatPrice(avgSpend), sub: 'por cliente activo' },
          { label: 'Ciudad top', value: topCity?.[0] ?? '—', sub: `${topCity?.[1] ?? 0} clientes` },
        ].map(s => (
          <div key={s.label} className="admin-card p-4">
            <p className="text-lg font-bold text-[#0F2A5F]">{s.value}</p>
            <p className="text-xs font-semibold text-gray-600 mt-0.5">{s.label}</p>
            <p className="text-[11px] text-gray-400">{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* Table */}
        <div className="min-w-0 flex-1">
          {/* Toolbar */}
          <div className="admin-card p-4 flex gap-3 items-center mb-3">
            <div className="relative flex-1">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar cliente…"
                className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#0F2A5F]" />
            </div>
            <select value={sort} onChange={e => setSort(e.target.value as SortKey)}
              className="border border-gray-200 rounded-lg text-sm px-3 py-2 outline-none focus:border-[#0F2A5F] bg-white">
              <option value="spent-desc">Mayor gasto</option>
              <option value="orders-desc">Más pedidos</option>
              <option value="name">Nombre A-Z</option>
              <option value="date-desc">Más recientes</option>
              <option value="date-asc">Más antiguos</option>
            </select>
          </div>

          <div className="admin-card overflow-hidden">
            <div className="overflow-x-auto">
            <table className="w-full min-w-[680px]">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  {['Cliente', 'Ciudad', 'Teléfono', 'Registro', 'Pedidos', 'Total gastado'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[11px] font-bold text-gray-400 uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(c => (
                  <tr
                    key={c.id}
                    onClick={() => setSelected(selected === c.id ? null : c.id)}
                    className={`cursor-pointer transition-colors ${selected === c.id ? 'bg-[#EEF1F8] border-l-2 border-l-[#0F2A5F]' : 'hover:bg-gray-50'}`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#0F2A5F] flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                          {c.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{c.name}</p>
                          <p className="text-xs text-gray-400">{c.email}{!c.isActive && <span className="ml-2 font-semibold text-red-600">Desactivado</span>}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{c.city}</td>
                    <td className="px-4 py-3 text-sm text-gray-500 font-mono">{c.phone}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{c.registeredAt}</td>
                    <td className="px-4 py-3">
                      <span className={`text-sm font-bold ${c.totalOrders > 0 ? 'text-gray-900' : 'text-gray-300'}`}>
                        {c.totalOrders}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-sm font-bold ${c.totalSpent > 0 ? 'text-emerald-700' : 'text-gray-300'}`}>
                        {c.totalSpent > 0 ? formatPrice(c.totalSpent) : '—'}
                      </span>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-sm text-gray-400">No se encontraron clientes</td>
                  </tr>
                )}
              </tbody>
            </table>
</div>
            <div className="px-4 py-2.5 border-t border-gray-100 text-xs text-gray-400">
              {filtered.length} de {customers.length} clientes
            </div>
          </div>
        </div>

        {/* Detail panel */}
        {selectedCustomer && (
          <div className="w-full flex-shrink-0 lg:w-72">
            <div className="admin-card sticky top-6 overflow-hidden">
              {/* Profile */}
              <div className="p-5 border-b border-gray-100 bg-gradient-to-br from-[#0F2A5F] to-[#0F2A5F]">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white font-bold text-base">
                    {selectedCustomer.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
                  </div>
                  <button onClick={() => setSelected(null)} className="text-white/60 hover:text-white">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                </div>
                <p className="font-bold text-white">{selectedCustomer.name}</p>
                <p className="text-xs text-white/70 mt-0.5">{selectedCustomer.email}</p>
                <p className="text-xs text-white/70">{selectedCustomer.phone}</p>
                {selectedCustomer.totalOrders >= 3 && (
                  <span className="mt-2 inline-block text-[10px] bg-white text-[#0F2A5F] rounded-full px-2.5 py-0.5 font-bold uppercase">
                    Cliente frecuente
                  </span>
                )}
              </div>

              {canEdit && (
                <div className="border-b border-gray-100 p-4">
                  {error && <p role="alert" className="mb-2 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
                  {editing?.id === selectedCustomer.id ? (
                    <form className="space-y-2" onSubmit={e => { e.preventDefault(); change(editing.id, editing); }}>
                      {([['firstName', 'Nombre'], ['lastName', 'Apellido'], ['phone', 'Teléfono']] as const).map(([key, name]) => (
                        <label key={key} className="block text-[10px] uppercase tracking-wide text-gray-500">{name}
                          <input required={key === 'firstName'} value={editing[key]} onChange={e => setEditing({ ...editing, [key]: e.target.value })} className="mt-1 w-full border border-gray-200 px-2.5 py-1.5 text-sm normal-case" />
                        </label>
                      ))}
                      <div className="flex gap-2 pt-1">
                        <button className={btnPrimary}>Guardar</button>
                        <button type="button" onClick={() => setEditing(null)} className={btnSecondary}>Cancelar</button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setEditing({ id: selectedCustomer.id, firstName: selectedCustomer.firstName, lastName: selectedCustomer.lastName, phone: selectedCustomer.phone })} className={btnSecondary}>Editar datos</button>
                      <button type="button"
                        onClick={() => (!selectedCustomer.isActive || window.confirm(`¿Desactivar a ${selectedCustomer.name}? No podrá iniciar sesión.`)) && change(selectedCustomer.id, { isActive: !selectedCustomer.isActive })}
                        className={`${btnSecondary} ${selectedCustomer.isActive ? '!text-red-600' : '!text-emerald-700'}`}>
                        {selectedCustomer.isActive ? 'Desactivar' : 'Activar'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {canEdit && <CustomerCrm key={selectedCustomer.id} id={selectedCustomer.id} />}

              {/* Stats */}
              <div className="grid grid-cols-2 divide-x divide-y divide-gray-100 border-b border-gray-100">
                {[
                  ['Pedidos', selectedCustomer.totalOrders],
                  ['Ciudad', selectedCustomer.city],
                  ['Total gastado', selectedCustomer.totalSpent > 0 ? formatPrice(selectedCustomer.totalSpent) : '—'],
                  ['Desde', selectedCustomer.registeredAt],
                ].map(([k, v]) => (
                  <div key={String(k)} className="p-3">
                    <p className="text-[10px] text-gray-400 uppercase tracking-wide">{k}</p>
                    <p className="text-sm font-bold text-gray-800 mt-0.5 truncate">{v}</p>
                  </div>
                ))}
              </div>

              {/* Orders */}
              <div className="p-4">
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-3">Historial de pedidos</p>
                {customerOrders.length > 0 ? (
                  <div className="space-y-2">
                    {customerOrders.map(o => (
                      <div key={o.id} className="border border-gray-100 rounded-md p-2.5 text-xs">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-mono font-bold text-gray-600">#{orderRef(o)}</span>
                          <span className="font-bold text-gray-900">{formatPrice(o.total)}</span>
                        </div>
                        <div className="flex justify-between text-gray-400">
                          <span>{o.date}</span>
                          <span className={`font-semibold ${
                            o.status === 'ENTREGADO' ? 'text-green-600' :
                            o.status === 'CANCELADO' ? 'text-red-500' : 'text-amber-600'
                          }`}>
                            {ORDER_STATUS_LABELS[o.status]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 text-center py-4">Sin pedidos registrados</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
