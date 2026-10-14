import { jsPDF } from 'jspdf';
import type { Employee } from '../services/accounting.service';
import type { PaymentAccount } from '../services/accounting.service';
import {
  COMPANY, DECLARATION, DISCLAIMER, accountNumber, amountInWords, clientLines, conceptDetails, contractorLines, documentFileName,
  formatCOP, formatLongDate, hasPaymentInfo, letterContent, personLines, shortDate, totalLabel, totalsLine,
} from './documentText';

export { formatCOP, formatLongDate };

const BLUE: [number, number, number] = [11, 45, 107];
const MARGIN = 20;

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

const INK: [number, number, number] = [20, 30, 60];
const ACCENT: [number, number, number] = [200, 30, 45];
const MUTED: [number, number, number] = [100, 112, 135];
const PAGE_W = 210;
const LEFT = 20;
const RIGHT = PAGE_W - 20;
const COL2 = 112;

function setText(doc: jsPDF, opts: { size: number; bold?: boolean; color?: [number, number, number] }) {
  doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
  doc.setFontSize(opts.size);
  doc.setTextColor(...(opts.color ?? INK));
}

/** Escribe líneas ajustadas al ancho dado y devuelve la nueva posición vertical. */
function block(doc: jsPDF, text: string | string[], x: number, y: number, width: number, opts: { size: number; bold?: boolean; color?: [number, number, number]; gap?: number }): number {
  setText(doc, opts);
  const lines = (Array.isArray(text) ? text : [text]).flatMap(t => doc.splitTextToSize(t, width) as string[]);
  const lineHeight = opts.size * 0.46;
  doc.text(lines, x, y);
  return y + lines.length * lineHeight + (opts.gap ?? 0);
}

function heading(doc: jsPDF, text: string, x: number, y: number): number {
  setText(doc, { size: 9.5, bold: true, color: ACCENT });
  doc.text(text.toUpperCase(), x, y);
  return y + 6;
}

function labeledField(doc: jsPDF, label: string, value: string, x: number, y: number, width = 80): number {
  setText(doc, { size: 9.5, bold: true, color: MUTED });
  doc.text(label.toUpperCase(), x, y);
  return block(doc, value || '—', x, y + 6, width, { size: 11, bold: true, gap: 3 });
}

export interface DocumentOptions {
  /** Incluir la imagen de la firma (por defecto sí). Sin firma queda la línea en blanco para firmar a mano. */
  signature?: boolean;
}

