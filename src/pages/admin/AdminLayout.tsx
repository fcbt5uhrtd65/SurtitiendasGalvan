import { useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router';
import { useAdmin } from '../../context/AdminContext';

const STORE_ROLES = ['ADMIN', 'VENDEDOR'];

const navItems = [
  {
    to: '/admin/dashboard', label: 'Dashboard', roles: STORE_ROLES,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
  },
  {
    to: '/admin/products', label: 'Productos', roles: STORE_ROLES,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>,
  },
  {
    to: '/admin/orders', label: 'Pedidos', roles: STORE_ROLES,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>,
  },
  {
    to: '/admin/customers', label: 'Clientes', roles: STORE_ROLES,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  },
  {
    to: '/admin/cuentas-cobro', label: 'Cuentas de cobro', roles: ['ADMIN', 'CONTABILIDAD'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>,
  },
  {
    to: '/admin/employees', label: 'Empleados', roles: ['ADMIN'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>,
  },
];

const breadcrumbMap: Record<string, string> = {
  '/admin/dashboard': 'Dashboard',
  '/admin/products': 'Productos',
  '/admin/orders': 'Pedidos',
  '/admin/customers': 'Clientes',
  '/admin/cuentas-cobro': 'Cuentas de cobro',
  '/admin/employees': 'Empleados',
};

export default function AdminLayout() {
  const { isAuthenticated, authLoading, currentUser, homePath, logout, orders, products } = useAdmin();
  const navigate = useNavigate();
  const location = useLocation();

  const role = currentUser?.role ?? '';
  const visibleNav = navItems.filter(item => item.roles.includes(role));
  const canView = navItems.some(item => item.roles.includes(role) && location.pathname.startsWith(item.to));

  useEffect(() => {
    if (!authLoading && !isAuthenticated) navigate('/admin');
    else if (!authLoading && isAuthenticated && !canView) navigate(homePath, { replace: true });
  }, [authLoading, isAuthenticated, canView, homePath, navigate]);

  if (authLoading || !isAuthenticated || !canView) return null;

  const pendingOrders = orders.filter(o => o.status === 'PENDIENTE' || o.status === 'CONFIRMADO' || o.status === 'EMPACADO').length;
  const lowStock = products.filter(p => p.stock > 0 && p.stock <= 5).length;
  const alerts = role === 'CONTABILIDAD' ? 0 : pendingOrders + lowStock;
  const currentLabel = breadcrumbMap[location.pathname] ?? '';

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 bg-[#0B2D6B] flex flex-col flex-shrink-0">
        {/* Brand */}
        <div className="px-5 h-14 flex items-center border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#1976E8] flex items-center justify-center flex-shrink-0">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>
              </svg>
            </div>
            <div>
              <p className="text-white text-xs font-bold leading-none" style={{ fontFamily: 'Outfit, sans-serif' }}>Surtitiendas</p>
              <p className="text-white/50 text-[10px] leading-tight mt-0.5">Admin Panel</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest px-3 mb-2">Menú principal</p>
          {visibleNav.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#1976E8] text-white'
                    : 'text-white/60 hover:text-white hover:bg-white/10'
                }`
              }
            >
              <span className="flex items-center gap-3">
                {item.icon}
                {item.label}
              </span>
              {item.label === 'Pedidos' && pendingOrders > 0 && (
                <span className="bg-[#F4C20D] text-[#0B2D6B] text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none min-w-[18px] text-center">
                  {pendingOrders}
                </span>
              )}
              {item.label === 'Productos' && lowStock > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none min-w-[18px] text-center">
                  {lowStock}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="border-t border-white/10 p-3 flex-shrink-0">
          <div className="flex items-center gap-2.5 px-3 py-2 mb-1">
            <div className="w-7 h-7 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0">
              {(currentUser?.name ?? 'Admin').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white leading-none truncate">{currentUser?.name || 'Administrador'}</p>
              <p className="text-[10px] text-white/40 mt-0.5 truncate">{currentUser?.email}</p>
            </div>
          </div>
          <button
            onClick={() => navigate('/home')}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-white/50 hover:text-white hover:bg-white/10 transition-colors w-full"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            Ver tienda
          </button>
          <button
            onClick={() => { logout(); navigate('/admin'); }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-white/50 hover:text-red-300 hover:bg-white/10 transition-colors w-full"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 flex-shrink-0">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span className="text-gray-400">Panel</span>
            {currentLabel && (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
                <span className="font-semibold text-[#0B2D6B]">{currentLabel}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            {alerts > 0 && (
              <div className="flex items-center gap-1.5 text-xs bg-amber-50 border border-amber-200 text-amber-700 rounded-full px-3 py-1.5 font-medium">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
                {alerts} alerta{alerts !== 1 ? 's' : ''}
              </div>
            )}
            <div className="text-xs text-gray-400">{new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          </div>
        </div>

        {/* Content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
