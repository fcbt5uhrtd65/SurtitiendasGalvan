import { apiBlob, apiFetch } from './http';

export interface EmergencyContact {
  id: string; name: string; status: string; phone: string; position: string; area: string; sede: string; eps: string; arl: string;
  contact_name: string; contact_relationship: string; contact_phone: string; contact_phone_alt: string; contact_address: string;
  missing: boolean;
}
export interface EmergencyList { rows: EmergencyContact[]; total: number; missing: number; sedes: string[]; areas: string[] }
export interface EmergencyFilters { q: string; sede: string; area: string; missing: boolean }

const query = (f: EmergencyFilters) =>
  new URLSearchParams({ q: f.q, sede: f.sede, area: f.area, missing: f.missing ? '1' : '' }).toString();

export const listContacts = (filters: EmergencyFilters) => apiFetch<EmergencyList>(`/hr/emergency-contacts/?${query(filters)}`);
export const contactsExcel = (filters: EmergencyFilters) => apiBlob(`/hr/emergency-contacts/?${query(filters)}&export=xlsx`);
