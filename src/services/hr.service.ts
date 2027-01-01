import { apiBlob, apiFetch, apiFetchAll } from './http';

export type EmployeeStatus = 'ACTIVO' | 'VACACIONES' | 'INCAPACIDAD' | 'LICENCIA' | 'SUSPENDIDO' | 'INACTIVO' | 'RETIRADO';
export interface EmployeeDocument { id: string; kind: string; name: string; expires_at: string | null; created_at: string }
export interface Employee {
  id: string; code: string; first_name: string; last_name: string; doc_number: string; email: string;
  status: EmployeeStatus; area: string; position: string; sede: string | null; bosses: string[];
  linkage: string; contract_type: string; hire_date: string | null; end_date: string | null; birth_date: string | null;
  salary: string | null; data: Record<string, string>;
  sede_name: string; boss_names: string[]; has_account: boolean; documents: EmployeeDocument[];
  pending_documents: number; expired_documents: number; completion: number; has_photo: boolean; has_signature: boolean;
}
export interface Sede {
  id: string; name: string; address: string; city: string; phone: string; code: string; legal_name: string; nit: string;
  department: string; country: string; latitude: string; longitude: string; email: string; responsible: string | null; is_active: boolean;
}
export interface Option { id: string; kind: 'AREA' | 'CARGO' | 'HORARIO'; name: string; detail: string; parent: string; is_active: boolean }
export type RequestType = 'PERMISO' | 'VACACIONES' | 'HORAS_EXTRAS' | 'INCAPACIDAD' | 'LICENCIA' | 'PRESTAMO' | 'CAMBIO_HORARIO' | 'CERTIFICADO' | 'OTRO';
export interface Shift { date: string; from: string; to: string }
export interface HrRequest {
  id: string; employee: string; employee_name: string; employee_code: string; type: RequestType;
  status: 'PENDIENTE' | 'EN_REVISION' | 'APROBADA' | 'RECHAZADA' | 'CANCELADA'; date_from: string | null; date_to: string | null; reason: string;
  details: { subtype?: string; coverage?: string; time_from?: string; time_to?: string; shifts?: Shift[];
    amount?: number; installments?: number; payment?: string; first_cut?: string; signature?: string; approved_amount?: number; remunerated?: boolean };
  number: string; attachments: { id: string; name: string }[];
  events: { action: string; status: string; comment: string; by: string; date: string }[];
  review_note: string; reviewed_by: string; reviewed_at: string | null; created_at: string; has_attachment: boolean;
}
export type PolicyCategory = 'REGLAMENTO' | 'POLITICA' | 'CIRCULAR' | 'FORMATO' | 'MISION';
export interface Policy {
  id: string; category: PolicyCategory; title: string; description: string; sedes: string[];
  versions: { id: string; number: number; name: string; created_at: string; visible_from: string | null; visible_until: string | null }[];
}
export interface Payslip {
  id: string; employee: string; employee_name: string; employee_code: string; title: string; period_from: string;
  period_to: string; paid_on: string | null; status: 'PUBLICADO' | 'BORRADOR'; notes: string; uploaded_by: string; seen_at: string | null;
}
export interface HistoryItem { action: string; by: string; date: string; field: string; old: string; new: string }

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
export const reviewRequest = (id: string, status: 'APROBADA' | 'RECHAZADA' | 'EN_REVISION', note: string,
  extra: { approved_amount?: number; remunerated?: boolean } = {}) => post(`requests/${id}/review/`, { status, note, ...extra });
export const cancelRequest = (id: string) => post(`requests/${id}/cancel/`);
export const attachToRequest = (id: string, file: File) => post(`requests/${id}/attach/`, form({ file }));
export const deleteRequest = (id: string) => remove(`requests/${id}/`);

export const listPolicies = () => apiFetchAll<Policy>('/hr/policies/');
export function createPolicy(values: { category: PolicyCategory; title: string; description: string; sedes: string[];
  visible_from: string; visible_until: string; file: File }) {
  const { sedes, ...rest } = values;
  const data = form(rest);
  sedes.forEach(id => data.append('sedes', id));
  return post('policies/', data);
}
export const addPolicyVersion = (id: string, file: File) => post(`policies/${id}/versions/`, form({ file }));
export const deletePolicy = (id: string) => remove(`policies/${id}/`);

export const listPayslips = (mine = false) => apiFetchAll<Payslip>(`/hr/payslips/${mine ? '?mine=1' : ''}`);
export const createPayslip = (values: Record<string, unknown>) => post('payslips/', form(values));
export const setPayslipStatus = (id: string, status: Payslip['status']) => patch(`payslips/${id}/`, { status });
export const deletePayslip = (id: string) => remove(`payslips/${id}/`);

