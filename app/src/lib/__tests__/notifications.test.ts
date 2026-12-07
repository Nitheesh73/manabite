import { notificationActorId, notificationRoute, notificationText, parseSettings } from '../notifications';

test('routes by type, ignoring malformed payloads', () => {
  expect(notificationRoute({ type: 'poll', payload: { poll_id: 'p1' } })).toBe('/poll/p1');
  expect(notificationRoute({ type: 'poll_result', payload: {} })).toBeNull();
  expect(notificationRoute({ type: 'recommendation', payload: { group_restaurant_id: 'r1' } })).toBe('/restaurant/r1');
  expect(notificationRoute({ type: 'mention', payload: [] })).toBe('/(tabs)/chat');
  expect(notificationRoute({ type: 'moderation', payload: {} })).toBeNull();
});
test('text uses actor and winner', () => {
  expect(notificationText({ type: 'poll', payload: { title: 'Dinner?' } }, 'Ravi')).toEqual({ emoji: '🗳️', title: 'Ravi started a poll', body: 'Dinner?' });
  expect(notificationText({ type: 'poll_result', payload: { winner: 'Biryani' } }).title).toBe('Poll result: Biryani');
  expect(notificationText({ type: 'poll_result', payload: { winner: null } }).title).toBe('Poll closed');
});
test('actor id falls back across payload keys', () => {
  expect(notificationActorId({ payload: { sender_id: 's' } })).toBe('s');
  expect(notificationActorId({ payload: { user_id: 'u' } })).toBe('u');
  expect(notificationActorId({ payload: {} })).toBeNull();
});
test('parseSettings defaults, validates quiet hours', () => {
  expect(parseSettings(null).polls).toBe(true);
  expect(parseSettings({ polls: false, show_previews: 'yes' })).toMatchObject({ polls: false, show_previews: false });
  expect(parseSettings({ quiet_hours: { start: '22:00', end: '07:00', tz: 'America/Chicago' } }).quiet_hours).toEqual({ start: '22:00', end: '07:00', tz: 'America/Chicago' });
  expect(parseSettings({ quiet_hours: { start: '25:00', end: '07:00' } }).quiet_hours).toBeNull();
});
