import { columnsFor, sizeClassFor } from '../responsive';

describe('responsive', () => {
  it('classifies common screens', () => {
    expect(sizeClassFor(390)).toBe('compact');   // phone
    expect(sizeClassFor(540)).toBe('compact');   // Duo, one screen
    expect(sizeClassFor(673)).toBe('medium');    // fold, open
    expect(sizeClassFor(844)).toBe('medium');    // phone landscape
    expect(sizeClassFor(820)).toBe('medium');    // tablet portrait
    expect(sizeClassFor(1180)).toBe('expanded'); // tablet landscape
    expect(sizeClassFor(1440)).toBe('expanded'); // laptop
  });
  it('fits cards of at least 320px', () => {
    expect(columnsFor(358)).toBe(1);
    expect(columnsFor(700)).toBe(2);
    expect(columnsFor(1100)).toBe(3);
    expect(columnsFor(2000)).toBe(3);
  });
});
