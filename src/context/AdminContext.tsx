import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { Category, Product } from '../data/products';
import * as authService from '../services/auth.service';
import * as catalogService from '../services/catalog.service';
import * as customersService from '../services/customers.service';
import * as ordersService from '../services/orders.service';
import { getTokens } from '../services/http';

export type { Order, OrderStatus } from '../services/orders.service';
export type { Customer } from '../services/customers.service';

/** Roles que tienen panel. Cualquier otro es cliente de la tienda. */
export const STAFF_ROLES = new Set(['ADMIN', 'VENDEDOR', 'CONTABILIDAD', 'EMPLEADO', 'PEDIDOS', 'SEGURIDAD_SALUD', 'RRHH']);

/** Ruta de inicio del panel según el rol. */
const HOME: Record<string, string> = {
  CONTABILIDAD: '/admin/cuentas-cobro', EMPLEADO: '/admin/portal',
  PEDIDOS: '/admin/shipping', SEGURIDAD_SALUD: '/admin/emergencias', RRHH: '/admin/rrhh',
};
export const homePathForRole = (role?: string) => HOME[role ?? ''] ?? '/admin/dashboard';

/** Roles que no consultan la tienda (el backend les respondería 403). */
const NO_STORE = ['CONTABILIDAD', 'EMPLEADO', 'SEGURIDAD_SALUD', 'RRHH'];

interface AdminState {
  isAuthenticated: boolean;
  authLoading: boolean;
  productsLoading: boolean;
  currentUser: authService.User | null;
  homePath: string;
  logout: () => void;

  products: Product[];
  categories: Category[];
  addProduct: (p: Omit<Product, 'id' | 'variantId'>) => Promise<void>;
  updateProduct: (id: string, p: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  setProductsActive: (ids: string[], active: boolean) => Promise<void>;
  runPromotion: (request: catalogService.PromotionRequest) => Promise<{ updated: number; skipped: number }>;

  orders: ordersService.Order[];
  updateCustomer: (id: string, changes: Parameters<typeof customersService.updateCustomer>[1]) => Promise<void>;
  saveCategory: (id: string | null, name: string) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  updateOrderStatus: (id: string, status: ordersService.OrderStatus) => Promise<void>;
  reloadOrders: () => Promise<void>;

  customers: customersService.Customer[];
}

const AdminContext = createContext<AdminState | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<authService.User | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [orders, setOrders] = useState<ordersService.Order[]>([]);
  const [customers, setCustomers] = useState<customersService.Customer[]>([]);

  useEffect(() => {
    const { access } = getTokens();
    if (!access) { setAuthLoading(false); return; }
    authService.getCurrentUser()
      .then(user => {
        const isAdmin = !!user && STAFF_ROLES.has(user.role);
        setIsAuthenticated(isAdmin);
        setCurrentUser(isAdmin ? user : null);
      })
      .catch(() => setIsAuthenticated(false))
      .finally(() => setAuthLoading(false));
  }, []);

  const refreshProducts = () => catalogService.listProducts(true).then(setProducts).catch(() => setProducts([])).finally(() => setProductsLoading(false));
  const refreshOrders = () => ordersService.listOrders().then(setOrders).catch(() => setOrders([]));
  const refreshCustomers = () => customersService.listCustomers().then(setCustomers).catch(() => setCustomers([]));

  useEffect(() => {
    if (!isAuthenticated || NO_STORE.includes(currentUser?.role ?? '')) return;
    catalogService.listCategories().then(setCategories).catch(() => setCategories([]));
    refreshProducts();
    refreshOrders();
    if (currentUser?.role !== 'PEDIDOS') refreshCustomers();
  }, [isAuthenticated, currentUser?.role]);

  // Con recarga, para que la tienda tampoco conserve la sesión en memoria.
  const refreshCategories = () => catalogService.listCategories().then(setCategories);
  const saveCategory = async (id: string | null, name: string) => {
    await catalogService.saveCategory(id, name);
    await Promise.all([refreshCategories(), refreshProducts()]);
  };
  const deleteCategory = async (id: string) => {
    await catalogService.deleteCategory(id);
    await refreshCategories();
  };
  const updateCustomer = async (id: string, changes: Parameters<typeof customersService.updateCustomer>[1]) => {
    await customersService.updateCustomer(id, changes);
    await refreshCustomers();
  };

  const logout = () => { authService.logout(); window.location.assign('/login'); };

  const addProduct = async (p: Omit<Product, 'id' | 'variantId'>) => {
    await catalogService.createProduct(p);
    await refreshProducts();
  };

  const updateProduct = async (id: string, p: Partial<Product>) => {
    await catalogService.updateProduct(id, p);
    await refreshProducts();
  };

  const deleteProduct = async (id: string) => {
    await catalogService.deleteProduct(id);
    await refreshProducts();
  };

  const setProductsActive = async (ids: string[], active: boolean) => {
    try {
      for (const id of ids) await catalogService.updateProduct(id, { isActive: active });
    } finally {
      await refreshProducts();
    }
  };

  const runPromotion = async (request: catalogService.PromotionRequest) => {
    const result = await catalogService.savePromotion(request);
    await refreshProducts();
    return result;
  };

  /** Vuelve a pedir los pedidos tras registrar un pago, una guía o un vendedor. */
  const reloadOrders = async () => setOrders(await ordersService.listOrders());

  const updateOrderStatus = async (id: string, status: ordersService.OrderStatus) => {
    await ordersService.changeOrderStatus(id, status);
    await Promise.all([refreshOrders(), currentUser?.role === 'PEDIDOS' ? null : refreshCustomers()]);
  };

  return (
    <AdminContext.Provider value={{
      isAuthenticated, authLoading, productsLoading, currentUser, homePath: homePathForRole(currentUser?.role), logout,
      products, categories, addProduct, updateProduct, deleteProduct, setProductsActive, runPromotion,
      orders, updateOrderStatus, reloadOrders, customers, updateCustomer, saveCategory, deleteCategory,
    }}>
      {children}
    </AdminContext.Provider>
  );
}

export const useAdmin = () => {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
};
