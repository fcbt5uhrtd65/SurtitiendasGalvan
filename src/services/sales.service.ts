import { apiBlob, apiFetch, apiFetchAll } from './http';

export interface DiscountCode {
  id: string; code: string; name: string; seller: string | null; seller_name: string; discount_type: 'percent' | 'amount';
  discount_value: string; min_order_amount: string; starts_at: string | null; ends_at: string | null; max_uses: number | null;
  uses_count: number; is_active: boolean; sales_count: number; sales_total: number;
}
export interface Promotion {
  id: string; name: string; description: string; discount_type: 'percent' | 'amount'; discount_value: string;
  scope: 'product' | 'category'; target: string; starts_at: string; ends_at: string; is_active: boolean; priority: number; applied: boolean;
}
export interface Wholesale { minimum_purchase: string; discount_percentage: string; is_active: boolean }
export interface Carrier { id: string; code: string; name: string; website: string; tracking_url_template: string; is_active: boolean }
export interface Segment { id: string; name: string; description: string }
export interface Contact { id: string; customer: string; name: string; relationship: string; email: string; phone: string; is_primary: boolean }
export interface ReferralRow { id: string; status: string; notes: string; created_at: string; referrer_name: string; referred_name: string }
export interface MyReferral { code: string; invited: number; redeemed: boolean; can_redeem: boolean }
export interface CustomerProfile {
  id: string; email: string; first_name: string; last_name: string; phone: string; document_type: string; document_number: string;
  purchase_mode: 'DETAL' | 'MAYORISTA'; wholesale_code: string; company_name: string; company_id_type: string; company_id_number: string;
  company_phone: string; business_type: string; is_international_distributor: boolean; notes?: string; segments?: string[];
}

const send = <T>(path: string, method: string, body?: unknown) =>
  apiFetch<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
const save = (base: string, id: string | null, body: unknown) => send(id ? `${base}${id}/` : base, id ? 'PATCH' : 'POST', body);

export const listCodes = () => apiFetch<DiscountCode[]>('/discounts/codes/');
export const saveCode = (id: string | null, body: unknown) => save('/discounts/codes/', id, body);
export const deleteCode = (id: string) => send(`/discounts/codes/${id}/`, 'DELETE');
export const checkCode = (code: string, subtotal: number) =>
  apiFetch<{ code: string; amount: number }>(`/discounts/check/?code=${encodeURIComponent(code)}&subtotal=${subtotal}`);
export const listPromotions = () => apiFetch<Promotion[]>('/discounts/promotions/');
export const savePromotion = (id: string | null, body: unknown) => save('/discounts/promotions/', id, body);
export const deletePromotion = (id: string) => send(`/discounts/promotions/${id}/`, 'DELETE');
export const getWholesale = () => apiFetch<Wholesale>('/discounts/wholesale/');
export const saveWholesale = (body: Wholesale) => send('/discounts/wholesale/', 'PATCH', body);
export const listCarriers = () => apiFetch<Carrier[]>('/carriers/');
export const saveCarrier = (id: string | null, body: unknown) => save('/carriers/', id, body);
export const deleteCarrier = (id: string) => send(`/carriers/${id}/`, 'DELETE');

export const registerPayment = (order: string, body: Record<string, unknown> = {}) => send(`/orders/${order}/payment/`, 'POST', body);
export const saveShipment = (order: string, body: Record<string, unknown>) => send(`/orders/${order}/shipment/`, 'POST', body);
export const assignSeller = (order: string, seller: string, channel: string) => send(`/orders/${order}/seller/`, 'POST', { seller, channel });

export const listSegments = () => apiFetch<Segment[]>('/customers/segments/');
export const saveSegment = (id: string | null, body: unknown) => save('/customers/segments/', id, body);
export const deleteSegment = (id: string) => send(`/customers/segments/${id}/`, 'DELETE');
export const listContacts = (customer: string) => apiFetch<Contact[]>(`/customers/contacts/?customer=${customer}`);
export const createContact = (body: unknown) => send('/customers/contacts/', 'POST', body);
export const deleteContact = (id: string) => send(`/customers/contacts/${id}/`, 'DELETE');
export const listReferrals = () => apiFetch<ReferralRow[]>('/customers/referrals/');
export const setReferralStatus = (id: string, status: string) => send(`/customers/referrals/${id}/`, 'PATCH', { status });
export const myReferral = () => apiFetch<MyReferral>('/customers/my-referral/');
export const redeemReferral = (code: string) => send<MyReferral>('/customers/my-referral/', 'POST', { code });
export const getProfile = (id: string) => apiFetch<CustomerProfile>(`/customers/${id}/`);
export const saveProfile = (id: string, body: unknown) => send<CustomerProfile>(`/customers/${id}/`, 'PATCH', body);
export const listSellers = () => apiFetchAll<{ id: string; first_name: string; last_name: string; status: string }>('/hr/employees/');

export interface PaymentRow {
  id: string; order: string; order_number: string; customer: string; provider: string; amount: number; status: string;
  status_label: string; reference: string; method: string; transaction_id: string; registered_by: string; date: string;
}
export interface PaymentPage {
  rows: PaymentRow[]; count: number; page: number; pages: number;
  totals: { approved: number; pending: number; rejected: number; amount: number };
}
export type PaymentFilters = { q: string; status: string; from: string; to: string };
const paymentQuery = (filters: PaymentFilters, extra: Record<string, string>) => new URLSearchParams({ ...filters, ...extra }).toString();
export const listPayments = (f: PaymentFilters, page: number) => apiFetch<PaymentPage>(`/payments/?${paymentQuery(f, { page: String(page) })}`);
export const allPayments = (f: PaymentFilters) => apiFetch<{ rows: PaymentRow[] }>(`/payments/?${paymentQuery(f, { all: '1' })}`).then(r => r.rows);
export const paymentsExcel = (f: PaymentFilters) => apiBlob(`/payments/?${paymentQuery(f, { export: 'xlsx' })}`);
