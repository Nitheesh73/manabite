import { drainQueue, isNetworkError } from '../reviewQueue';

test('detects network errors', () => {
  expect(isNetworkError({ message: 'Network request failed' })).toBe(true);
  expect(isNetworkError({ message: 'TypeError: Failed to fetch' })).toBe(true);
  expect(isNetworkError({ code: '42501', message: 'denied' })).toBe(false);
  expect(isNetworkError(null)).toBe(false);
});

test('drain: success and permanent failure are removed, network failure keeps the rest in order', async () => {
  const items = [{ key: 'a' }, { key: 'b' }, { key: 'c' }, { key: 'd' }];
  const submit = jest.fn(async (i: { key: string }) => {
    if (i.key === 'b') throw { code: '42501', message: 'not a member' };
    if (i.key === 'c') throw new Error('Network request failed');
  });
  const r = await drainQueue(items, submit);
  expect(r.done).toEqual(['a']);
  expect(r.dropped).toEqual(['b']);
  expect(r.remaining.map((x) => x.key)).toEqual(['c', 'd']);
  expect(submit).toHaveBeenCalledTimes(3);
});
