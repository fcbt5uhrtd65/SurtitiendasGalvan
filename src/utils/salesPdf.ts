import { jsPDF } from 'jspdf';
import logoUrl from '../assets/logo.png';
import { BUSINESS } from '../data/company';
import { formatPrice } from '../data/products';
import { ORDER_STATUS_LABELS, type Order } from '../services/orders.service';
import { pesosToWords } from './numberToWords';

type RGB = [number, number, number];
const NAVY: RGB = [15, 42, 95];
const RED: RGB = [210, 10, 23];
const INK: RGB = [22, 32, 58];
const MUTED: RGB = [95, 102, 120];
const LINE: RGB = [225, 229, 238];
const SOFT: RGB = [243, 245, 249];

const M = 16;
const LOGO_RATIO = 393 / 149;
const LEGAL = 'Documento interno. No es una factura electrónica de venta ni la reemplaza.';

let logoCache: Promise<string> | null = null;
export function loadLogo(): Promise<string> {
  logoCache ??= fetch(logoUrl)
    .then(r => r.blob())
    .then(blob => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    }))
    .catch(() => '');
  return logoCache;
}

const businessLines = () =>
  [BUSINESS.nit && `NIT ${BUSINESS.nit}`, [BUSINESS.address, BUSINESS.city].filter(Boolean).join(', '), BUSINESS.phone, BUSINESS.email]
    .filter(Boolean) as string[];

/** Referencia corta y legible del pedido (los ids reales son UUID). */
export const orderRef = (order: Order) => (order.id.length > 14 ? order.id.slice(0, 8).toUpperCase() : order.id);

export interface PdfDocument {
  doc: jsPDF;
  filename: string;
}

export function text(doc: jsPDF, value: string | string[], x: number, y: number, size = 10, color: RGB = INK, bold = false, align: 'left' | 'right' | 'center' = 'left') {
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  doc.setTextColor(...color);
  doc.text(value, x, y, { align });
}

export function header(doc: jsPDF, logo: string, title: string, meta: string[]): number {
  const width = doc.internal.pageSize.getWidth();
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, width, 4, 'F');
  if (logo) doc.addImage(logo, 'PNG', M, 11, 18 * LOGO_RATIO, 18);
  else text(doc, BUSINESS.name, M, 20, 16, NAVY, true);

  text(doc, title.toUpperCase(), width - M, 17, 15, NAVY, true, 'right');
  meta.forEach((line, i) => text(doc, line, width - M, 23 + i * 4.8, 9, MUTED, false, 'right'));
  businessLines().forEach((line, i) => text(doc, line, M, 34 + i * 4.2, 8.5, MUTED));

  const y = Math.max(34 + businessLines().length * 4.2, 23 + meta.length * 4.8) + 3;
  doc.setDrawColor(...RED);
  doc.setLineWidth(0.6);
  doc.line(M, y, width - M, y);
  doc.setLineWidth(0.2);
  return y + 8;
}

interface Column {
  title: string;
  width: number;
  align?: 'left' | 'right';
}

/** Tabla con ajuste de texto y salto de página. Los anchos están en mm. */
function table(doc: jsPDF, columns: Column[], rows: string[][], y: number): number {
  const height = doc.internal.pageSize.getHeight();
  const total = columns.reduce((s, c) => s + c.width, 0);
  const cellX = (i: number) => {
    const start = M + columns.slice(0, i).reduce((s, c) => s + c.width, 0);
    return columns[i].align === 'right' ? start + columns[i].width - 2 : start + 2;
  };
  const head = () => {
    doc.setFillColor(...NAVY);
    doc.rect(M, y, total, 8, 'F');
    columns.forEach((c, i) => text(doc, c.title, cellX(i), y + 5.3, 8.5, [255, 255, 255], true, c.align));
    y += 8;
  };

  head();
  rows.forEach((row, index) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const cells = row.map((value, i) => doc.splitTextToSize(value, columns[i].width - 4) as string[]);
    const h = Math.max(...cells.map(c => c.length)) * 4.2 + 3.6;
    if (y + h > height - 22) {
      doc.addPage();
      y = M;
      head();
    }
    if (index % 2 === 1) {
      doc.setFillColor(...SOFT);
      doc.rect(M, y, total, h, 'F');
    }
    cells.forEach((lines, i) => text(doc, lines, cellX(i), y + 5, 9, INK, false, columns[i].align));
    y += h;
  });
  doc.setDrawColor(...LINE);
  doc.line(M, y, M + total, y);
  return y + 6;
}

