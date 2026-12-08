import { filterContacts, normalizePhone, smsUrl, toInviteContacts } from '../contacts';

test('normalizes phone numbers', () => {
  expect(normalizePhone('(214) 555-0182')).toBe('+12145550182');
  expect(normalizePhone('+91 98765 43210')).toBe('+919876543210');
  expect(normalizePhone('1-214-555-0182')).toBe('+12145550182');
  expect(normalizePhone('12')).toBeNull();
  expect(normalizePhone(null)).toBeNull();
});
test('keeps one row per person with a valid number, sorted, skipping nameless or numberless', () => {
  const list = toInviteContacts([
    { id: '1', name: 'Zed', phoneNumbers: [{ number: 'abc' }, { number: '2145550182' }] },
    { id: '2', name: 'Amar', phoneNumbers: [{ number: '+919876543210' }] },
    { id: '3', name: 'No Phone', phoneNumbers: [] },
    { id: '4', name: '  ', phoneNumbers: [{ number: '2145550199' }] },
  ]);
  expect(list.map((c) => c.name)).toEqual(['Amar', 'Zed']);
  expect(list[1]!.phone).toBe('+12145550182');
});
test('filters by name or digits and builds sms links', () => {
  const list = toInviteContacts([{ id: '1', name: 'Amar', phoneNumbers: [{ number: '2145550182' }] }, { id: '2', name: 'Bhanu', phoneNumbers: [{ number: '9725550100' }] }]);
  expect(filterContacts(list, 'bha').map((c) => c.name)).toEqual(['Bhanu']);
  expect(filterContacts(list, '214').map((c) => c.name)).toEqual(['Amar']);
  expect(filterContacts(list, '')).toHaveLength(2);
  expect(smsUrl('+12145550182', 'Join us & eat')).toBe('sms:+12145550182?body=Join%20us%20%26%20eat');
  expect(smsUrl('+1', 'x', 'ios')).toContain('&body=');
});
