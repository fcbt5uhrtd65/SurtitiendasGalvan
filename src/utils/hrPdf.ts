import { jsPDF } from 'jspdf';
import { BUSINESS } from '../data/company';
import { formatPrice } from '../data/products';
import type { Employee, HrRequest, Payroll } from '../services/hr.service';
import { REQUEST_TYPES, STATUS_LABELS, tabsFor } from '../pages/admin/hr/fields';
import { footer, header, loadLogo, text, type PdfDocument } from './salesPdf';

const M = 16;
const NOTE = 'Documento interno y confidencial.';
const day = (value: string | null | undefined) =>
  value ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Sin registrar';
const today = () => new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
const fileSafe = (value: string) => value.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

function paragraph(doc: jsPDF, value: string, y: number, size = 11): number {
  const lines = doc.splitTextToSize(value, doc.internal.pageSize.getWidth() - M * 2) as string[];
  if (y + lines.length * size * 0.48 > doc.internal.pageSize.getHeight() - 22) { doc.addPage(); y = 20; }
  text(doc, lines, M, y, size);
  return y + lines.length * size * 0.48 + 5;
}

/** Filas "etiqueta: valor" en dos columnas, con salto de página. */
function pairs(doc: jsPDF, rows: [string, string][], y: number): number {
  const half = (doc.internal.pageSize.getWidth() - M * 2) / 2;
  for (let i = 0; i < rows.length; i += 2) {
    if (y > doc.internal.pageSize.getHeight() - 30) { doc.addPage(); y = 20; }
    let height = 0;
    rows.slice(i, i + 2).forEach(([name, value], column) => {
      const lines = doc.splitTextToSize(value || 'Sin registrar', half - 6) as string[];
      text(doc, name, M + column * half, y, 8, [95, 102, 120]);
      text(doc, lines, M + column * half, y + 4.5, 10);
      height = Math.max(height, 4.5 + lines.length * 4.6);
    });
    y += height + 3;
  }
  return y;
}

function signatureLine(doc: jsPDF, name: string, role: string, y: number, x = M, image?: string) {
  if (image) doc.addImage(image, 'PNG', x, y - 22, 60, 20);
  doc.setDrawColor(22, 32, 58);
  doc.line(x, y, x + 70, y);
  text(doc, name, x, y + 5, 10, undefined, true);
  text(doc, role, x, y + 10, 9);
}

export async function buildProfile(employee: Employee): Promise<PdfDocument> {
  const doc = new jsPDF();
  let y = header(doc, await loadLogo(), 'Perfil del empleado', [employee.code, today()]);
  const name = `${employee.first_name} ${employee.last_name}`;
  text(doc, name, M, y, 15, undefined, true);
  text(doc, `${employee.position || 'Sin cargo'} · ${STATUS_LABELS[employee.status]}`, M, y + 6, 10);
  y += 15;
  const lists = { areas: [], positions: [], schedules: [], sedes: [] };
  for (const tab of tabsFor(lists)) {
    if (y > 250) { doc.addPage(); y = 20; }
    text(doc, tab.label.toUpperCase(), M, y, 10, [210, 10, 23], true);
    y = pairs(doc, tab.fields.map(f => {
      let value = f.extra ? employee.data[f.key] : String((employee as unknown as Record<string, unknown>)[f.key] ?? '');
      if (f.key === 'sede') value = employee.sede_name;
      if (f.key === 'status') value = STATUS_LABELS[employee.status];
      if (f.key === 'salary' && value) value = formatPrice(Number(value));
      if (f.type === 'date' && value) value = day(value);
      return [f.label.replace(/ \(.*\)/, ''), value];
    }), y + 7) + 4;
  }
  footer(doc, NOTE);
  return { doc, filename: `perfil-${fileSafe(name)}.pdf` };
}

export async function buildCertificate(employee: Employee, includeSalary: boolean): Promise<PdfDocument> {
  const doc = new jsPDF();
  const name = `${employee.first_name} ${employee.last_name}`;
  let y = header(doc, await loadLogo(), 'Certificado laboral', [today()]);
  text(doc, 'A QUIEN PUEDA INTERESAR', 105, y + 12, 13, undefined, true, 'center');
  const retired = employee.status === 'RETIRADO';
  const company = `${BUSINESS.name}${BUSINESS.nit ? `, identificada con NIT ${BUSINESS.nit},` : ''}`;
  y = paragraph(doc, `${company} certifica que ${name}, con ${employee.data.document_type || 'documento'} número ${employee.doc_number}, ` +
    `${retired ? 'laboró' : 'labora'} en la empresa desde el ${day(employee.hire_date)}` +
    `${retired && employee.end_date ? ` hasta el ${day(employee.end_date)}` : ''}, ` +
    `desempeñando el cargo de ${employee.position || 'sin cargo registrado'}, con contrato a ${employee.contract_type.toLowerCase()}` +
    `${includeSalary && employee.salary ? ` y un salario básico mensual de ${formatPrice(Number(employee.salary))}` : ''}.`, y + 28);
  paragraph(doc, `Se expide a solicitud de la persona interesada el ${today()}.`, y + 4);
  signatureLine(doc, 'Talento Humano', BUSINESS.name, y + 55);
  footer(doc, BUSINESS.name);
  return { doc, filename: `certificado-laboral-${fileSafe(name)}.pdf` };
}