export function footer(doc: jsPDF, note: string) {
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setDrawColor(...LINE);
    doc.line(M, height - 16, width - M, height - 16);
    text(doc, note, M, height - 10, 8, MUTED);
    text(doc, `Página ${page} de ${pages}`, width - M, height - 10, 8, MUTED, false, 'right');
  }
}

function cancelledStamp(doc: jsPDF, order: Order, x: number, y: number) {
  if (order.status === 'CANCELADO') text(doc, 'PEDIDO CANCELADO', x, y, 14, RED, true);
}

function customerBlock(doc: jsPDF, order: Order, y: number): number {
  const width = doc.internal.pageSize.getWidth();
  const half = width / 2;
  text(doc, 'CLIENTE', M, y, 8.5, RED, true);
  text(doc, 'ENTREGA Y PAGO', half, y, 8.5, RED, true);
  const left = [order.customerName, order.customerEmail].filter(Boolean);
  const right = [
    [order.address, order.city].filter(Boolean).join(', '),
    order.deliveryMethod && `Entrega: ${order.deliveryMethod}`,
    order.paymentMethod && `Pago: ${order.paymentMethod}`,
  ].filter(Boolean) as string[];
  let yl = y + 5.5;
  let yr = y + 5.5;
  doc.setFontSize(9.5);
  for (const line of left) {
    const parts = doc.splitTextToSize(line, half - M - 6) as string[];
    text(doc, parts, M, yl, 9.5);
    yl += parts.length * 4.6;
  }
  for (const line of right) {
    const parts = doc.splitTextToSize(line, half - M) as string[];
    text(doc, parts, half, yr, 9.5);
    yr += parts.length * 4.6;
  }
  return Math.max(yl, yr) + 4;
}

/**
 * Comprobante con formato de factura. NO es factura electrónica: el CUFE, el código QR y la
 * resolución DIAN solo los puede emitir un sistema de facturación habilitado.
 * `exempt` son los ids de los productos sin IVA (libros).
 */
