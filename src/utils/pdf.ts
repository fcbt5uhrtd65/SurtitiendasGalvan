import { jsPDF } from 'jspdf';
import type { Employee } from '../services/accounting.service';
import type { PaymentAccount } from '../services/accounting.service';
import { pesosToWords } from './numberToWords';

const BLUE: [number, number, number] = [11, 45, 107];
const COMPANY = 'Surtitiendas Galván';
const MARGIN = 20;

export const formatCOP = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

export const formatLongDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });

function header(doc: jsPDF, title: string) {
  const width = doc.internal.pageSize.getWidth();
  doc.setFillColor(...BLUE);
  doc.rect(0, 0, width, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(COMPANY, MARGIN, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(title, MARGIN, 21);
  doc.setTextColor(30, 30, 30);
}

function paragraph(doc: jsPDF, text: string, y: number, size = 11): number {
  const width = doc.internal.pageSize.getWidth() - MARGIN * 2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(size);
  const lines = doc.splitTextToSize(text, width) as string[];
  doc.text(lines, MARGIN, y);
  return y + lines.length * (size * 0.5) + 4;
}

function label(doc: jsPDF, text: string, y: number): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...BLUE);
  doc.text(text.toUpperCase(), MARGIN, y);
  doc.setTextColor(30, 30, 30);
  return y + 6;
}

function signature(doc: jsPDF, name: string, document: string, y: number): number {
  doc.setDrawColor(30, 30, 30);
  doc.line(MARGIN, y + 18, MARGIN + 75, y + 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(name, MARGIN, y + 24);
  doc.setFont('helvetica', 'normal');
  doc.text(`C.C. / NIT ${document}`, MARGIN, y + 30);
  return y + 36;
}

export function downloadCredentialsPdf(employee: Employee, loginUrl: string) {
  const doc = new jsPDF();
  header(doc, 'Credenciales de acceso al panel');
  let y = 46;
  y = paragraph(doc, `Hola ${employee.firstName}, estas son tus credenciales para ingresar al panel de ${COMPANY}.`, y);
  y += 4;

  const rows: [string, string][] = [
    ['Nombre', `${employee.firstName} ${employee.lastName}`.trim()],
    ['Rol', 'Contabilidad'],
    ['Correo (usuario)', employee.email],
    ['Contraseña', employee.password],
    ['Ingreso', loginUrl],
  ];
  const width = doc.internal.pageSize.getWidth() - MARGIN * 2;
  doc.setDrawColor(210, 214, 222);
  doc.setFillColor(246, 248, 252);
  doc.roundedRect(MARGIN, y, width, rows.length * 12 + 6, 2, 2, 'FD');
  y += 11;
  for (const [key, value] of rows) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...BLUE);
    doc.text(key, MARGIN + 6, y);
    doc.setFont(key === 'Contraseña' || key === 'Correo (usuario)' ? 'courier' : 'helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    doc.text(value, MARGIN + 50, y);
    y += 12;
  }
  y += 10;
  paragraph(doc, 'Por seguridad, guarda este documento en un lugar privado y no lo compartas. Si necesitas una nueva contraseña, solicítala al administrador.', y, 10);

  doc.save(`credenciales-${employee.email.split('@')[0]}.pdf`);
}

export const SWORN_LETTER_TITLE = 'Manifestación bajo la gravedad de juramento';

export function downloadPaymentAccountPdf(account: PaymentAccount, city = 'Colombia') {
  const doc = new jsPDF();
  const number = String(account.consecutive).padStart(4, '0');
  header(doc, `Cuenta de cobro No. ${number}`);

  let y = 44;
  y = paragraph(doc, `${city}, ${formatLongDate(account.issueDate)}`, y);
  y += 6;

  y = label(doc, 'Debe a', y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(account.contractorName, MARGIN, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`C.C. / NIT ${account.contractorDocument}`, MARGIN, y);
  if (account.contractorPhone) { y += 5.5; doc.text(`Tel. ${account.contractorPhone}`, MARGIN, y); }
  y += 12;

  y = label(doc, 'La suma de', y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(formatCOP(account.amount), MARGIN, y + 1);
  y += 8;
  y = paragraph(doc, `(${pesosToWords(account.amount)})`, y, 10);
  y += 4;

  y = label(doc, 'Por concepto de', y);
  y = paragraph(doc, account.description, y);

  if (account.paymentInfo) {
    y += 2;
    y = label(doc, 'Datos para el pago', y);
    y = paragraph(doc, account.paymentInfo, y);
  }

  if (account.noWithholdingLetter) {
    y += 2;
    y = paragraph(doc, 'Se adjunta carta bajo la gravedad de juramento en la que el contratista manifiesta que no está sujeto a retención en la fuente.', y, 10);
  }

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Cordialmente,', MARGIN, y);
  signature(doc, account.contractorName, account.contractorDocument, y + 4);

  if (account.noWithholdingLetter) {
    doc.addPage();
    header(doc, `Anexo a la cuenta de cobro No. ${number}`);
    let ly = 46;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(SWORN_LETTER_TITLE.toUpperCase(), MARGIN, ly);
    ly += 12;
    ly = paragraph(doc, `${city}, ${formatLongDate(account.issueDate)}`, ly);
    ly += 4;
    ly = paragraph(doc, `Señores\n${COMPANY}`, ly);
    ly += 4;
    ly = paragraph(
      doc,
      `Yo, ${account.contractorName}, identificado(a) con C.C. / NIT ${account.contractorDocument}, manifiesto bajo la gravedad de juramento que no estoy obligado(a) a que se me practique retención en la fuente por concepto de los servicios prestados y facturados mediante la cuenta de cobro No. ${number}, por valor de ${formatCOP(account.amount)}, en cumplimiento de la normativa tributaria vigente.`,
      ly,
    );
    ly = paragraph(doc, 'Declaro que la información aquí consignada es veraz y me comprometo a informar oportunamente cualquier cambio en mi situación tributaria que modifique esta condición.', ly);
    ly += 8;
    doc.setFont('helvetica', 'normal');
    doc.text('Atentamente,', MARGIN, ly);
    signature(doc, account.contractorName, account.contractorDocument, ly + 4);
  }

  doc.save(`cuenta-de-cobro-${number}.pdf`);
}
