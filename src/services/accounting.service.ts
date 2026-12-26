import { localDate } from '../utils/date';
import { apiFetch } from './http';

interface Paginated<T> {
  results: T[];
}

export interface Employee {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: string;
  password: string;
  createdAt: string;
}

interface EmployeeDTO {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  role: string;
  current_password: string;
  created_at: string;
}

export interface NewEmployee {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  password: string;
}

function adaptEmployee(dto: EmployeeDTO): Employee {
  return {
    id: dto.id,
    email: dto.email,
    firstName: dto.first_name,
    lastName: dto.last_name,
    phone: dto.phone,
    role: dto.role,
    password: dto.current_password,
    createdAt: localDate(new Date(dto.created_at)),
  };
}

export async function listEmployees(): Promise<Employee[]> {
  const data = await apiFetch<Paginated<EmployeeDTO>>('/accounting/employees/?page_size=100');
  return data.results.map(adaptEmployee);
}

export async function createEmployee(input: NewEmployee): Promise<Employee> {
  const dto = await apiFetch<EmployeeDTO>('/accounting/employees/', {
    method: 'POST',
    body: JSON.stringify({
      email: input.email,
      first_name: input.firstName,
      last_name: input.lastName,
      phone: input.phone,
      password: input.password,
    }),
  });
  return adaptEmployee(dto);
}

/** Con `password` vacío el servidor genera una clave nueva. */
export async function setEmployeePassword(id: string, password: string): Promise<Employee> {
  const dto = await apiFetch<EmployeeDTO>(`/accounting/employees/${id}/set-password/`, {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
  return adaptEmployee(dto);
}

export async function deleteEmployee(id: string): Promise<void> {
  await apiFetch<void>(`/accounting/employees/${id}/`, { method: 'DELETE' });
}

export interface PaymentAccount {
  id: string;
  consecutive: number;
  issueDate: string;
  serviceTitle: string;

  contractorName: string;
  contractorDocument: string;
  contractorDocumentCity: string;
  contractorAddress: string;
  contractorCity: string;
  contractorEmail: string;
  contractorPhone: string;

  clientName: string;
  clientBranch: string;
  clientDocument: string;
  clientAddress: string;
  clientCity: string;
  clientLegalRep: string;
  clientLegalRepDocument: string;

  description: string;
  contractReference: string;
  periodStart: string;
  periodEnd: string;
  supervisor: string;
  requisitionNumber: string;
  requisitionDate: string;

  amount: number;
  vatNote: string;
  noWithholdingLetter: boolean;
  contractObject: string;
  monthlyValue: number | null;

  bankName: string;
  accountType: string;
  accountNumber: string;
  accountHolder: string;
  accountHolderDocument: string;

  signature: string;
}

export type NewPaymentAccount = Omit<PaymentAccount, 'id' | 'consecutive'>;

const DATE_KEYS = new Set(['periodStart', 'periodEnd', 'requisitionDate']);
const toSnake = (key: string) => key.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`);
const toCamel = (key: string) => key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

function adaptPaymentAccount(dto: Record<string, unknown>): PaymentAccount {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(dto)) {
    const camel = toCamel(key);
    result[camel] = camel === 'amount' ? Number(value) : camel === 'monthlyValue' ? (value == null ? null : Number(value)) : value ?? (DATE_KEYS.has(camel) ? '' : value);
  }
  return result as unknown as PaymentAccount;
}

function serializePaymentAccount(input: NewPaymentAccount): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    payload[toSnake(key)] = (DATE_KEYS.has(key) && value === '') || (key === 'monthlyValue' && !value) ? null : value;
  }
  return payload;
}

export interface PaymentAccountFilters {
  page?: number;
  pageSize?: number;
  name?: string;
  idNumber?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface PaymentAccountPage {
  results: PaymentAccount[];
  count: number;
  totalPages: number;
}

export async function listPaymentAccounts(filters: PaymentAccountFilters = {}): Promise<PaymentAccountPage> {
  const query = new URLSearchParams({ page: String(filters.page ?? 1), page_size: String(filters.pageSize ?? 10) });
  if (filters.name) query.set('name', filters.name);
  if (filters.idNumber && /^\d+$/.test(filters.idNumber)) query.set('id_number', filters.idNumber);
  if (filters.dateFrom) query.set('date_from', filters.dateFrom);
  if (filters.dateTo) query.set('date_to', filters.dateTo);
  const data = await apiFetch<{ results: Record<string, unknown>[]; count: number; total_pages: number }>(`/accounting/payment-accounts/?${query}`);
  return { results: data.results.map(adaptPaymentAccount), count: data.count, totalPages: Math.max(1, data.total_pages) };
}

export async function createPaymentAccount(input: NewPaymentAccount): Promise<PaymentAccount> {
  const dto = await apiFetch<Record<string, unknown>>('/accounting/payment-accounts/', {
    method: 'POST',
    body: JSON.stringify(serializePaymentAccount(input)),
  });
  return adaptPaymentAccount(dto);
}

export async function deletePaymentAccount(id: string): Promise<void> {
  await apiFetch<void>(`/accounting/payment-accounts/${id}/`, { method: 'DELETE' });
}

export async function updateEmployee(id: string, input: { firstName: string; lastName: string; email: string; phone: string }): Promise<void> {
  await apiFetch(`/accounting/employees/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify({ first_name: input.firstName, last_name: input.lastName, email: input.email, phone: input.phone }),
  });
}

export async function updatePaymentAccount(id: string, input: NewPaymentAccount): Promise<PaymentAccount> {
  const dto = await apiFetch<Record<string, unknown>>(`/accounting/payment-accounts/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(serializePaymentAccount(input)),
  });
  return adaptPaymentAccount(dto);
}
