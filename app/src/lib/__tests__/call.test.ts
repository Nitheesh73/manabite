import { callUrl } from '../call';
test('room is stable per group and has no dashes', () => {
  expect(callUrl('aaaa-bbbb')).toBe('https://meet.jit.si/ManaBite-aaaabbbb');
  expect(callUrl('x')).toBe(callUrl('x'));
});