/** Abre un archivo privado en una pestaña nueva. */
export async function openFile(kind: 'document' | 'request' | 'payslip' | 'policy' | 'attachment' | 'contract', id: string) {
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

// ----- Nómina, horarios, asistencia y trayectoria -----
export interface LegalParameter {
  id: string; year: number; minimum_wage: string; transport_allowance: string; transport_cap_factor: string; health_pct: string;
  pension_pct: string; monthly_hours: number; night_pct: string; day_extra_pct: string; night_extra_pct: string; sunday_pct: string;
}
export type PeriodStatus = 'ABIERTO' | 'CALCULADO' | 'APROBADO' | 'PAGADO' | 'CERRADO';
export interface Period {
  id: string; label: string; period_from: string; period_to: string; status: PeriodStatus; approved_by: string;
  paid_on: string | null; employees: number; gross: number; deductions: number; net: number; skipped?: string[];
}
export interface PayrollItem { type: 'DEVENGO' | 'DEDUCCION'; code: string; concept: string; amount: number; source: string }
export interface Payroll {
  id: string; period: string; employee: string; employee_name: string; employee_code: string; number: string; base_salary: string;
  worked_days: number; overtime_hours: string; items: PayrollItem[]; gross: string; deductions: string; net: string;
  period_label: string; period_from: string; period_to: string; status: PeriodStatus; paid_on: string | null;
  doc_number: string; position: string; bank: string;
}
export interface ScheduleDay { weekday: number; start: string; end: string; break_minutes: number }
export interface Schedule { id: string; name: string; description: string; days: ScheduleDay[]; is_active: boolean }
export interface Assignment {
  id: string; employee: string; employee_name: string; schedule: string; schedule_name: string; days: ScheduleDay[];
  start_date: string; end_date: string | null;
}
export interface Attendance {
  id: string; employee: string; employee_name: string; employee_code: string; date: string; check_in: string | null;
  break_start: string | null; break_end: string | null; check_out: string | null; notes: string;
  source: 'MANUAL' | 'BIOMETRICO' | 'CORRECCION'; corrected_by: string; correction_reason: string;
}
export interface ImportResult { total: number; matched: number; unmatched: number; duplicated: number; ignored: number; days: number; unknown_codes: string[] }
export interface Contract {
  id: string; employee: string; contract_type: string; start_date: string; end_date: string | null; base_salary: string;
  is_active: boolean; has_file: boolean;
}
export interface Review { id: string; employee: string; reviewer: string; review_date: string; score: number; comments: string }
export interface Trajectory {
  salaries: { previous: string | null; new: string; date: string; reason: string; by: string }[];
  positions: { previous: string; new: string; date: string; reason: string; by: string }[];
}
export interface FieldSetting { id: string; field_name: string; label: string; help_text: string; is_required: boolean; is_active: boolean }

const query = (values: Record<string, string | undefined>) => {
  const text = new URLSearchParams(Object.entries(values).filter(([, v]) => v) as [string, string][]).toString();
  return text ? `?${text}` : '';
};
const save = <T>(path: string, id: string | null, body: unknown) => (id ? patch<T>(`${path}/${id}/`, body) : post<T>(`${path}/`, body));

export const listLegal = () => apiFetchAll<LegalParameter>('/hr/legal/');
export const saveLegal = (id: string | null, body: Record<string, unknown>) => save('legal', id, body);
export const listPeriods = () => apiFetchAll<Period>('/hr/periods/');
export const createPeriod = (body: Record<string, unknown>) => post<Period>('periods/', body);
export const deletePeriod = (id: string) => remove(`periods/${id}/`);
export const calculatePeriod = (id: string) => post<Period>(`periods/${id}/calculate/`);
export const advancePeriod = (id: string, back = false) => post<Period>(`periods/${id}/advance/`, { back });
export const listPayrolls = (period?: string, mine = false) => apiFetchAll<Payroll>(`/hr/payrolls/${query({ period, mine: mine ? '1' : '' })}`);
export const addPayrollItem = (id: string, body: Record<string, unknown>) => post<Payroll>(`payrolls/${id}/items/`, body);

export const listSchedules = () => apiFetchAll<Schedule>('/hr/schedules/');
export const saveSchedule = (id: string | null, body: Record<string, unknown>) => save('schedules', id, body);
export const deleteSchedule = (id: string) => remove(`schedules/${id}/`);
export const listAssignments = (mine = false) => apiFetchAll<Assignment>(`/hr/employee-schedules/${query({ mine: mine ? '1' : '' })}`);
export const createAssignment = (body: Record<string, unknown>) => post('employee-schedules/', body);
export const deleteAssignment = (id: string) => remove(`employee-schedules/${id}/`);
export const listAttendance = (from: string, to: string, mine = false) =>
  apiFetchAll<Attendance>(`/hr/attendance/${query({ from, to, mine: mine ? '1' : '' })}`);
export const saveAttendance = (id: string | null, body: Record<string, unknown>) => save('attendance', id, body);
export const deleteAttendance = (id: string) => remove(`attendance/${id}/`);
export const importAttendance = (file: File, device: string) => post<ImportResult>('attendance/import/', form({ file, device }));
export const listHolidays = (year: number) => apiFetch<{ date: string; name: string }[]>(`/hr/holidays/?year=${year}`);

export const listContracts = (employee: string) => apiFetchAll<Contract>(`/hr/contracts/?employee=${employee}`);
export const createContract = (values: Record<string, unknown>) => post('contracts/', form(values));
export const deleteContract = (id: string) => remove(`contracts/${id}/`);
export const listReviews = (employee: string) => apiFetchAll<Review>(`/hr/reviews/?employee=${employee}`);
export const createReview = (body: Record<string, unknown>) => post('reviews/', body);
export const deleteReview = (id: string) => remove(`reviews/${id}/`);
export const trajectory = (employee: string) => apiFetch<Trajectory>(`/hr/employees/${employee}/trajectory/`);
export const uploadImage = (employee: string, kind: 'photo' | 'signature', file: File) =>
  post(`employees/${employee}/image/${kind}/`, form({ file }));
export const imageBlob = (employee: string, kind: 'photo' | 'signature') => apiBlob(`/hr/employees/${employee}/image/${kind}/`);
export const listFieldSettings = () => apiFetchAll<FieldSetting>('/hr/field-settings/');
export const saveFieldSetting = (body: Omit<FieldSetting, 'id'>) => post('field-settings/', body);
