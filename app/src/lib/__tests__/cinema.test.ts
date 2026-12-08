import { CINEMA_LINES, cinemaLine } from '../cinemaLines';

test('every kind has lines and each is a short single line', () => {
  for (const [kind, lines] of Object.entries(CINEMA_LINES)) {
    expect(lines.length).toBeGreaterThanOrEqual(3);
    for (const l of lines) { expect(l.length).toBeLessThanOrEqual(60); expect(l).not.toContain('\n'); expect(kind).toBeTruthy(); }
  }
});
test('seeded pick is stable and in range', () => {
  expect(cinemaLine('loading', 7)).toBe(cinemaLine('loading', 7));
  expect(CINEMA_LINES.success).toContain(cinemaLine('success', 123456));
});
