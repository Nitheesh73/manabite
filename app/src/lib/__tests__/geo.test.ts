import { directionsUrl, formatDistance, haversineKm, nearestCity, parseMapsLink } from '../geo';

const dallas = { latitude: 32.7767, longitude: -96.797 };
const irving = { latitude: 32.814, longitude: -96.9489 };

test('haversine and miles formatting', () => {
  const km = haversineKm(dallas, irving);
  expect(km).toBeGreaterThan(14);
  expect(km).toBeLessThan(16);
  expect(formatDistance(km, 'mi')).toMatch(/^9\.\d mi$/);
  expect(formatDistance(0.05, 'mi')).toBe('< 0.1 mi');
  expect(formatDistance(42, 'km')).toBe('42 km');
});

test('nearestCity respects max distance and skips missing coordinates', () => {
  const cities = [{ name: 'Irving', lat: 32.814, lng: -96.9489 }, { name: 'Nowhere', lat: null, lng: null }, { name: 'Austin', lat: 30.2672, lng: -97.7431 }];
  expect(nearestCity(dallas, cities)?.city.name).toBe('Irving');
  expect(nearestCity({ latitude: 0, longitude: 0 }, cities)).toBeNull();
});

test('directionsUrl builds keyless deep links', () => {
  expect(directionsUrl({ name: 'Bawarchi', lat: 1.5, lng: 2.5 }, 'google')).toBe('https://www.google.com/maps/dir/?api=1&destination=1.5,2.5');
  expect(directionsUrl({ name: 'Bawarchi', address: 'Irving, TX' }, 'apple')).toBe('https://maps.apple.com/?q=Bawarchi%2C%20Irving%2C%20TX');
});

describe('parseMapsLink', () => {
  test('google place link with coordinates', () => {
    const r = parseMapsLink('https://www.google.com/maps/place/Paradise+Biryani+Pointe/@32.9101,-96.9612,17z/data=x');
    expect(r).toMatchObject({ name: 'Paradise Biryani Pointe', lat: 32.9101, lng: -96.9612 });
  });
  test('apple maps link with ll and q', () => {
    expect(parseMapsLink('https://maps.apple.com/?ll=40.7128,-74.006&q=Dosa%20Hut')).toMatchObject({ name: 'Dosa Hut', lat: 40.7128, lng: -74.006 });
  });
  test('short links are accepted without network access', () => {
    expect(parseMapsLink('https://maps.app.goo.gl/abc123')).toEqual({ url: 'https://maps.app.goo.gl/abc123' });
  });
  test('rejects non-maps hosts and junk', () => {
    expect(parseMapsLink('https://evil.example/maps/place/x/@1.0,2.0')).toBeNull();
    expect(parseMapsLink('https://google.com.evil.example/maps')).toBeNull();
    expect(parseMapsLink('not a url')).toBeNull();
  });
});
