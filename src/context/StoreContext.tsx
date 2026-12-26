import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { Category, Product } from '../data/products';
import * as authService from '../services/auth.service';
import * as catalogService from '../services/catalog.service';
import * as ordersService from '../services/orders.service';
import { getTokens } from '../services/http';

export type { Order as CustomerOrder } from '../services/orders.service';
export type { User } from '../services/auth.service';

interface CartItem {
  product: Product;
  quantity: number;
}

interface StoreState {
  cart: CartItem[];
  favorites: string[];
  addToCart: (product: Product, qty?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  cartCount: number;
  cartTotal: number;
  toggleFavorite: (productId: string) => void;
  isFavorite: (productId: string) => boolean;
  searchHistory: string[];
  addSearch: (term: string) => void;
  // Catálogo
  products: Product[];
  categories: Category[];
  catalogLoading: boolean;
  // Pedidos
  orders: ordersService.Order[];
  cancelOrder: (id: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  placeOrder: (details: ordersService.CheckoutDetails) => Promise<ordersService.Order>;
  // Auth
  currentUser: authService.User | null;
  authLoading: boolean;
  authError: authService.AuthError | null;
  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string, phone: string, city: string) => Promise<boolean>;
  logout: () => void;
  clearAuthError: () => void;
}

const StoreContext = createContext<StoreState | null>(null);

/** Estado que sobrevive a recargar la página. */
function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento */ }
  }, [key, value]);
  return [value, setValue] as const;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useStored<CartItem[]>('sg_cart', []);
  const [favorites, setFavorites] = useStored<string[]>('sg_favorites', []);
  const [searchHistory, setSearchHistory] = useStored<string[]>('sg_searches', []);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [orders, setOrders] = useState<ordersService.Order[]>([]);
  const [currentUser, setCurrentUser] = useState<authService.User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<authService.AuthError | null>(null);

  useEffect(() => {
    Promise.all([catalogService.listCategories(), catalogService.listProducts()])
      .then(([cats, prods]) => { setCategories(cats); setProducts([...prods].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0))); })
      .catch(() => { setCategories([]); setProducts([]); })
      .finally(() => setCatalogLoading(false));
  }, []);

  // El carrito guardado toma el precio y el stock vigentes del catálogo.
  useEffect(() => {
    if (!products.length) return;
    setCart(prev => prev.flatMap(item => {
      const live = products.find(p => p.variantId === item.product.variantId);
      if (!live) return [];
      const quantity = Math.min(item.quantity, live.stock);
      return quantity > 0 ? [{ product: live, quantity }] : [];
    }));
  }, [products]);

  useEffect(() => {
    const { access } = getTokens();
    if (!access) { setAuthLoading(false); return; }
    authService.getCurrentUser()
      .then(setCurrentUser)
      .catch(() => setCurrentUser(null))
      .finally(() => setAuthLoading(false));
  }, []);

  useEffect(() => {
    if (!currentUser) { setOrders([]); return; }
    // Un admin o vendedor recibe todos los pedidos; en la tienda solo se muestran los propios.
    ordersService.listOrders()
      .then(all => setOrders(all.filter(o => o.customerEmail.toLowerCase() === currentUser.email.toLowerCase()))).catch(() => setOrders([]));
  }, [currentUser]);

  // Cada presentación (variante) es una línea distinta y nunca supera el stock.
  const addToCart = (product: Product, qty = 1) =>
    setCart(prev => {
      const current = prev.find(i => i.product.variantId === product.variantId);
      const quantity = Math.min((current?.quantity ?? 0) + qty, product.stock);
      if (quantity <= 0) return prev;
      if (current) return prev.map(i => i === current ? { product, quantity } : i);
      return [...prev, { product, quantity }];
    });

  const removeFromCart = (variantId: string) => setCart(prev => prev.filter(i => i.product.variantId !== variantId));
  const updateQty = (variantId: string, qty: number) => {
    if (qty <= 0) { removeFromCart(variantId); return; }
    setCart(prev => prev.map(i => i.product.variantId === variantId ? { ...i, quantity: Math.min(qty, i.product.stock) } : i));
  };
  const clearCart = () => setCart([]);
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);

  const toggleFavorite = (productId: string) =>
    setFavorites(prev => prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId]);
  const isFavorite = (productId: string) => favorites.includes(productId);

  const addSearch = (term: string) => {
    if (!term.trim()) return;
    setSearchHistory(prev => [term, ...prev.filter(s => s !== term)].slice(0, 8));
  };

  const placeOrder = async (details: ordersService.CheckoutDetails) => {
    const items = cart.map(({ product, quantity }) => ({ variantId: product.variantId, quantity }));
    const order = await ordersService.checkout(items, details);
    clearCart();
    setOrders(prev => [order, ...prev]);
    return order;
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    const result = await authService.login(email, password);
    if (result.error) { setAuthError(result.error); return false; }
    setCurrentUser(result.user);
    setAuthError(null);
    return true;
  };

  const register = async (name: string, email: string, password: string, phone: string, city: string): Promise<boolean> => {
    const result = await authService.register(name, email, password, phone, city);
    if (result.error) { setAuthError(result.error); return false; }
    setCurrentUser(result.user);
    setAuthError(null);
    return true;
  };

  const logout = () => { authService.logout(); window.location.assign('/home'); };
  const refreshUser = () => authService.getCurrentUser().then(setCurrentUser);
  const cancelOrder = async (id: string) => {
    const updated = await ordersService.cancelOrder(id);
    setOrders(prev => prev.map(o => (o.id === id ? updated : o)));
  };
  const clearAuthError = () => setAuthError(null);

  return (
    <StoreContext.Provider value={{
      cart, favorites, addToCart, removeFromCart, updateQty, clearCart,
      cartCount, cartTotal, toggleFavorite, isFavorite,
      searchHistory, addSearch,
      products, categories, catalogLoading,
      orders, placeOrder, cancelOrder, refreshUser,
      currentUser, authLoading, authError, login, register, logout, clearAuthError,
    }}>
      {children}
    </StoreContext.Provider>
  );
}

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
};
