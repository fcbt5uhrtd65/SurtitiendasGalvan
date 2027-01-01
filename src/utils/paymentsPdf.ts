import { jsPDF } from 'jspdf';
import { formatPrice } from '../data/products';
import type { PaymentRow } from '../services/sales.service';
import { footer, header, loadLogo, table, text, type PdfDocument } from './salesPdf';

export async function buildPaymentsReport(rows: PaymentRow[]): Promise<PdfDocument> {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'landscape' });
  const approved = rows.filter(r => r.status === 'APPROVED').reduce((sum, r) => sum + r.amount, 0);
  let y = header(doc, await loadLogo(), 'Reporte de pagos', [
    new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }),
    `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`,
  ]);
  y = table(doc, [
    { title: 'Pedido', width: 28 }, { title: 'Cliente', width: 50 }, { title: 'Proveedor', width: 34 },
    { title: 'Referencia', width: 55 }, { title: 'Estado', width: 24 }, { title: 'Fecha', width: 32 },
    { title: 'Monto', width: 24, align: 'right' },
  ], rows.map(r => [
    r.order_number, r.customer, r.provider, r.reference, r.status_label,
    new Date(r.date).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }), formatPrice(r.amount),
  ]), y);
  if (y > doc.internal.pageSize.getHeight() - 24) { doc.addPage(); y = 20; }
  text(doc, `Total aprobado: ${formatPrice(approved)}`, doc.internal.pageSize.getWidth() - 16, y + 2, 12, undefined, true, 'right');
  footer(doc, 'Documento interno.');
  return { doc, filename: 'pagos.pdf' };
}
