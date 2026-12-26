import { apiBlob, apiFetch, apiFetchAll } from './http';

export type EmployeeStatus = 'ACTIVO' | 'VACACIONES' | 'INCAPACIDAD' | 'RETIRADO';
export interface EmployeeDocument { id: string; kind: string; name: string; expires_at: string | null; created_at: string }
export interface Employee {
  id: string; code: string; first_name: string; last_name: string; doc_number: string; email: string;
  status: EmployeeStatus; area: string; position: string; sede: string | null; bosses: string[];
  linkage: string; contract_type: string; hire_date: string | null; end_date: string | null; birth_date: string | null;
  salary: string | null; data: Record<string, string>;
  sede_name: string; boss_names: string[]; has_account: boolean; documents: EmployeeDocument[];
  pending_documents: number; expired_documents: number; completion: number;
}
export interface Sede { id: string; name: string; address: string; city: string; phone: string }
export interface Option { id: string; kind: 'AREA' | 'CARGO' | 'HORARIO'; name: string; detail: string }
export type RequestType = 'PERMISO' | 'VACACIONES' | 'HORAS_EXTRAS' | 'INCAPACIDAD' | 'LICENCIA' | 'PRESTAMO' | 'CAMBIO_HORARIO' | 'CERTIFICADO' | 'OTRO';
export interface Shift { date: string; from: string; to: string }
export interface HrRequest {
  id: string; employee: string; employee_name: string; employee_code: string; type: RequestType;
  status: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA'; date_from: string | null; date_to: string | null; reason: string;
  details: { subtype?: string; coverage?: string; time_from?: string; time_to?: string; shifts?: Shift[];
    amount?: number; installments?: number; payment?: string; first_cut?: string; signature?: string };
  review_note: string; reviewed_by: string; reviewed_at: string | null; created_at: string; has_attachment: boolean;
}
export type PolicyCategory = 'REGLAMENTO' | 'POLITICA' | 'CIRCULAR' | 'FORMATO' | 'MISION';
export interface Policy { id: string; category: PolicyCategory; title: string; versions: { id: string; number: number; name: string; created_at: string }[] }
export interface Payslip {
  id: string; employee: string; employee_name: string; employee_code: string; title: string; period_from: string;
  period_to: string; paid_on: string | null; status: 'PUBLICADO' | 'BORRADOR'; notes: string; uploaded_by: string; seen_at: string | null;
}
export interface HistoryItem { action: string; by: string; date: string }

const post = <T>(path: string, body?: unknown) =>
  apiFetch<T>(`/hr/${path}`, { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body ?? {}) });
const patch = <T>(path: string, body: unknown) => apiFetch<T>(`/hr/${path}`, { method: 'PATCH', body: JSON.stringify(body) });
const remove = (path: string) => apiFetch<void>(`/hr/${path}`, { method: 'DELETE' });

function form(values: Record<string, unknown>): FormData {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    data.append(key, value instanceof Blob ? value : String(value));
  });
  return data;
}

export const listEmployees = () => apiFetchAll<Employee>('/hr/employees/');
export const saveEmployee = (id: string | null, body: Record<string, unknown>) =>
  id ? patch<Employee>(`employees/${id}/`, body) : post<Employee>('employees/', body);
export const deleteEmployee = (id: string) => remove(`employees/${id}/`);
export const createCredentials = (id: string) => post<{ email: string; password: string }>(`employees/${id}/credentials/`);
export const employeeHistory = (id: string) => apiFetch<HistoryItem[]>(`/hr/employees/${id}/history/`);
export const uploadDocument = (id: string, kind: string, file: File, expires_at = '') =>
  post(`employees/${id}/documents/`, form({ kind, file, expires_at }));
export const deleteDocument = (id: string) => remove(`documents/${id}/`);
export const myEmployee = () => apiFetch<Employee | null>('/hr/me/');

export const listSedes = () => apiFetchAll<Sede>('/hr/sedes/');
export const saveSede = (id: string | null, body: Omit<Sede, 'id'>) => (id ? patch(`sedes/${id}/`, body) : post('sedes/', body));
export const deleteSede = (id: string) => remove(`sedes/${id}/`);
export const listOptions = () => apiFetchAll<Option>('/hr/options/');
export const saveOption = (id: string | null, body: Omit<Option, 'id'>) => (id ? patch(`options/${id}/`, body) : post('options/', body));
export const deleteOption = (id: string) => remove(`options/${id}/`);

export const listRequests = (mine = false) => apiFetchAll<HrRequest>(`/hr/requests/${mine ? '?mine=1' : ''}`);
export const createRequest = (values: Record<string, unknown>) => post<HrRequest>('requests/', form(values));
export const reviewRequest = (id: string, status: 'APROBADA' | 'RECHAZADA', note: string) => post(`requests/${id}/review/`, { status, note });
export const deleteRequest = (id: string) => remove(`requests/${id}/`);

export const listPolicies = () => apiFetchAll<Policy>('/hr/policies/');
export const createPolicy = (category: PolicyCategory, title: string, file: File) => post('policies/', form({ category, title, file }));
export const addPolicyVersion = (id: string, file: File) => post(`policies/${id}/versions/`, form({ file }));
export const deletePolicy = (id: string) => remove(`policies/${id}/`);

export const listPayslips = (mine = false) => apiFetchAll<Payslip>(`/hr/payslips/${mine ? '?mine=1' : ''}`);
export const createPayslip = (values: Record<string, unknown>) => post('payslips/', form(values));
export const setPayslipStatus = (id: string, status: Payslip['status']) => patch(`payslips/${id}/`, { status });
export const deletePayslip = (id: string) => remove(`payslips/${id}/`);

/** Abre un archivo privado en una pestaña nueva. */
export async function openFile(kind: 'document' | 'request' | 'payslip' | 'policy', id: string) {
  const tab = window.open('', '_blank');
  try {
    const url = URL.createObjectURL(await apiBlob(`/hr/files/${kind}/${id}/`));
    if (tab) tab.location.href = url;
    else window.location.assign(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab?.close();
    throw error;
  }
}
