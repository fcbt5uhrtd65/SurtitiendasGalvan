import { jsPDF } from 'jspdf';
import { footer, header, loadLogo, table, type PdfDocument } from './salesPdf';

export async function buildCalendarList(title: string, rows: [string, string, string, string][]): Promise<PdfDocument> {
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const y = header(doc, await loadLogo(), 'Calendario del equipo', [title, `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`]);
  table(doc, [
    { title: 'Fecha', width: 30 }, { title: 'Novedad', width: 45 }, { title: 'Persona', width: 69 }, { title: 'Área', width: 39 },
  ], rows, y);
  footer(doc, 'Documento interno y confidencial.');
  return { doc, filename: `calendario-${title.toLowerCase().replace(/\s+/g, '-')}.pdf` };
}
