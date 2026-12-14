/**
 * CNPJ numérico ou alfanumérico (IN RFB nº 2.119/2022, alterada pela 2.229/2024).
 * Espelha o gatilho `store_private_normalize_cnpj` (DECISIONS, "CNPJ"); o banco continua sendo a barreira.
 */
const W1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const W2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

function checkDigit(chars: string, weights: number[]) {
  const sum = [...chars].reduce((acc, ch, i) => acc + (ch.charCodeAt(0) - 48) * weights[i], 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/** Forma canônica: sem máscara, maiúsculas. Não valida. */
export function normalizeCnpj(value: string) {
  return value.trim().replace(/[./-]/g, "").toUpperCase();
}

export function isValidCnpj(value: string) {
  const trimmed = value.trim();
  if (/[^\x21-\x7e]/.test(trimmed)) return false; // só ASCII imprimível, sem espaço interno (antes do upper)
  const c = normalizeCnpj(trimmed);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(c)) return false;
  if (/^(.)\1{13}$/.test(c)) return false;
  const d1 = checkDigit(c.slice(0, 12), W1);
  const d2 = checkDigit(c.slice(0, 12) + d1, W2);
  return c.endsWith(`${d1}${d2}`);
}