export async function buildCredentials(name: string, email: string, password: string): Promise<PdfDocument> {
  const doc = new jsPDF();
  let y = header(doc, await loadLogo(), 'Acceso al portal', [today()]);
  y = pairs(doc, [['Empleado', name], ['Dirección del portal', `${window.location.origin}/admin`], ['Usuario', email], ['Contraseña temporal', password]], y + 4);
  paragraph(doc, 'Esta clave es personal: no la compartas. Entrégala en mano y destruye el papel después de ingresar. ' +
    'Si se pierde, Talento Humano genera una nueva y esta deja de servir.', y + 8, 10);
  footer(doc, NOTE);
  return { doc, filename: `acceso-${fileSafe(name)}.pdf` };
}

/** Fechas de descuento quincenales a partir del primer corte. */
export function loanSchedule(amount: number, installments: number, firstCut: string): [string, number][] {
  const base = Math.floor(amount / installments);
  const date = new Date(`${firstCut}T00:00:00`);
  return Array.from({ length: installments }, (_, i) => {
    const cut = new Date(date);
    cut.setDate(cut.getDate() + i * 15);
    return [cut.toLocaleDateString('es-CO'), i === installments - 1 ? amount - base * (installments - 1) : base];
  });
}

/** Desprendible de una nómina calculada. */
export async function buildPayroll(row: Payroll): Promise<PdfDocument> {
  const doc = new jsPDF();
  let y = header(doc, await loadLogo(), 'Comprobante de nómina', [row.number, row.period_label]);
  y = pairs(doc, [
    ['Empleado', row.employee_name], ['Documento', row.doc_number], ['Cargo', row.position],
    ['Periodo', `${day(row.period_from)} al ${day(row.period_to)}`], ['Días trabajados', String(row.worked_days)],
    ['Salario básico', formatPrice(Number(row.base_salary))],
  ], y + 2);
  for (const [type, title, total] of [['DEVENGO', 'Devengos', row.gross], ['DEDUCCION', 'Deducciones', row.deductions]] as const) {
    y = paragraph(doc, title.toUpperCase(), y + 5, 10);
    y = pairs(doc, [...row.items.filter(i => i.type === type).map(i => [i.concept, formatPrice(i.amount)] as [string, string]),
      [`Total ${title.toLowerCase()}`, formatPrice(Number(total))]], y + 1);
  }
  y = paragraph(doc, `Neto a pagar: ${formatPrice(Number(row.net))}`, y + 7, 13);
  paragraph(doc, `Recibí conforme: ______________________________   ${BUSINESS.name}`, y + 22, 10);
  return { doc, filename: `${row.number}-${row.employee_code}.pdf` };
}

export async function buildRequest(request: HrRequest, employee?: Employee): Promise<PdfDocument> {
  const doc = new jsPDF();
  let y = header(doc, await loadLogo(), `Solicitud de ${REQUEST_TYPES[request.type].toLowerCase()}`, [day(request.created_at), request.status]);
  const d = request.details;
  const rows: [string, string][] = [
    ['Empleado', request.employee_name], ['Código', request.employee_code],
    ['Documento', employee?.doc_number ?? ''], ['Cargo', employee?.position ?? ''],
  ];
  if (request.date_from) rows.push(['Desde', day(request.date_from)], ['Hasta', day(request.date_to || request.date_from)]);
  if (d.subtype) rows.push(['Clase', d.subtype]);
  if (d.coverage) rows.push(['Horario', [d.coverage, d.time_from, d.time_to].filter(Boolean).join(' ')]);
  if (d.amount) rows.push(['Monto', formatPrice(d.amount)], ['Cuotas', `${d.installments} (${d.payment || 'por nómina'})`]);
  y = pairs(doc, rows, y + 2);
  if (d.shifts?.length) y = paragraph(doc, `Turnos: ${d.shifts.map(s => `${day(s.date)} de ${s.from} a ${s.to}`).join('; ')}.`, y + 3, 10);
  if (request.reason) y = paragraph(doc, `Motivo: ${request.reason}`, y + 3, 10);
  if (d.amount && d.installments && d.first_cut) {
    y = paragraph(doc, `Cortes: ${loanSchedule(d.amount, d.installments, d.first_cut).map(([date, value]) => `${date}: ${formatPrice(value)}`).join(' · ')}`, y + 2, 9);
    y = paragraph(doc, `Autorización de descuento: recibí de ${BUSINESS.name} la suma indicada en calidad de préstamo. Autorizo ` +
      'expresamente que se descuente de mi salario en las cuotas señaladas y, si mi contrato termina antes de pagarlo, ' +
      'que el saldo pendiente se descuente de mi liquidación en los términos que permita la ley.', y + 2, 9.5);
  }
  if (request.reviewed_by) y = paragraph(doc, `${request.status} por ${request.reviewed_by}. ${request.review_note}`, y + 3, 10);
  if (y > 230) { doc.addPage(); y = 30; }
  signatureLine(doc, request.employee_name, 'Solicitante', y + 40, M, d.signature);
  signatureLine(doc, 'Autorizado por', BUSINESS.name, y + 40, 120);
  footer(doc, NOTE);
  return { doc, filename: `solicitud-${fileSafe(request.employee_name)}-${request.type.toLowerCase()}.pdf` };
}
