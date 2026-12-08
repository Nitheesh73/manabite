import { isGifMessage, normalizeGifs, searchGifs } from '../gif';

const sample = { result: true, data: { data: [{ id: 1, files: { sm: { gif: { url: 'https://static.klipy.com/a_sm.gif', width: 100, height: 80 } }, md: { gif: { url: 'https://static.klipy.com/a_md.gif', width: 200, height: 160 } } } }, { id: 2, files: {} }] } };

test('normalizes and skips entries with no usable file', () => {
  const g = normalizeGifs(sample);
  expect(g).toHaveLength(1);
  expect(g[0]).toMatchObject({ id: '1', preview: 'https://static.klipy.com/a_sm.gif', url: 'https://static.klipy.com/a_md.gif' });
});
test('tolerates junk', () => expect(normalizeGifs(null)).toEqual([]));
test('search uses trending for empty query and encodes the query', async () => {
  const f = jest.fn().mockResolvedValue({ ok: true, json: async () => sample });
  await searchGifs('', 1, f as never, 'KEY');
  expect(f.mock.calls[0][0]).toContain('/KEY/gifs/trending');
  await searchGifs('chai time', 2, f as never, 'KEY');
  expect(f.mock.calls[1][0]).toContain('/gifs/search');
  expect(f.mock.calls[1][0]).toContain('q=chai%20time');
});
test('errors without a key or on HTTP failure', async () => {
  await expect(searchGifs('x', 1, jest.fn() as never, '')).rejects.toThrow('not set up');
  await expect(searchGifs('x', 1, jest.fn().mockResolvedValue({ ok: false, status: 401 }) as never, 'K')).rejects.toThrow('401');
});
test('detects gif-only messages', () => {
  expect(isGifMessage('https://static.klipy.com/x/y.gif')).toBe(true);
  expect(isGifMessage('see https://static.klipy.com/x/y.gif')).toBe(false);
  expect(isGifMessage('https://evil.com/y.gif')).toBe(false);
});
