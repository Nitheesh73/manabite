import { formatPhone, normalizePhone } from '../phone';

test('normalizes US numbers with or without +1', () => {
  expect(normalizePhone('(214) 555-0134')).toBe('+12145550134');
  expect(normalizePhone('1 214 555 0134')).toBe('+12145550134');
  expect(normalizePhone('+1 214-555-0134')).toBe('+12145550134');
});
test('keeps other countries when a + or 00 is given', () => {
  expect(normalizePhone('+91 98765 43210')).toBe('+919876543210');
  expect(normalizePhone('0091 98765 43210')).toBe('+919876543210');
});
test('rejects things that are not phone numbers', () => {
  for (const bad of ['', 'abc', '12345', '+0123456789', '98765 43210 12', 'you@example.com']) expect(normalizePhone(bad)).toBeNull();
});
test('formats stored numbers', () => {
  expect(formatPhone('12145550134')).toBe('+1 (214) 555-0134');
  expect(formatPhone('919876543210')).toBe('+919876543210');
  expect(formatPhone(null)).toBe('');
});