export function buildPaymentAccountPdf(source: PaymentAccount, options: DocumentOptions = {}): jsPDF {
  const account = options.signature === false ? { ...source, signature: '' } : source;
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const number = accountNumber(account);

  // Título y numeración
  setText(doc, { size: 22, bold: true });
  doc.text('CUENTA DE COBRO', LEFT, 24);
  setText(doc, { size: 10, color: ACCENT });
  doc.text(`No. ${number}   |   Fecha: ${shortDate(account.issueDate)}`, RIGHT, 33, { align: 'right' });
  let y = 41;
  if (account.serviceTitle) y = block(doc, account.serviceTitle.toUpperCase(), LEFT, y, RIGHT - LEFT, { size: 10, bold: true, color: MUTED, gap: 5 });
  else y += 3;

  // Prestador / Cliente
  const colWidth = COL2 - LEFT - 6;
  const clientWidth = RIGHT - COL2;
  let yLeft = heading(doc, 'Prestador', LEFT, y);
  let yRight = heading(doc, 'Cliente', COL2, y);

  yLeft = block(doc, account.contractorName, LEFT, yLeft, colWidth, { size: 11, bold: true, gap: 1.5 });
  yLeft = block(doc, contractorLines(account), LEFT, yLeft, colWidth, { size: 10, color: MUTED, gap: 1 });

  yRight = block(doc, account.clientName, COL2, yRight, clientWidth, { size: 11, bold: true, gap: 1.5 });
  yRight = block(doc, clientLines(account), COL2, yRight, clientWidth, { size: 10, color: MUTED, gap: 1 });
  y = Math.max(yLeft, yRight) + 3;

  // Concepto
  y = heading(doc, 'Concepto', LEFT, y);
  y = block(doc, account.description, LEFT, y, RIGHT - LEFT, { size: 11, gap: 2 });
  const details = conceptDetails(account);
  if (details.length) y = block(doc, details, LEFT, y, RIGHT - LEFT, { size: 10, color: MUTED, gap: 2 });
  y += 1;

  // Valor total
  y = heading(doc, 'Valor total', LEFT, y);
  block(doc, amountInWords(account), LEFT, y, 100, { size: 9.5, bold: true, color: ACCENT });
  setText(doc, { size: 18, bold: true });
  doc.text(totalLabel(account), RIGHT, y + 6, { align: 'right' });
  y += 13;
  y = block(doc, totalsLine(account), LEFT, y, RIGHT - LEFT, { size: 9, color: MUTED, gap: 6 });

  // Información de pago
  if (hasPaymentInfo(account)) {
    y = heading(doc, 'Información de pago', LEFT, y);
    const rowTop = y;
    const a = labeledField(doc, 'Entidad financiera', account.bankName, LEFT, rowTop);
    const b = labeledField(doc, 'Tipo de cuenta', account.accountType, COL2, rowTop);
    const rowTwo = Math.max(a, b);
    const c = labeledField(doc, 'Número de cuenta', account.accountNumber, LEFT, rowTwo);
    let d = labeledField(doc, 'Titular', account.accountHolder, COL2, rowTwo);
    if (account.accountHolderDocument) d = block(doc, `C.C. ${account.accountHolderDocument}`, COL2, d - 3, clientWidth, { size: 10, color: MUTED, gap: 3 });
    y = Math.max(c, d) + 2;
  }

  // Declaración
  y = block(
    doc,
    DECLARATION,
    LEFT, y, RIGHT - LEFT, { size: 8.5, color: MUTED, gap: 1.5 },
  );
  y = block(doc, DISCLAIMER, LEFT, y, RIGHT - LEFT, { size: 8, color: MUTED, gap: 5 });

  // Firma
  if (y > 232) { doc.addPage(); y = 30; }
  setText(doc, { size: 10.5 });
  doc.text('Atentamente,', LEFT, y);
  y = drawSignature(doc, account, y + 4);

  if (account.noWithholdingLetter) addSwornLetter(doc, account);

  return doc;
}

export function downloadPaymentAccountPdf(account: PaymentAccount, options: DocumentOptions = {}) {
  buildPaymentAccountPdf(account, options).save(documentFileName(account, 'pdf'));
}

/** URL temporal (blob) para mostrar el PDF en un visor. Liberar con URL.revokeObjectURL. */
export function previewPaymentAccountUrl(account: PaymentAccount, options: DocumentOptions = {}): string {
  return URL.createObjectURL(buildPaymentAccountPdf(account, options).output('blob'));
}

function drawSignature(doc: jsPDF, account: PaymentAccount, top: number, asLetter = false): number {
  const lineY = top + 20;
  if (account.signature) {
    try {
      const format = account.signature.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      const props = doc.getImageProperties(account.signature);
      const height = 18;
      const width = Math.min(60, (props.width / props.height) * height);
      doc.addImage(account.signature, format, LEFT + 2, lineY - height, width, height);
    } catch {
      // firma ilegible: se deja la línea en blanco para firmar a mano
    }
  }
  doc.setDrawColor(...MUTED);
  doc.line(LEFT, lineY, LEFT + 75, lineY);
  let y = block(doc, asLetter ? account.contractorName.toUpperCase() : account.contractorName, LEFT, lineY + 6, 90, { size: 11, bold: true, gap: 0.5 });
  const docLine = `C.C. ${account.contractorDocument}${!asLetter && account.contractorDocumentCity ? ` de ${account.contractorDocumentCity}` : ''}`;
  y = block(doc, docLine, LEFT, y, 90, { size: 9.5, color: MUTED, gap: 0.5 });
  const contact = personLines([account.contractorEmail, account.contractorPhone ? `Tel. ${account.contractorPhone}` : '']).join(' · ');
  if (!asLetter && contact) y = block(doc, contact, LEFT, y, 120, { size: 9.5, color: MUTED });
  return y;
}

