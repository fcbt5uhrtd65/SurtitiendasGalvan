const UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function below1000(n: number): string {
  if (n === 100) return 'cien';
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds) parts.push(HUNDREDS[hundreds]);
  if (rest < 30) {
    if (rest) parts.push(UNITS[rest]);
  } else {
    const unit = rest % 10;
    parts.push(unit ? `${TENS[Math.floor(rest / 10)]} y ${UNITS[unit]}` : TENS[Math.floor(rest / 10)]);
  }
  return parts.join(' ');
}

const apocope = (words: string) => words.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');

function integerToWords(n: number): string {
  if (n === 0) return 'cero';
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  const parts: string[] = [];

  if (millions) {
    parts.push(millions === 1 ? 'un millón' : `${apocope(integerToWords(millions))} millones`);
  }
  if (thousands) {
    parts.push(thousands === 1 ? 'mil' : `${apocope(below1000(thousands))} mil`);
  }
  if (rest) parts.push(below1000(rest));
  return parts.join(' ');
}

/** Convierte un monto en pesos a letras: 350000 → "trescientos cincuenta mil pesos M/CTE". */
export function pesosToWords(amount: number): string {
  const value = Math.floor(Math.abs(amount));
  const words = integerToWords(value);
  const connector = value !== 0 && value % 1_000_000 === 0 && value >= 1_000_000 ? ' de' : '';
  return `${words}${connector} pesos M/CTE`;
}
