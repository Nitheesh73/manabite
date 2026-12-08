export interface RawContact { id?: string; name?: string | null; phoneNumbers?: { number?: string | null }[] | null }
export interface InviteContact { id: string; name: string; phone: string }

/** Keep digits and a leading +; return null when it cannot be a real phone number. */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const plus = raw.trim().startsWith('+');
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  if (plus) return `+${digits}`;
  if (digits.length === 10) return `+1${digits}`; // US numbers saved without a country code
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return digits;
}

/** People with a usable number, one row per person (first valid number), sorted by name. Nothing leaves the phone. */
export function toInviteContacts(raw: RawContact[]): InviteContact[] {
  const out: InviteContact[] = [];
  for (const c of raw) {
    const name = c.name?.trim();
    if (!name) continue;
    const phone = (c.phoneNumbers ?? []).map((p) => normalizePhone(p.number)).find(Boolean);
    if (phone) out.push({ id: c.id ?? `${name}-${phone}`, name, phone });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export const filterContacts = (list: InviteContact[], q: string) => {
  const t = q.trim().toLowerCase();
  return t ? list.filter((c) => c.name.toLowerCase().includes(t) || c.phone.includes(t.replace(/\D/g, '') || '\u0000')) : list;
};

export const smsUrl = (phone: string, body: string, platform: 'ios' | 'android' | 'web' = 'android') =>
  `sms:${phone}${platform === 'ios' ? '&' : '?'}body=${encodeURIComponent(body)}`;
