/** Fecha local en formato AAAA-MM-DD (toISOString usa UTC y de noche salta al día siguiente). */
export const localDate = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
