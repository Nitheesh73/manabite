import { extractMapsShare, readMapsText, resolveShortLink } from '../mapsLink';

const share = 'Paradise Biryani Pointe\n123 Main St, Irving, TX 75038\nhttps://maps.app.goo.gl/AbC123xyz';

test('extracts url and name hint from Google share text', () => {
  expect(extractMapsShare(share)).toEqual({ url: 'https://maps.app.goo.gl/AbC123xyz', hintName: 'Paradise Biryani Pointe' });
  expect(extractMapsShare('https://maps.apple.com/?ll=32.9,-96.9&q=Dosa%20Hub')).toEqual({ url: 'https://maps.apple.com/?ll=32.9,-96.9&q=Dosa%20Hub', hintName: undefined });
  expect(extractMapsShare('check https://example.com/x')).toBeNull();
  expect(extractMapsShare('no link here')).toBeNull();
});

test('short link is resolved to the long url for coordinates; share name is the fallback', async () => {
  const fetchFn = jest.fn(async () => ({ url: 'https://www.google.com/maps/place/Paradise+Biryani+Pointe/@32.9101,-96.9612,17z/data=x' })) as unknown as typeof fetch;
  const r = await readMapsText(share, fetchFn);
  expect(r).toMatchObject({ name: 'Paradise Biryani Pointe', lat: 32.9101, lng: -96.9612, url: 'https://maps.app.goo.gl/AbC123xyz' });
});

test('offline short link still yields the name from share text', async () => {
  const fetchFn = jest.fn(async () => { throw new Error('Network request failed'); }) as unknown as typeof fetch;
  const r = await readMapsText(share, fetchFn);
  expect(r).toMatchObject({ name: 'Paradise Biryani Pointe', url: 'https://maps.app.goo.gl/AbC123xyz' });
  expect(r?.lat).toBeUndefined();
});

test('only google short-link hosts over https are fetched', async () => {
  const fetchFn = jest.fn() as unknown as typeof fetch;
  expect(await resolveShortLink('https://evil.example/x', fetchFn)).toBeNull();
  expect(await resolveShortLink('http://maps.app.goo.gl/x', fetchFn)).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});
