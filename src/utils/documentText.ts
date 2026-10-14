import type { PaymentAccount } from '../services/accounting.service';
import { pesosToWords } from './numberToWords';
import { MONTHLY_ZERO_RATE_LIMIT, UVT, UVT_RESOLUTION, UVT_YEAR } from './retention';

/** Contenido textual de la cuenta de cobro, compartido por el PDF y el Word. */

export const COMPANY = 'Surtitiendas Galván';

export const formatCOP = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

export const formatCOPCompact = (n: number) => formatCOP(n).replace(/\s/g, '');

export const formatLongDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });

export const shortDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

export const accountNumber = (account: PaymentAccount) => String(account.consecutive).padStart(3, '0');

export const documentFileName = (account: PaymentAccount, extension: 'pdf' | 'docx') =>
  `cuenta-de-cobro-${accountNumber(account)}.${extension}`;

export function personLines(parts: (string | undefined)[]) {
  return parts.filter((p): p is string => !!p && p.trim() !== '');
}

export function contractorLines(account: PaymentAccount) {
  const docLine = `C.C. ${account.contractorDocument}${account.contractorDocumentCity ? ` de ${account.contractorDocumentCity}` : ''}`;
  return personLines([docLine, account.contractorAddress, account.contractorCity]);
}

export function clientLines(account: PaymentAccount) {
  const rep = account.clientLegalRep
    ? [`Rep. legal: ${account.clientLegalRep}`, account.clientLegalRepDocument ? `C.C. ${account.clientLegalRepDocument}` : '']
    : [];
  return personLines([
    account.clientBranch,
    account.clientDocument ? `NIT ${account.clientDocument}` : '',
    account.clientAddress,
    account.clientCity,
    ...rep,
  ]);
}

export function conceptDetails(account: PaymentAccount) {
  return personLines([
    account.contractReference ? `Contrato: ${account.contractReference}.` : '',
    account.periodStart && account.periodEnd ? `Periodo: ${formatLongDate(account.periodStart)} al ${formatLongDate(account.periodEnd)}.` : '',
    account.supervisor ? `Interventor: ${account.supervisor}.` : '',
    account.requisitionNumber
      ? `Requisición: No. ${account.requisitionNumber}${account.requisitionDate ? ` · Fecha: ${formatLongDate(account.requisitionDate)}` : ''}.`
      : '',
  ]);
}

export const amountInWords = (account: PaymentAccount) => pesosToWords(account.amount).toUpperCase();

export const totalLabel = (account: PaymentAccount) => `${formatCOPCompact(account.amount)} COP`;

export function totalsLine(account: PaymentAccount) {
  const retention = account.noWithholdingLetter ? 'No aplica (ver certificado bajo juramento anexo)' : 'Según aplique';
  return `Subtotal: ${totalLabel(account)} · IVA: ${account.vatNote || 'No aplica'} · Retenciones: ${retention}.`;
}

export const hasPaymentInfo = (account: PaymentAccount) => !!(account.bankName || account.accountNumber || account.accountHolder);

export const DECLARATION = 'Declaración: los servicios relacionados fueron prestados conforme a lo acordado. El prestador manifiesta que no es responsable de IVA, de acuerdo con la información contractual. Documento expedido para fines administrativos, contables y de pago.';
export const DISCLAIMER = 'Esta cuenta de cobro no constituye factura de venta. Se adjunta soporte de seguridad social cuando corresponda.';

/** Certificado bajo juramento. Los textos en **negrita** van entre doble asterisco. */
export function letterContent(account: PaymentAccount) {
  const clientName = (account.clientName || COMPANY).toUpperCase();
  const monthly = account.monthlyValue ?? account.amount;
  const objectText = account.contractObject || 'los servicios descritos en la cuenta de cobro';
  const city = account.contractorCity.split(',')[0].trim() || 'Colombia';

  return {
    dateLine: `${city}, ${formatLongDate(account.issueDate)}`,
    clientName,
    clientNit: account.clientDocument ? `NIT. ${account.clientDocument}` : '',
    reference: 'REF: CERTIFICADO PARA EFECTOS DE RETENCIÓN EN LA FUENTE - LEY 1819 DE 2016 Y LEY 2277 DE 2022 - RENTAS DE TRABAJO.',
    title: 'CERTIFICADO BAJO LA GRAVEDAD DE JURAMENTO',
    signerName: account.contractorName.toUpperCase(),
    signerDocument: `C.C. ${account.contractorDocument}`,
    paragraphs: [
      `**${account.contractorName.toUpperCase()}**, identificado(a) con cédula de ciudadanía No. ${account.contractorDocument}, con el fin de dar cumplimiento a las disposiciones establecidas en la Ley 1819 de 2016 y en el parágrafo 2 del artículo 383 del Estatuto Tributario, manifiesto bajo la gravedad de juramento que:`,
      `Los ingresos que percibo de **${clientName}** en virtud del contrato de prestación de servicios suscrito entre las partes, cuyo objeto corresponde a **${objectText}**, corresponden a honorarios y compensación por servicios personales, y constituyen renta de trabajo en los términos del artículo 103 del Estatuto Tributario, sin que exista relación laboral, legal o reglamentaria entre las partes.`,
      'En consecuencia, la retención en la fuente aplicable a dichos pagos se rige por la tabla del artículo 383 del Estatuto Tributario, modificado por el artículo 8 de la Ley 2277 de 2022, y no por las tarifas de retención por honorarios u otros conceptos distintos previstas en los artículos 392 y siguientes del mismo Estatuto.',
      'El parágrafo 2 del artículo 383 dispone que la retención se practique por el sistema de “pagos mensualizados”, tomando el valor mensual del contrato, depurado de los aportes obligatorios a salud y pensión cuando a ello haya lugar, y ubicando dicho valor en la tabla de retención.',
      `El primer rango de esta tabla comprende las bases gravables de cero (0) a noventa y cinco (95) UVT mensuales, al cual corresponde una tarifa de retención del cero por ciento (0%); para el año ${UVT_YEAR}, con una UVT de **${formatCOPCompact(UVT)}** según la Resolución DIAN ${UVT_RESOLUTION}, dicho límite equivale a **${formatCOPCompact(MONTHLY_ZERO_RATE_LIMIT)}** mensuales.`,
      `Toda vez que el valor mensual que percibo de **EL CONTRATANTE**, equivalente a **${pesosToWords(monthly).toUpperCase()} (${formatCOPCompact(monthly)})**, no supera dicho umbral, la base gravable se ubica dentro del primer rango de la tabla del artículo 383, al cual corresponde tarifa cero.`,
      'En consecuencia, solicito a **EL CONTRATANTE** que no se practique retención en la fuente sobre los pagos derivados del contrato de prestación de servicios de la referencia, sin perjuicio de mi compromiso de informar cualquier variación en el valor mensual pactado que pudiera modificar esta base gravable.',
    ],
  };
}
