/** Client-side text normalising for local filters: lowercase, strip accents, collapse spaces. Telugu script is kept. */
export function normalizeForSearch(s: string | null | undefined): string {
  return (s ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim()
    .normalize('NFC');
}
