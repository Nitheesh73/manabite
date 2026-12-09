import { monogram, siteHost } from '../monogram';

test('monogram', () => {
  expect(monogram('Paradise Biryani')).toBe('PB');
  expect(monogram('Bawarchi')).toBe('B');
  expect(monogram('The Chai Shop')).toBe('CS');
  expect(monogram("Amma's Kitchen")).toBe('A');
  expect(monogram('Kitchen')).toBe('K');
  expect(monogram('')).toBe('?');
  expect(monogram('hyderabad waala house')).toBe('HW');
});

test('siteHost', () => {
  expect(siteHost('https://www.paradisebiryani.com/menu')).toBe('paradisebiryani.com');
  expect(siteHost('http://shop.example.com')).toBe('shop.example.com');
  expect(siteHost('ftp://x')).toBeNull();
  expect(siteHost(null)).toBeNull();
});
