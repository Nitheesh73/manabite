export const phoneSchemaMessage = 'Enter a mobile number with country code, like +1 214 555 0134';

/** Turns what people type into E.164 (+15551234567). US numbers may skip the +1. Returns null if it can't be a phone number. */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, '');
  let e164: string;
  if (trimmed.startsWith('+')) e164 = `+${digits}`;
  else if (trimmed.startsWith('00')) e164 = `+${digits.slice(2)}`;
  else if (digits.length === 10) e164 = `+1${digits}`;
  else if (digits.length === 11 && digits.startsWith('1')) e164 = `+${digits}`;
  else return null;
  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
}

/** Pretty form for showing a stored number (Auth keeps it without the +). */
export function formatPhone(stored: string | null | undefined): string {
  if (!stored) return '';
  const d = stored.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('1')) return `+1 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`;
  return `+${d}`;
}
