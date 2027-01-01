import { useEffect, useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router';
import logo from '../../assets/logo.png';
import { useAdmin } from '../../context/AdminContext';
import AdminSearch from '../../components/AdminSearch';

const STORE_ROLES = ['ADMIN', 'VENDEDOR'];

const navItems = [
  {
    to: '/admin/portal', label: 'Mi portal', roles: ['EMPLEADO'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/></svg>,
  },
  {
    to: '/admin/dashboard', label: 'Resumen', roles: STORE_ROLES,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
  },
  {
    to: '/admin/products', label: 'Productos', roles: STORE_ROLES,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>,
  },
  {
    to: '/admin/orders', label: 'Pedidos', roles: [...STORE_ROLES, 'PEDIDOS'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>,
  },
  {
    to: '/admin/pagos', label: 'Pagos', roles: ['ADMIN', 'PEDIDOS'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>,
  },
  {
    to: '/admin/descuentos', label: 'Descuentos', roles: ['ADMIN'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>,
  },
  {
    to: '/admin/shipping', label: 'Envíos', roles: ['ADMIN', 'PEDIDOS'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 6h13v11H1z"/><path d="M14 9h4l4 4v4h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>,
  },
  {
    to: '/admin/customers', label: 'Clientes', roles: STORE_ROLES,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  },
  {
    to: '/admin/documents', label: 'Recibos y reportes', roles: STORE_ROLES,
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>,
  },
  {
    to: '/admin/cuentas-cobro', label: 'Cuentas de cobro', roles: ['ADMIN', 'CONTABILIDAD'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>,
  },
  {
    to: '/admin/usuarios', label: 'Usuarios y permisos', roles: ['ADMIN'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>,
  },
  {
    to: '/admin/emergencias', label: 'Contactos de emergencia', roles: ['ADMIN', 'RRHH', 'SEGURIDAD_SALUD'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>,
  },
  {
    to: '/admin/rrhh', label: 'Recursos Humanos', roles: ['ADMIN', 'RRHH'],
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>,
  },
];

const NAV_GROUPS = [
  { title: 'General', paths: ['/admin/dashboard', '/admin/portal'] },
  { title: 'Ventas', paths: ['/admin/orders', '/admin/pagos', '/admin/customers', '/admin/documents', '/admin/cuentas-cobro'] },
  { title: 'Gestión', paths: ['/admin/products', '/admin/descuentos', '/admin/shipping', '/admin/rrhh', '/admin/emergencias', '/admin/usuarios'] },
];

export default function AdminLayout() {
  const { isAuthenticated, authLoading, currentUser, homePath, logout, orders, products } = useAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [location.pathname]);

  const role = currentUser?.role ?? '';
  const visibleNav = navItems.filter(item => item.roles.includes(role));
  const canView = navItems.some(item => item.roles.includes(role) && location.pathname.startsWith(item.to));

  useEffect(() => {
    if (!authLoading && !isAuthenticated) navigate('/admin');
    else if (!authLoading && isAuthenticated && !canView) navigate(homePath, { replace: true });
  }, [authLoading, isAuthenticated, canView, homePath, navigate]);

  if (authLoading || !isAuthenticated || !canView) return null;

  const pendingOrders = orders.filter(o => o.status === 'PENDIENTE' || o.status === 'CONFIRMADO' || o.status === 'EMPACADO').length;
  const lowStock = products.filter(p => p.isActive !== false && p.stock > 0 && p.stock <= 5).length;
  const alerts = !STORE_ROLES.includes(role) ? 0 : pendingOrders + lowStock;
  const current = navItems.find(item => location.pathname.startsWith(item.to));
  const initials = (currentUser?.name || 'Admin').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const badges: Record<string, number> = { '/admin/orders': pendingOrders, '/admin/products': lowStock };

  return (
    <div className="admin flex h-screen overflow-hidden">
      {menuOpen && <div className="fixed inset-0 z-30 bg-gray-900/50 lg:hidden" onClick={() => setMenuOpen(false)} />}

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-shrink-0 flex-col bg-white shadow-[4px_0_24px_rgb(15_42_95/0.06)] transition-transform lg:static lg:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-20 items-center px-6">
          <img src={logo} alt="Surtitiendas Galván" className="h-12 w-auto" />
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-3">
          {NAV_GROUPS.map(group => {
            const items = group.paths.flatMap(path => visibleNav.filter(item => item.to === path));
            if (items.length === 0) return null;
            return (
              <div key={group.title} className="mb-5">
                <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">{group.title}</p>
                <div>
                  {items.map(item => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                          isActive
                            ? 'bg-navy font-semibold text-white shadow-md'
                            : 'text-ink hover:bg-cream hover:text-navy'
                        }`
                      }
                    >
                      {item.icon}
                      <span className="flex-1">{item.label}</span>
                      {(badges[item.to] ?? 0) > 0 && (
                        <span className="min-w-[20px] rounded-full bg-[#d20a17] px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white">
                          {badges[item.to]}
                        </span>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="m-3 rounded-2xl bg-cream p-2">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[#0F2A5F] text-xs font-bold text-white">{initials}</div>
            <button type="button" onClick={() => navigate('/profile')} title="Mi perfil y contraseña" className="min-w-0 flex-1 text-left">
              <p className="truncate text-[13px] font-bold text-gray-900">{currentUser?.name || 'Administrador'}</p>
              <p className="truncate text-[11px] text-navy underline">Mi perfil y contraseña</p>
            </button>
            <button
              onClick={logout}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="rounded-md p-2 text-gray-500 transition-colors hover:bg-white hover:text-gray-900"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 flex-shrink-0 items-center justify-between gap-3 px-4 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setMenuOpen(true)} aria-label="Abrir menú" className="text-xl leading-none text-gray-700 lg:hidden">☰</button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-gray-900">{current?.label}</p>
              <p className="hidden text-xs text-gray-500 sm:block first-letter:uppercase">
                {new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
          </div>

          <AdminSearch sections={visibleNav} />

          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/home')}
              className="whitespace-nowrap rounded-xl bg-white px-3 py-2.5 text-xs font-semibold text-ink shadow-sm hover:text-navy hover:shadow-md"
            >
              Ver tienda
            </button>
            {STORE_ROLES.includes(role) && (
              <button
                onClick={() => navigate('/admin/dashboard')}
                aria-label={`${alerts} alertas`}
                title={`${alerts} alerta${alerts !== 1 ? 's' : ''}`}
                className="relative rounded-xl bg-white p-2.5 text-ink shadow-sm hover:shadow-md"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                {alerts > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 min-w-[18px] rounded-full bg-[#d20a17] px-1 text-center text-[10px] font-bold leading-[18px] text-white">{alerts}</span>
                )}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
