import {
  AlignmentType, BorderStyle, Document, ImageRun, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType,
  type ParagraphChild,
} from 'docx';
import type { PaymentAccount } from '../services/accounting.service';
import {
  DECLARATION, DISCLAIMER, accountNumber, amountInWords, clientLines, conceptDetails, contractorLines, documentFileName,
  hasPaymentInfo, letterContent, personLines, shortDate, totalLabel, totalsLine,
} from './documentText';
import type { DocumentOptions } from './pdf';

const FONT = 'Arial';
const INK = '14213D';
const ACCENT = 'C81E2D';
const MUTED = '64708B';
// Media carta con márgenes de 20 mm: 175.9 mm útiles ≈ 9970 twips.
const CONTENT_WIDTH = 9970;
const HALF = CONTENT_WIDTH / 2;

type RunStyle = { bold?: boolean; color?: string; size?: number };

const run = (text: string, { bold, color = INK, size = 20 }: RunStyle = {}) =>
  new TextRun({ text, bold, color, size, font: FONT });

/** Convierte texto con **negritas** en runs. */
function richRuns(markup: string, size = 20): TextRun[] {
  return markup.split('**').map((chunk, index) => run(chunk, { bold: index % 2 === 1, size }));
}

const paragraph = (children: ParagraphChild[], after = 80, extra: { alignment?: (typeof AlignmentType)[keyof typeof AlignmentType]; before?: number } = {}) =>
  new Paragraph({ children, spacing: { after, before: extra.before ?? 0, line: 276 }, alignment: extra.alignment });

const heading = (text: string) => paragraph([run(text.toUpperCase(), { bold: true, color: ACCENT, size: 19 })], 60, { before: 160 });

const lines = (items: string[], style: RunStyle = { color: MUTED, size: 20 }) =>
  items.map(item => paragraph([run(item, style)], 20));

const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } as const;
const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

function cell(children: Paragraph[], width = HALF) {
  return new TableCell({ children, width: { size: width, type: WidthType.DXA }, borders: noBorders });
}

function twoColumns(left: Paragraph[], right: Paragraph[]) {
  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [HALF, HALF],
    borders: { ...noBorders, insideHorizontal: noBorder, insideVertical: noBorder },
    rows: [new TableRow({ children: [cell(left), cell(right)] })],
  });
}

function labeled(label: string, value: string, extra?: string) {
  const items = [
    paragraph([run(label.toUpperCase(), { bold: true, color: MUTED, size: 18 })], 20),
    paragraph([run(value || '—', { bold: true, size: 22 })], extra ? 20 : 100),
  ];
  if (extra) items.push(paragraph([run(extra, { color: MUTED })], 100));
  return items;
}

function imageSize(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = dataUrl;
  });
}

async function signatureRun(account: PaymentAccount): Promise<ImageRun | null> {
  const match = /^data:image\/(png|jpeg);base64,(.+)$/.exec(account.signature);
  if (!match) return null;
  const { width, height } = await imageSize(account.signature);
  if (!width || !height) return null;
  const targetHeight = 64;
  const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
  return new ImageRun({
    type: match[1] === 'jpeg' ? 'jpg' : 'png',
    data: bytes,
    transformation: { width: Math.min(220, Math.round((width / height) * targetHeight)), height: targetHeight },
  });
}

async function signatureBlock(account: PaymentAccount, asLetter: boolean): Promise<Paragraph[]> {
  const image = await signatureRun(account);
  const signerName = asLetter ? account.contractorName.toUpperCase() : account.contractorName;
  const docLine = `C.C. ${account.contractorDocument}${!asLetter && account.contractorDocumentCity ? ` de ${account.contractorDocumentCity}` : ''}`;
  const contact = personLines([account.contractorEmail, account.contractorPhone ? `Tel. ${account.contractorPhone}` : '']).join(' · ');

  const block: Paragraph[] = [
    // Espacio para firmar a mano cuando no hay imagen.
    new Paragraph({
      children: image ? [image] : [run(' ')],
      spacing: { before: image ? 120 : 640, after: 0 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: MUTED, space: 1 } },
      indent: { right: CONTENT_WIDTH - 4300 },
    }),
    paragraph([run(signerName, { bold: true, size: 22 })], 20, { before: 80 }),
    paragraph([run(docLine, { color: MUTED, size: 19 })], 20),
  ];
  if (!asLetter && contact) block.push(paragraph([run(contact, { color: MUTED, size: 19 })], 20));
  return block;
}