export async function buildInvoice(order: Order, exempt: Set<string> = new Set()): Promise<PdfDocument> {
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const width = doc.internal.pageSize.getWidth();
  const L = 10, R = width - 10, W = R - L;
  const logo = await loadLogo();
  const box = (x: number, y: number, w: number, h: number) => { doc.setDrawColor(...INK); doc.setLineWidth(0.25); doc.rect(x, y, w, h); };
  const money = (value: number) => formatPrice(Math.round(value));

  if (logo) doc.addImage(logo, 'PNG', L, 12, 16 * LOGO_RATIO, 16);
  const center = 105;
  text(doc, BUSINESS.name.toUpperCase(), center, 14, 11.5, INK, true, 'center');
  businessLines().forEach((line, i) => text(doc, line, center, 19.5 + i * 4.2, 8.5, INK, i === 0, 'center'));
  doc.roundedRect(148, 10, R - 148, 22, 2, 2);
  text(doc, 'COMPROBANTE DE VENTA', (148 + R) / 2, 18, 9.5, INK, true, 'center');
  text(doc, orderRef(order), (148 + R) / 2, 26, 13, RED, true, 'center');
  text(doc, 'No es factura electrónica', (148 + R) / 2, 36, 7.5, MUTED, false, 'center');

  const top = 42;
  box(L, top, 118, 30);
  box(L + 120, top, W - 120, 30);
  const fields = (rows: [string, string][], x: number, valueX: number, max: number) => {
    let y = top + 6;
    for (const [name, value] of rows) {
      text(doc, `${name}:`, x, y, 8.5, INK, true);
      const lines = (doc.splitTextToSize(value || '—', max) as string[]).slice(0, 2);
      text(doc, lines, valueX, y, 8.5);
      y += 1 + lines.length * 4;
    }
  };
  fields([['Cliente', order.customerName], ['Correo', order.customerEmail], ['Teléfono', order.customerPhone],
    ['Dirección', order.address], ['Ciudad', order.city]], L + 3, L + 24, 90);
  fields([['Fecha', new Date(order.createdAt).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' })],
    ['Forma de pago', order.paymentMethod], ['Entrega', order.deliveryMethod], ['Estado', ORDER_STATUS_LABELS[order.status]]],
    L + 123, L + 148, W - 151);

  const cols = [L, L + 12, L + 28, L + 113, L + 129, L + 163, R];
  const titles = ['Ítem', 'Cant.', 'Descripción del producto', 'IVA', 'Valor unitario', 'Total'];
  let y = top + 34;
  const tableHead = () => {
    box(L, y, W, 7);
    titles.forEach((title, i) => text(doc, title, (cols[i] + cols[i + 1]) / 2, y + 4.8, 8, INK, true, 'center'));
    y += 7;
  };
  tableHead();
  let start = y;
  const closeColumns = () => { cols.forEach(x => doc.line(x, start, x, y)); doc.line(L, y, R, y); };
  let taxed = 0;
  order.items.forEach((item, i) => {
    const rate = exempt.has(item.productId) ? 0 : BUSINESS.vatRate;
    const amount = item.price * item.qty;
    if (rate) taxed += amount;
    const lines = doc.splitTextToSize(item.name, 81) as string[];
    const height = lines.length * 4 + 3;
    if (y + height > 215) { closeColumns(); doc.addPage(); y = 14; tableHead(); start = y; }
    text(doc, String(i + 1), cols[0] + 6, y + 4.5, 8.5, INK, false, 'center');
    text(doc, String(item.qty), cols[2] - 2, y + 4.5, 8.5, INK, false, 'right');
    text(doc, lines, cols[2] + 2, y + 4.5, 8.5);
    text(doc, `${rate}%`, (cols[3] + cols[4]) / 2, y + 4.5, 8.5, INK, false, 'center');
    text(doc, money(item.price), cols[5] - 2, y + 4.5, 8.5, INK, false, 'right');
    text(doc, money(amount), R - 2, y + 4.5, 8.5, INK, false, 'right');
    y += height;
  });
  closeColumns();
  if (y > 185) { doc.addPage(); y = 14; }

  // El descuento reduce la base gravada en proporción; el envío no se discrimina.
  const factor = order.subtotal ? (order.subtotal - order.discountAmount) / order.subtotal : 1;
  const taxedNet = taxed * factor;
  const base = taxedNet / (1 + BUSINESS.vatRate / 100);
  const vat = taxedNet - base;
  y += 3;
  const band = (value: string, strong = false) => {
    const lines = doc.splitTextToSize(value, W - 6) as string[];
    const height = lines.length * 4 + 3.5;
    box(L, y, W, height);
    text(doc, lines, L + 3, y + 4.8, 8.5, INK, strong);
    y += height;
  };
  band(`IVA ${BUSINESS.vatRate}% incluido: ${money(vat)} · Base gravable: ${money(base)}`);
  band(`SON: ${pesosToWords(Math.round(order.total)).toUpperCase()}`, true);
  if (BUSINESS.bankAccounts) band(`CUENTAS AUTORIZADAS: ${BUSINESS.bankAccounts}`, true);
  if (order.discountReason) band(`Descuento aplicado: ${order.discountReason}`);

  const totals: [string, string][] = [['SUBTOTAL', money(order.subtotal)]];
  if (order.discountAmount > 0) totals.push(['DESCUENTO', `- ${money(order.discountAmount)}`]);
  if (order.shippingCost > 0) totals.push(['ENVÍO', money(order.shippingCost)]);
  totals.push(['IVA INCLUIDO', money(vat)], ['TOTAL A PAGAR', money(order.total)]);
  y += 2;
  const height = Math.max(totals.length * 8, 34);
  box(L, y, 118, height);
  box(L + 120, y, W - 120, height);
  text(doc, 'RECIBIDO POR EL CLIENTE', L + 3, y + 6, 8.5, INK, true);
  doc.line(L + 3, y + height - 9, L + 80, y + height - 9);
  text(doc, 'Nombre, documento y firma', L + 3, y + height - 4, 8, MUTED);
  totals.forEach(([name, value], i) => {
    const last = i === totals.length - 1;
    text(doc, name, L + 123, y + 5.5 + i * 8, last ? 10 : 8.5, INK, true);
    text(doc, value, R - 3, y + 5.5 + i * 8, last ? 11 : 9, INK, last, 'right');
    if (!last) doc.line(L + 120, y + 8 + i * 8, R, y + 8 + i * 8);
  });
  cancelledStamp(doc, order, L, y + height + 8);
  footer(doc, LEGAL);
  return { doc, filename: `comprobante-${orderRef(order)}.pdf` };
}

/** Recibo de venta en tamaño carta. */
export async function buildReceipt(order: Order): Promise<PdfDocument> {
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const width = doc.internal.pageSize.getWidth();
  let y = header(doc, await loadLogo(), 'Recibo de venta', [`Pedido ${orderRef(order)}`, `Fecha: ${order.date}`, `Estado: ${ORDER_STATUS_LABELS[order.status]}`]);
  y = customerBlock(doc, order, y);
  y = table(
    doc,
    [{ title: 'Producto', width: 100 }, { title: 'Cant.', width: 18, align: 'right' }, { title: 'Precio unit.', width: 32, align: 'right' }, { title: 'Importe', width: width - M * 2 - 150, align: 'right' }],
    order.items.map(i => [i.name, String(i.qty), formatPrice(i.price), formatPrice(i.price * i.qty)]),
    y,
  );
  if (y > 225) { doc.addPage(); y = M + 6; }

  const label = width - M - 70;
  const row = (name: string, value: string, strong = false) => {
    text(doc, name, label, y, strong ? 12 : 10, strong ? NAVY : MUTED, strong);
    text(doc, value, width - M - 2, y, strong ? 14 : 10, strong ? NAVY : INK, strong, 'right');
    y += strong ? 8 : 6;
  };
  row('Subtotal', formatPrice(order.subtotal));
  if (order.shippingCost > 0) row('Envío', formatPrice(order.shippingCost));
  if (order.discountAmount > 0) row(order.discountReason ? 'Descuento *' : 'Descuento', `- ${formatPrice(order.discountAmount)}`);
  doc.setDrawColor(...NAVY);
  doc.line(label, y - 3, width - M, y - 3);
  y += 2;
  row('Total', formatPrice(order.total), true);
  if (order.discountAmount > 0 && order.discountReason) text(doc, `* ${order.discountReason}`, M, y, 8.5, MUTED);
  cancelledStamp(doc, order, M, y + 8);
  text(doc, 'Gracias por su compra.', M, y + 18, 10, NAVY, true);
  footer(doc, LEGAL);
  return { doc, filename: `recibo-${orderRef(order)}.pdf` };
}

/** Tirilla de 80 mm para impresora térmica. */
export async function buildTicket(order: Order): Promise<PdfDocument> {
  const logo = await loadLogo();
  const probe = new jsPDF({ unit: 'mm' });
  probe.setFontSize(9);
  const items = order.items.map(i => ({ ...i, lines: probe.splitTextToSize(i.name, 70) as string[] }));
  const extra = (order.shippingCost > 0 ? 5 : 0) + (order.discountAmount > 0 ? 5 : 0) + (order.status === 'CANCELADO' ? 6 : 0);
  const height = 86 + extra + businessLines().length * 4 + items.reduce((s, i) => s + i.lines.length * 4 + 6, 0);
  const doc = new jsPDF({ unit: 'mm', format: [80, height], orientation: 'portrait' });

  let y = 6;
  if (logo) { doc.addImage(logo, 'PNG', 40 - (16 * LOGO_RATIO) / 2, y, 16 * LOGO_RATIO, 16); y += 21; }
  else { text(doc, BUSINESS.name, 40, y + 4, 12, INK, true, 'center'); y += 10; }
  for (const line of businessLines()) { text(doc, line, 40, y, 8, INK, false, 'center'); y += 4; }
  const rule = () => { doc.setLineDashPattern([1, 1], 0); doc.line(4, y, 76, y); doc.setLineDashPattern([], 0); y += 5; };
  rule();
  text(doc, 'RECIBO DE VENTA', 40, y, 10, INK, true, 'center'); y += 5;
  text(doc, `Pedido ${orderRef(order)}  ·  ${order.date}`, 40, y, 8.5, INK, false, 'center'); y += 4.5;
  text(doc, doc.splitTextToSize(order.customerName, 72)[0] as string, 40, y, 8.5, INK, false, 'center'); y += 3;
  rule();
  for (const item of items) {
    text(doc, item.lines, 4, y, 9); y += item.lines.length * 4;
    text(doc, `${item.qty} x ${formatPrice(item.price)}`, 4, y, 8.5);
    text(doc, formatPrice(item.price * item.qty), 76, y, 9, INK, false, 'right'); y += 6;
  }
  rule();
  if (order.shippingCost > 0) {
    text(doc, 'Envío', 4, y, 9);
    text(doc, formatPrice(order.shippingCost), 76, y, 9, INK, false, 'right'); y += 5;
  }
  if (order.discountAmount > 0) {
    text(doc, 'Descuento', 4, y, 9);
    text(doc, `- ${formatPrice(order.discountAmount)}`, 76, y, 9, INK, false, 'right'); y += 5;
  }
  text(doc, 'TOTAL', 4, y + 1, 12, INK, true);
  text(doc, formatPrice(order.total), 76, y + 1, 12, INK, true, 'right'); y += 7;
  if (order.paymentMethod) { text(doc, `Pago: ${order.paymentMethod}`, 4, y, 8.5); y += 5; }
  if (order.status === 'CANCELADO') { text(doc, 'PEDIDO CANCELADO', 40, y + 1, 11, INK, true, 'center'); y += 6; }
  text(doc, 'Gracias por su compra', 40, y + 3, 9, INK, true, 'center');
  text(doc, 'No es factura electrónica de venta', 40, y + 8, 7.5, INK, false, 'center');
  return { doc, filename: `tirilla-${orderRef(order)}.pdf` };
}

/** Remisión para el despacho: sin precios y con espacio para firmar el recibido. */
export async function buildDeliveryNote(order: Order): Promise<PdfDocument> {
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const width = doc.internal.pageSize.getWidth();
  let y = header(doc, await loadLogo(), 'Remisión de entrega', [`Pedido ${orderRef(order)}`, `Fecha: ${order.date}`]);
  y = customerBlock(doc, order, y);
  y = table(
    doc,
    [{ title: 'Producto', width: width - M * 2 - 40 }, { title: 'Cantidad', width: 22, align: 'right' }, { title: 'Revisado', width: 18, align: 'right' }],
    order.items.map(i => [i.name, String(i.qty), '[   ]']),
    y,
  );
  if (y > 215) { doc.addPage(); y = M; }
  cancelledStamp(doc, order, M, y + 6);
  y += 30;
  doc.setDrawColor(...INK);
  doc.line(M, y, M + 75, y);
  doc.line(width - M - 75, y, width - M, y);
  text(doc, 'Entregado por', M, y + 5, 9, MUTED);
  text(doc, 'Recibido por (nombre y documento)', width - M - 75, y + 5, 9, MUTED);
  footer(doc, LEGAL);
  return { doc, filename: `remision-${orderRef(order)}.pdf` };
}

export interface ReportSpec {
  title: string;
  subtitle: string;
  filename: string;
  summary: [string, string][];
  columns: Column[];
  rows: string[][];
}

/** Reporte genérico en carta horizontal: resumen + tabla (ancho útil 247 mm). */
export async function buildReport(spec: ReportSpec): Promise<PdfDocument> {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'landscape' });
  const width = doc.internal.pageSize.getWidth();
  let y = header(doc, await loadLogo(), spec.title, [spec.subtitle, `Generado: ${new Date().toLocaleString('es-CO')}`]);
  const card = (width - M * 2 - (spec.summary.length - 1) * 4) / spec.summary.length;
  spec.summary.forEach(([name, value], i) => {
    const x = M + i * (card + 4);
    doc.setFillColor(...SOFT);
    doc.rect(x, y, card, 18, 'F');
    text(doc, name.toUpperCase(), x + 4, y + 6, 8, MUTED, true);
    text(doc, value, x + 4, y + 14, 14, NAVY, true);
  });
  table(doc, spec.columns, spec.rows, y + 24);
  footer(doc, `${BUSINESS.name} · Uso interno`);
  return { doc, filename: spec.filename };
}

export function salesReport(orders: Order[], period: string) {
  const valid = orders.filter(o => o.status !== 'CANCELADO');
  const total = valid.reduce((s, o) => s + o.total, 0);
  return buildReport({
    title: 'Reporte de ventas',
    subtitle: period,
    filename: 'reporte-ventas.pdf',
    summary: [
      ['Ventas (sin cancelados)', formatPrice(total)],
      ['Pedidos', String(valid.length)],
      ['Promedio por pedido', formatPrice(valid.length ? total / valid.length : 0)],
      ['Cancelados', String(orders.length - valid.length)],
    ],
    columns: [
      { title: 'Fecha', width: 26 }, { title: 'Pedido', width: 30 }, { title: 'Cliente', width: 66 }, { title: 'Ciudad', width: 38 },
      { title: 'Pago', width: 30 }, { title: 'Estado', width: 27 }, { title: 'Total', width: 30, align: 'right' },
    ],
    rows: [...orders].sort((a, b) => a.date.localeCompare(b.date)).map(o =>
      [o.date, orderRef(o), o.customerName, o.city, o.paymentMethod, ORDER_STATUS_LABELS[o.status], formatPrice(o.total)]),
  });
}
