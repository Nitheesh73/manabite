import { mealSlot, mealTagline } from '../mealTime';

describe('mealTime', () => {
  it('follows the clock', () => {
    expect(mealSlot(7)).toBe('tiffin');
    expect(mealSlot(10, 59)).toBe('tiffin');
    expect(mealSlot(13)).toBe('lunch');
    expect(mealSlot(15, 45)).toBe('chai');
    expect(mealSlot(17)).toBe('chai');
    expect(mealSlot(20)).toBe('dinner');
    expect(mealSlot(23)).toBe('lateNight');
    expect(mealSlot(2)).toBe('lateNight');
  });
  it('ends with the slot emoji and stays short', () => {
    expect(mealTagline(new Date(2026, 11, 8, 13, 0))).toMatch(/🍛$/);
    expect(mealTagline(new Date(2026, 11, 8, 16, 0))).toMatch(/☕$/);
    for (let d = 1; d <= 5; d++) for (const h of [7, 13, 16, 20, 23]) expect(mealTagline(new Date(2026, 11, d, h)).length).toBeLessThanOrEqual(26);
  });
  it('is stable within a slot', () => {
    expect(mealTagline(new Date(2026, 11, 8, 16, 0))).toBe(mealTagline(new Date(2026, 11, 8, 18, 0)));
  });
});
