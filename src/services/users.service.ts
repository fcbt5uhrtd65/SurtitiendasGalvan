import { apiFetch, apiFetchAll } from './http';

export type StaffRole = 'ADMIN' | 'VENDEDOR' | 'CONTABILIDAD' | 'EMPLEADO' | 'PEDIDOS' | 'SEGURIDAD_SALUD' | 'RRHH';

export interface StaffUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  role: StaffRole;
  is_active: boolean;
  last_login: string | null;
}

export type StaffUserInput = Partial<Pick<StaffUser, 'email' | 'first_name' | 'last_name' | 'phone' | 'role' | 'is_active'>> & { password?: string };

const BASE = '/auth/users/';

export const listUsers = () => apiFetchAll<StaffUser>(BASE);
export const createUser = (data: StaffUserInput) => apiFetch<StaffUser>(BASE, { method: 'POST', body: JSON.stringify(data) });
export const updateUser = (id: string, data: StaffUserInput) => apiFetch<StaffUser>(`${BASE}${id}/`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteUser = (id: string) => apiFetch<void>(`${BASE}${id}/`, { method: 'DELETE' });
