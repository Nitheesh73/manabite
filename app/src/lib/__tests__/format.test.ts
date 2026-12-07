import { formatDate, formatMoney, greetingKey, parseMoneyToCents, relativeTime, todayISO } from '../format';
import { dishSchema, inviteCodeSchema, restaurantSchema, usernameSchema } from '../validation';
import { extractMentions } from '../mentions';
import { backoffMs } from '../../features/chat/outbox';

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() } }), { virtual: true });

test('money', () => {
  expect(formatMoney(1699, 'USD', 'en-US')).toBe('$16.99');
  expect(formatMoney(2000, 'USD', 'en-US')).toBe('$20');
  expect(parseMoneyToCents('$12.5')).toBe(1250);
  expect(parseMoneyToCents('')).toBeNull();
  expect(parseMoneyToCents('99999999')).toBeNull();
});

test('date-only values never shift a day across time zones', () => {
  expect(formatDate('2026-12-07', undefined, 'en-US')).toBe('Dec 7, 2026');
  expect(todayISO(new Date(2026, 0, 5))).toBe('2026-01-05');
});

test('relativeTime and greeting', () => {
  const now = Date.parse('2026-12-07T12:00:00Z');
  expect(relativeTime('2026-12-07T11:59:50Z', now)).toBe('just now');
  expect(relativeTime('2026-12-07T11:30:00Z', now)).toBe('30m');
  expect(relativeTime('2026-12-05T12:00:00Z', now)).toBe('2d');
  expect(greetingKey(9)).toBe('morning');
  expect(greetingKey(14)).toBe('afternoon');
  expect(greetingKey(20)).toBe('evening');
});

test('validation schemas', () => {
  const city = '3f1c7c2a-1d2b-4c3d-9e4f-5a6b7c8d9e0f';
  expect(restaurantSchema.safeParse({ name: 'Bawarchi', city_id: city, country_code: 'US' }).success).toBe(true);
  expect(restaurantSchema.safeParse({ name: ' ', city_id: city, country_code: 'US' }).success).toBe(false);
  expect(restaurantSchema.safeParse({ name: 'X', city_id: city, country_code: 'US', website: 'javascript:alert(1)' }).success).toBe(false);
  expect(dishSchema.safeParse({ name: 'Gongura Mutton', price: '18.99', currency: 'USD', is_must_try: true, reminds_of_home: true }).success).toBe(true);
  expect(dishSchema.safeParse({ name: 'X', price: '18.999', currency: 'USD', is_must_try: false, reminds_of_home: false }).success).toBe(false);
  expect(usernameSchema.safeParse('ravi_k').success).toBe(true);
  expect(usernameSchema.safeParse('r a').success).toBe(false);
  expect(inviteCodeSchema.parse('abcd-efgh-23')).toBe('ABCDEFGH23');
  expect(inviteCodeSchema.safeParse('short').success).toBe(false);
});

test('mentions match usernames and display names only', () => {
  const members = [{ user_id: 'u1', username: 'ravi', display_name: 'Ravi K' }, { user_id: 'u2', username: 'sravani', display_name: null }, { user_id: 'u3', username: 'kiran', display_name: null }];
  expect(extractMentions('@Ravi and @sravani, biryani tonight?', members).sort()).toEqual(['u1', 'u2']);
  expect(extractMentions('@ravik', members)).toEqual(['u1']);
  expect(extractMentions('email kiran@example.com', members)).toEqual([]);
});

test('chat retry backoff is exponential and capped', () => {
  expect([0, 1, 2, 3].map(backoffMs)).toEqual([1000, 2000, 4000, 8000]);
  expect(backoffMs(10)).toBe(30000);
});
