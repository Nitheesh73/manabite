import { osmMapHtml, safeJson } from '../osmMap';

test('safeJson cannot break out of a script tag', () => {
  const out = safeJson({ n: '</script><script>alert(1)</script>', s: '\u2028' });
  expect(out).not.toContain('</script>');
  expect(out).not.toContain('<');
  expect(JSON.parse(out).n).toBe('</script><script>alert(1)</script>');
});
test('html embeds points and no raw user markup', () => {
  const html = osmMapHtml([{ id: 'a', name: '</script><img src=x onerror=alert(1)>', lat: 32.9, lng: -96.9 }]);
  expect(html.match(/<\/script>/g)!.length).toBe(2); // only our own two script tags
  expect(html).toContain('tile.openstreetmap.org');
  expect(html).toContain('OpenStreetMap contributors');
});