async function accountSection(account: PaymentAccount) {
  const number = accountNumber(account);
  const details = conceptDetails(account);
  const children: (Paragraph | Table)[] = [
    paragraph([run('CUENTA DE COBRO', { bold: true, size: 44 })], 60),
    paragraph([run(`No. ${number}   |   Fecha: ${shortDate(account.issueDate)}`, { color: ACCENT })], 100, { alignment: AlignmentType.RIGHT }),
  ];
  if (account.serviceTitle) children.push(paragraph([run(account.serviceTitle.toUpperCase(), { bold: true, color: MUTED, size: 19 })], 120));

  children.push(
    twoColumns(
      [heading('Prestador'), paragraph([run(account.contractorName, { bold: true, size: 22 })], 40), ...lines(contractorLines(account))],
      [heading('Cliente'), paragraph([run(account.clientName, { bold: true, size: 22 })], 40), ...lines(clientLines(account))],
    ),
    heading('Concepto'),
    paragraph([run(account.description, { size: 22 })], 60),
    ...lines(details),
    heading('Valor total'),
    paragraph([run(amountInWords(account), { bold: true, color: ACCENT, size: 19 })], 20),
    paragraph([run(totalLabel(account), { bold: true, size: 36 })], 60, { alignment: AlignmentType.RIGHT }),
    paragraph([run(totalsLine(account), { color: MUTED, size: 18 })], 120),
  );

  if (hasPaymentInfo(account)) {
    children.push(
      heading('Información de pago'),
      twoColumns(
        [...labeled('Entidad financiera', account.bankName), ...labeled('Número de cuenta', account.accountNumber)],
        [...labeled('Tipo de cuenta', account.accountType), ...labeled('Titular', account.accountHolder, account.accountHolderDocument ? `C.C. ${account.accountHolderDocument}` : undefined)],
      ),
    );
  }

  children.push(
    paragraph([run(DECLARATION, { color: MUTED, size: 17 })], 60, { before: 160 }),
    paragraph([run(DISCLAIMER, { color: MUTED, size: 16 })], 160),
    paragraph([run('Atentamente,', { size: 21 })], 0),
    ...(await signatureBlock(account, false)),
  );
  return children;
}

async function letterSection(account: PaymentAccount) {
  const letter = letterContent(account);
  const children: Paragraph[] = [
    paragraph([run(letter.dateLine)], 200),
    paragraph([run('Señores,', { bold: true })], 20),
    paragraph([run(letter.clientName, { bold: true })], 20),
  ];
  if (letter.clientNit) children.push(paragraph([run(letter.clientNit)], 20));
  children.push(
    paragraph([run(letter.reference, { bold: true })], 180, { before: 160 }),
    paragraph([run(letter.title, { bold: true, size: 21 })], 200, { alignment: AlignmentType.CENTER }),
    ...letter.paragraphs.map(text => paragraph(richRuns(text), 120, { alignment: AlignmentType.JUSTIFIED })),
    paragraph([run('Cordialmente,')], 0, { before: 120 }),
    ...(await signatureBlock(account, true)),
  );
  return children;
}

export async function buildPaymentAccountDocx(source: PaymentAccount, options: DocumentOptions = {}): Promise<Blob> {
  const account = options.signature === false ? { ...source, signature: '' } : source;
  const page = { size: { width: 12240, height: 15840 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } };
  const sections = [{ properties: { page }, children: await accountSection(account) }];
  if (account.noWithholdingLetter) sections.push({ properties: { page }, children: await letterSection(account) });

  const doc = new Document({
    creator: 'Surtitiendas Galván',
    title: `Cuenta de cobro No. ${accountNumber(account)}`,
    styles: { default: { document: { run: { font: FONT, size: 20, color: INK } } } },
    sections,
  });
  return Packer.toBlob(doc);
}

export async function downloadPaymentAccountDocx(account: PaymentAccount, options: DocumentOptions = {}) {
  const blob = await buildPaymentAccountDocx(account, options);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = documentFileName(account, 'docx');
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
