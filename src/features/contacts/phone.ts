/**
 * Telefones vêm de `profiles.phone` (formato do banco: `^\+?[0-9]{10,15}$`).
 * Sem "+", o número é nacional (DDD + número) e recebe o código do Brasil (55).
 */
export function toE164Digits(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (raw.trim().startsWith("+")) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

export function formatPhoneBR(raw: string) {
  const e164 = toE164Digits(raw);
  if (!e164.startsWith("55") || (e164.length !== 12 && e164.length !== 13)) return `+${e164}`;
  const local = e164.slice(2);
  const ddd = local.slice(0, 2);
  const rest = local.slice(2);
  const cut = rest.length === 9 ? 5 : 4;
  return `(${ddd}) ${rest.slice(0, cut)}-${rest.slice(cut)}`;
}

export function whatsappLink(raw: string, message?: string) {
  const base = `https://wa.me/${toE164Digits(raw)}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function telLink(raw: string) {
  return `tel:+${toE164Digits(raw)}`;
}
