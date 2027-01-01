import type { Employee, FieldSetting, RequestType } from '../../../services/hr.service';

export const DOCUMENTS: [string, string, boolean][] = [
  ['cedula', 'Cédula de ciudadanía', true], ['hoja_vida', 'Hoja de vida con soportes', true],
  ['contrato', 'Contrato firmado', true], ['cert_bancario', 'Certificado bancario', true],
  ['eps', 'Certificado EPS', true], ['pension', 'Certificado de pensión', true],
  ['cesantias', 'Certificado de cesantías', true], ['arl', 'Certificado ARL', true],
  ['caja', 'Certificado Caja de Compensación', true], ['laborales', 'Certificados laborales', false],
  ['otros', 'Otros documentos', false],
];

export const STATUS_LABELS: Record<Employee['status'], string> = {
  ACTIVO: 'Activo', VACACIONES: 'En vacaciones', INCAPACIDAD: 'Incapacitado', LICENCIA: 'En licencia',
  SUSPENDIDO: 'Suspendido', INACTIVO: 'Inactivo', RETIRADO: 'Retirado',
};
export const CONTRACTS = ['Término indefinido', 'Término fijo', 'Obra o labor', 'Aprendizaje', 'Prestación de servicios'];
export const LINKAGES = ['Empleado', 'Contratista', 'Aprendiz', 'Practicante', 'Temporal'];

export const REQUEST_TYPES: Record<RequestType, string> = {
  PERMISO: 'Permiso', VACACIONES: 'Vacaciones', HORAS_EXTRAS: 'Horas extras', INCAPACIDAD: 'Incapacidad',
  LICENCIA: 'Licencia', PRESTAMO: 'Préstamo', CAMBIO_HORARIO: 'Cambio de horario', CERTIFICADO: 'Certificado laboral', OTRO: 'Otro',
};

export interface Field {
  key: string;
  label: string;
  type?: 'date' | 'number' | 'email' | 'select';
  options?: string[] | [string, string][];
  /** true cuando vive en `data`; false cuando es columna del empleado. */
  extra?: boolean;
  required?: boolean;
  help?: string;
}

const data = (key: string, label: string, more: Partial<Field> = {}): Field => ({ key, label, extra: true, ...more });
const select = (options: string[]): Partial<Field> => ({ type: 'select', options });

export interface Lists { areas: string[]; positions: string[]; schedules: string[]; sedes: [string, string][]; settings?: FieldSetting[] }

/** Sin estos datos no existe un expediente: no se pueden ocultar. */
export const CORE_FIELDS = ['first_name', 'last_name', 'doc_number'];

/** Aplica lo configurado en «Campos»: nombre, ayuda, obligatorio u oculto. */
export const tabsFor = (lists: Lists): { id: string; label: string; fields: Field[] }[] => baseTabs(lists).map(tab => ({
  ...tab,
  fields: tab.fields.flatMap(field => {
    const own = lists.settings?.find(s => s.field_name === field.key);
    if (!own) return [field];
    if (!own.is_active && !CORE_FIELDS.includes(field.key)) return [];
    return [{ ...field, label: own.label || field.label, help: own.help_text, required: field.required || own.is_required }];
  }),
}));

const baseTabs = (lists: Lists): { id: string; label: string; fields: Field[] }[] => [
  { id: 'personal', label: 'Información personal', fields: [
    { key: 'first_name', label: 'Nombres', required: true },
    { key: 'last_name', label: 'Apellidos', required: true },
    data('document_type', 'Tipo de documento', select(['CC', 'CE', 'TI', 'PPT', 'Pasaporte'])),
    { key: 'doc_number', label: 'Número de documento', required: true },
    data('expedition_date', 'Fecha de expedición', { type: 'date' }),
    data('expedition_place', 'Lugar de expedición'),
    { key: 'birth_date', label: 'Fecha de nacimiento', type: 'date' },
    data('phone', 'Celular'),
    { key: 'email', label: 'Correo', type: 'email' },
    data('address', 'Dirección'),
    data('city', 'Ciudad / municipio'),
    data('department', 'Departamento'),
    data('nationality', 'Nacionalidad'),
    data('gender', 'Género', select(['Femenino', 'Masculino', 'No binario', 'Prefiere no decirlo'])),
    data('marital_status', 'Estado civil', select(['Soltero(a)', 'Casado(a)', 'Unión libre', 'Separado(a)', 'Viudo(a)'])),
  ] },
  { id: 'laboral', label: 'Laboral', fields: [
    { key: 'code', label: 'Código interno (automático si se deja vacío)' },
    { key: 'position', label: 'Cargo', ...select(lists.positions) },
    { key: 'area', label: 'Área', ...select(lists.areas) },
    { key: 'sede', label: 'Sede', type: 'select', options: lists.sedes },
    { key: 'linkage', label: 'Tipo de vinculación', ...select(LINKAGES) },
    { key: 'contract_type', label: 'Tipo de contrato', ...select(CONTRACTS) },
    { key: 'hire_date', label: 'Fecha de ingreso', type: 'date' },
    { key: 'end_date', label: 'Fecha de terminación', type: 'date' },
    { key: 'salary', label: 'Salario básico', type: 'number' },
    { key: 'status', label: 'Estado', type: 'select', options: Object.entries(STATUS_LABELS) },
    data('schedule', 'Horario', select(lists.schedules)),
    data('work_mode', 'Modalidad', select(['Presencial', 'Híbrido', 'Remoto'])),
    data('cost_center', 'Centro de costos'),
    data('salary_type', 'Tipo de salario', select(['Fijo', 'Variable', 'Integral'])),
    data('transport_allowance', 'Auxilio de transporte', select(['Sí', 'No'])),
    data('weekly_hours', 'Horas por semana', { type: 'number' }),
    data('biometric_code', 'Código del huellero'),
    data('is_salesperson', 'Es vendedor', select(['Sí', 'No'])),
    data('termination_reason', 'Motivo de retiro'),
    data('work_observations', 'Observaciones laborales'),
  ] },
  { id: 'social', label: 'Seguridad social', fields: [
    data('eps', 'EPS'), data('pension_fund', 'Fondo de pensiones'), data('severance_fund', 'Fondo de cesantías'),
    data('arl', 'ARL'), data('arl_risk', 'Nivel de riesgo ARL', select(['I', 'II', 'III', 'IV', 'V'])),
    data('compensation_fund', 'Caja de compensación'),
  ] },
  { id: 'banco', label: 'Datos bancarios', fields: [
    data('bank', 'Banco'), data('account_type', 'Tipo de cuenta', select(['Ahorros', 'Corriente', 'Depósito electrónico'])),
    data('account_number', 'Número de cuenta'), data('account_holder', 'Titular'),
    data('account_holder_document', 'Documento del titular'),
  ] },
  { id: 'emergencia', label: 'Emergencia', fields: [
    data('emergency_name', 'Nombre completo'), data('emergency_relationship', 'Parentesco'),
    data('emergency_phone', 'Celular'), data('emergency_phone_alt', 'Teléfono alternativo'),
    data('emergency_address', 'Dirección'),
  ] },
  { id: 'dotacion', label: 'Dotación', fields: [
    data('shirt_size', 'Talla de suéter', select(['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'])),
    data('pants_size', 'Talla de pantalón'), data('shoe_size', 'Talla de zapato'), data('uniform_other', 'Otro'),
  ] },
];
