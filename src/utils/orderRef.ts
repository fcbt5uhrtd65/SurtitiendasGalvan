/** Número del pedido para mostrar: PED-000123 (o los primeros 8 caracteres del identificador si no lo tiene). */
export const orderRef = (order: { id: string; number?: string }) =>
  order.number || (order.id.length > 14 ? order.id.slice(0, 8).toUpperCase() : order.id);
