import { apiFetch } from './http';

export interface ShippingZone {
  id: string;
  department: string;
  city: string;
  cost: number;
  freeFrom: number | null;
  minDays: number;
  maxDays: number;
  cashOnDelivery: boolean;
  requiresQuote: boolean; isActive: boolean;
}

export interface ShippingInfo {
  pickupEnabled: boolean;
  pickupNote: string;
  zones: ShippingZone[];
}

export type ShippingQuote =
  | { available: false }
  | { available: true; cost: number; freeFrom: number | null; estimate: string; cashOnDelivery: boolean; requiresQuote: boolean };

interface ZoneDTO {
  id: string; department: string; city: string; cost: string; free_from: string | null;
  min_days: number; max_days: number; cash_on_delivery: boolean; is_active: boolean; requires_quote: boolean;
}

const adaptZone = (z: ZoneDTO): ShippingZone => ({
  id: z.id, department: z.department, city: z.city, cost: Number(z.cost),
  freeFrom: z.free_from === null ? null : Number(z.free_from),
  minDays: z.min_days, maxDays: z.max_days, cashOnDelivery: z.cash_on_delivery, isActive: z.is_active, requiresQuote: z.requires_quote,
});

let cache: Promise<ShippingInfo> | null = null;

/** Tarifas vigentes (se comparten entre pantallas hasta que el panel las cambie). */
export function getShippingInfo(): Promise<ShippingInfo> {
  cache ??= apiFetch<{ pickup_enabled: boolean; pickup_note: string; zones: ZoneDTO[] }>('/shipping/')
    .then(d => ({ pickupEnabled: d.pickup_enabled, pickupNote: d.pickup_note, zones: d.zones.map(adaptZone) }))
    .catch(error => { cache = null; throw error; });
  return cache;
}

export async function getQuote(department: string, city: string, subtotal: number): Promise<ShippingQuote> {
  const query = new URLSearchParams({ department, city, subtotal: String(subtotal) });
  const d = await apiFetch<{ available: boolean; cost: number; free_from: number | null; estimate: string; cash_on_delivery: boolean; requires_quote: boolean }>(
    `/shipping/quote/?${query}`,
  );
  if (!d.available) return { available: false };
  return {
    available: true, cost: Number(d.cost), freeFrom: d.free_from === null ? null : Number(d.free_from),
    estimate: d.estimate, cashOnDelivery: d.cash_on_delivery, requiresQuote: d.requires_quote,
  };
}

export async function saveZone(zone: Omit<ShippingZone, 'id'> & { id?: string }): Promise<void> {
  await apiFetch(zone.id ? `/shipping/zones/${zone.id}/` : '/shipping/zones/', {
    method: zone.id ? 'PATCH' : 'POST',
    body: JSON.stringify({
      department: zone.department, city: zone.city.trim(), cost: zone.cost, free_from: zone.freeFrom,
      min_days: zone.minDays, max_days: zone.maxDays, cash_on_delivery: zone.cashOnDelivery, is_active: zone.isActive,
      requires_quote: zone.requiresQuote,
    }),
  });
  cache = null;
}

export async function deleteZone(id: string): Promise<void> {
  await apiFetch<void>(`/shipping/zones/${id}/`, { method: 'DELETE' });
  cache = null;
}

export async function saveShippingSettings(pickupEnabled: boolean, pickupNote: string): Promise<void> {
  await apiFetch('/shipping/', { method: 'PATCH', body: JSON.stringify({ pickup_enabled: pickupEnabled, pickup_note: pickupNote }) });
  cache = null;
}
