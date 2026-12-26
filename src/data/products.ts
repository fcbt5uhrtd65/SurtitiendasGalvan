export interface ProductVariantOption {
  id: string;
  presentation: string;
  price: number;
  originalPrice?: number;
  stock: number;
}

export interface Product {
  id: string;
  variantId: string;
  name: string;
  brand: string;
  price: number;
  originalPrice?: number;
  discount?: number;
  image: string;
  images?: string[];
  category: string;
  categoryId: string;
  isNew?: boolean;
  isBestSeller?: boolean;
  isOnSale?: boolean;
  description: string;
  features: string[];
  stock: number;
  /** false = oculto en la tienda (solo lo ve el personal). */
  isActive?: boolean;
  sku?: string;
  /** Promedio de reseñas reales (1–5). El backend todavía no lo envía. */
  rating?: number;
  variants?: ProductVariantOption[];
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  color: string;
  subcategories: string[];
}

// Computed at runtime so it stays accurate as products change
export const getCategoryCount = (categoryId: string, list: Product[]) =>
  list.filter(p => p.categoryId === categoryId).length;



export const formatPrice = (price: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(price);