/**
 * Párrafo con texto en negrita marcado con **doble asterisco**, ajustado al ancho y justificado.
 * Devuelve la nueva posición vertical.
 */
function richParagraph(doc: jsPDF, markup: string, y: number, opts: { size?: number; gap?: number; justify?: boolean } = {}): number {
  const size = opts.size ?? 10;
  const width = RIGHT - LEFT;
  const lineHeight = size * 0.5;
  doc.setFontSize(size);
  doc.setTextColor(...INK);
  // getTextWidth aplica kerning, pero el PDF dibuja el texto sin él: medir sin kerning evita espacios apretados.
  const measure = (text: string) => doc.getStringUnitWidth(text, { kerning: {} as never }) * size / doc.internal.scaleFactor;

  type Run = { text: string; bold: boolean; width: number };
  type Word = { runs: Run[]; width: number };
  const words: Word[] = [];
  let open: Word | null = null;
  markup.split('**').forEach((chunk, index) => {
    const bold = index % 2 === 1;
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    for (const part of chunk.split(/(\s+)/)) {
      if (part === '') continue;
      if (/^\s+$/.test(part)) { open = null; continue; }
      const run = { text: part, bold, width: measure(part) };
      if (!open) { open = { runs: [], width: 0 }; words.push(open); }
      open.runs.push(run);
      open.width += run.width;
    }
  });

  doc.setFont('helvetica', 'normal');
  const space = measure(' ');
  const lines: Word[][] = [];
  let current: Word[] = [];
  let used = 0;
  for (const word of words) {
    const needed = current.length ? used + space + word.width : word.width;
    if (needed > width && current.length) {
      lines.push(current);
      current = [word];
      used = word.width;
    } else {
      current.push(word);
      used = needed;
    }
  }
  if (current.length) lines.push(current);

  lines.forEach((line, index) => {
    const isLast = index === lines.length - 1;
    const natural = line.reduce((sum, w) => sum + w.width, 0);
    const gapWidth = (opts.justify ?? true) && !isLast && line.length > 1 ? (width - natural) / (line.length - 1) : space;
    let x = LEFT;
    for (const word of line) {
      for (const run of word.runs) {
        doc.setFont('helvetica', run.bold ? 'bold' : 'normal');
        doc.text(run.text, x, y + index * lineHeight);
        x += run.width;
      }
      x += gapWidth;
    }
  });
  return y + lines.length * lineHeight + (opts.gap ?? 3);
}

const formatCOPCompact = (n: number) => formatCOP(n).replace(/\s/g, '');

function addSwornLetter(doc: jsPDF, account: PaymentAccount) {
  doc.addPage();
  const letter = letterContent(account);

  let y = 28;
  y = richParagraph(doc, letter.dateLine, y, { justify: false, gap: 7 });
  y = richParagraph(doc, `**Señores,**`, y, { justify: false, gap: 1 });
  y = richParagraph(doc, `**${letter.clientName}**`, y, { justify: false, gap: 1 });
  if (letter.clientNit) y = richParagraph(doc, letter.clientNit, y, { justify: false, gap: 1 });
  y += 5;
  y = richParagraph(doc, `**${letter.reference}**`, y, { justify: false, gap: 6 });

  setText(doc, { size: 10.5, bold: true });
  doc.text(letter.title, PAGE_W / 2, y, { align: 'center' });
  y += 8;

  for (const paragraph of letter.paragraphs) y = richParagraph(doc, paragraph, y, { gap: 3.5 });

  y += 4;
  setText(doc, { size: 10 });
  doc.text('Cordialmente,', LEFT, y);
  drawSignature(doc, account, y + 4, true);
}
