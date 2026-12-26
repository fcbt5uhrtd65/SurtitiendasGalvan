import type { Product } from '../data/products';

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Búsqueda por nombre, marca o categoría, sin distinguir tildes ni mayúsculas. */
export function searchProducts(products: Product[], query: string): Product[] {
  const term = normalize(query.trim());
  if (term.length < 2) return [];
  return products.filter(p => [p.name, p.brand, p.category].some(field => normalize(field).includes(term)));
}
