// Parámetros tributarios de la carta de no retención (renta de trabajo, art. 383 E.T.).
// Actualizar cada año con la nueva UVT.
export const UVT_YEAR = 2026;
export const UVT = 52_374;
export const UVT_RESOLUTION = '000238 de 2025';

/** Primer rango del art. 383 E.T.: 0 a 95 UVT mensuales, con tarifa de retención del 0%. */
export const MONTHLY_ZERO_RATE_LIMIT = 95 * UVT;
