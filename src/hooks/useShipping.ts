import { useEffect, useState } from 'react';
import { getQuote, getShippingInfo, type ShippingInfo, type ShippingQuote } from '../services/shipping.service';

const KEY = 'sg_destination';

export interface Destination { department: string; city: string }

/** Lugar de entrega elegido; se recuerda entre el carrito y la compra. */
export function useDestination() {
  const [destination, setDestination] = useState<Destination>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (typeof saved?.department === 'string' && typeof saved?.city === 'string') return saved;
    } catch { /* sin almacenamiento */ }
    return { department: '', city: '' };
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(destination)); } catch { /* sin almacenamiento */ }
  }, [destination]);
  return [destination, setDestination] as const;
}

export function useShippingInfo() {
  const [info, setInfo] = useState<ShippingInfo | null>(null);
  useEffect(() => { getShippingInfo().then(setInfo).catch(() => {}); }, []);
  return info;
}

/** Desde cuánto es gratis el envío con la tarifa general; null si no hay envío gratis o aún no se sabe. */
export function useFreeFrom() {
  return useShippingInfo()?.zones.find(z => !z.department && z.isActive)?.freeFrom ?? null;
}

/** Costo y tiempo del envío al lugar elegido. null mientras no haya departamento o se esté calculando. */
export function useQuote(destination: Destination, subtotal: number) {
  const [result, setResult] = useState<{ key: string; quote: ShippingQuote } | null>(null);
  const { department, city } = destination;
  const key = `${department}|${city.trim()}|${subtotal}`;

  useEffect(() => {
    if (!department) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      getQuote(department, city.trim(), subtotal)
        .then(quote => { if (!cancelled) setResult({ key, quote }); })
        .catch(() => {});
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [key]);

  return department && result?.key === key ? result.quote : null;
}
