import { jsPDF } from 'jspdf';
import type { EmergencyContact } from '../services/emergency.service';
import { footer, header, loadLogo, table, type PdfDocument } from './salesPdf';

export async function buildEmergencyList(rows: EmergencyContact[]): Promise<PdfDocument> {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'landscape' });
  const y = header(doc, await loadLogo(), 'Contactos de emergencia', [
    new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }),
    `${rows.length} ${rows.length === 1 ? 'persona' : 'personas'}`,
  ]);
  table(doc, [
    { title: 'Empleado', width: 52 }, { title: 'Área / sede', width: 42 }, { title: 'EPS / ARL', width: 38 },
    { title: 'Contacto', width: 48 }, { title: 'Parentesco', width: 25 }, { title: 'Teléfonos', width: 42 },
  ], rows.map(r => [
    [r.name, r.phone].filter(Boolean).join('\n'),
    [r.area, r.sede].filter(Boolean).join('\n'),
    [r.eps, r.arl].filter(Boolean).join('\n'),
    r.contact_name || 'SIN CONTACTO',
    r.contact_relationship,
    [r.contact_phone, r.contact_phone_alt].filter(Boolean).join('\n'),
  ]), y);
  footer(doc, 'Documento confidencial. Usar solo para atender emergencias.');
  return { doc, filename: 'contactos-de-emergencia.pdf' };
}
