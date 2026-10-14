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
    createdAt: dto.created_at.slice(0, 10),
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
  contractorName: string;
  contractorDocument: string;
  contractorPhone: string;
  issueDate: string;
  description: string;
  amount: number;
  noWithholdingLetter: boolean;
  paymentInfo: string;
}

export type NewPaymentAccount = Omit<PaymentAccount, 'id' | 'consecutive'>;

interface PaymentAccountDTO {
  id: string;
  consecutive: number;
  contractor_name: string;
  contractor_document: string;
  contractor_phone: string;
  issue_date: string;
  description: string;
  amount: string;
  no_withholding_letter: boolean;
  payment_info: string;
}

function adaptPaymentAccount(dto: PaymentAccountDTO): PaymentAccount {
  return {
    id: dto.id,
    consecutive: dto.consecutive,
    contractorName: dto.contractor_name,
    contractorDocument: dto.contractor_document,
    contractorPhone: dto.contractor_phone,
    issueDate: dto.issue_date,
    description: dto.description,
    amount: Number(dto.amount),
    noWithholdingLetter: dto.no_withholding_letter,
    paymentInfo: dto.payment_info,
  };
}

export async function listPaymentAccounts(): Promise<PaymentAccount[]> {
  const data = await apiFetch<Paginated<PaymentAccountDTO>>('/accounting/payment-accounts/?page_size=100');
  return data.results.map(adaptPaymentAccount);
}

export async function createPaymentAccount(input: NewPaymentAccount): Promise<PaymentAccount> {
  const dto = await apiFetch<PaymentAccountDTO>('/accounting/payment-accounts/', {
    method: 'POST',
    body: JSON.stringify({
      contractor_name: input.contractorName,
      contractor_document: input.contractorDocument,
      contractor_phone: input.contractorPhone,
      issue_date: input.issueDate,
      description: input.description,
      amount: input.amount,
      no_withholding_letter: input.noWithholdingLetter,
      payment_info: input.paymentInfo,
    }),
  });
  return adaptPaymentAccount(dto);
}

export async function deletePaymentAccount(id: string): Promise<void> {
  await apiFetch<void>(`/accounting/payment-accounts/${id}/`, { method: 'DELETE' });
}
