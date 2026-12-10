import { absSquare, bombOdds, canPlay, dashLegal, dashMovable, eventLine, GAMES, isSafeSquare, masalaFace, sortMasalaHand, trackCell } from '../games';

describe('Dosa Dash board', () => {
  it('lays 28 distinct squares round the 8x8 border with each start on a corner', () => {
    const cells = Array.from({ length: 28 }, (_, a) => trackCell(a));
    expect(new Set(cells.map((c) => `${c.row},${c.col}`)).size).toBe(28);
    cells.forEach((c) => expect(c.row === 0 || c.row === 7 || c.col === 0 || c.col === 7).toBe(true));
    expect([0, 7, 14, 21].map((a) => trackCell(a))).toEqual([{ row: 0, col: 0 }, { row: 0, col: 7 }, { row: 7, col: 7 }, { row: 7, col: 0 }]);
    expect(trackCell(28)).toEqual(trackCell(0));
  });
  it('matches the server rules for moves and safe squares', () => {
    expect(absSquare(2, 20)).toBe(6);
    expect(isSafeSquare(14)).toBe(true);
    expect(dashLegal(-1, 6)).toBe(true);
    expect(dashLegal(-1, 5)).toBe(false);
    expect(dashLegal(25, 3)).toBe(true);
    expect(dashLegal(25, 4)).toBe(false);
    expect(dashLegal(28, 1)).toBe(false);
    expect(dashMovable({ rolled: true, dice: 6, tokens: [[-1, 28]] }, 0)).toEqual([0]);
    expect(dashMovable({ rolled: false, dice: 6, tokens: [[-1, 3]] }, 0)).toEqual([]);
  });
});

describe('Masala Match', () => {
  it('plays on colour, number or wild', () => {
    expect(canPlay('R5', 'G5', 'G')).toBe(true);
    expect(canPlay('R5', 'G4', 'G')).toBe(false);
    expect(canPlay('GS', 'RS', 'R')).toBe(true);
    expect(canPlay('W4', 'R1', 'R')).toBe(true);
    expect(canPlay('P2', 'W', 'P')).toBe(true);
    expect(canPlay('R2', 'W', 'P')).toBe(false);
  });
  it('names every card and sorts a hand by spice, wilds last', () => {
    expect(masalaFace('YD').name).toBe('Extra serving Mango');
    expect(masalaFace('W4').big).toBe('+4');
    expect(sortMasalaHand(['W', 'G3', 'R9', 'RS', 'R1'])).toEqual(['R1', 'R9', 'RS', 'G3', 'W']);
  });
});

describe('Chili Bomb odds and table talk', () => {
  it('estimates bomb odds from players still in', () => {
    expect(bombOdds({ alive: [true, true, false], deck: 10 })).toBeCloseTo(0.1);
    expect(bombOdds({ alive: [true], deck: 10 })).toBe(0);
  });
  it('has a line for every event the server sends', () => {
    const name = (s?: number) => (s == null ? '?' : `P${s}`);
    const cases: [string, object][] = [
      ['masala', { ev: 'play', seat: 0, card: 'W4', color: 'R', victim: 1 }], ['masala', { ev: 'draw_pass', seat: 1 }],
      ['chili', { ev: 'boom', seat: 0 }], ['chili', { ev: 'play', seat: 0, card: 'T', victim: 1 }], ['chili', { ev: 'defuse', seat: 2 }],
      ['dash', { ev: 'capture', seat: 0, dice: 3, victims: [1] }], ['dash', { ev: 'three_sixes', seat: 0, dice: 6 }], ['dash', { ev: 'win', seat: 1 }],
    ];
    for (const [k, e] of cases) expect(eventLine(k as never, e as never, name)).not.toBe('');
    expect(eventLine('chili', { ev: 'play', seat: 0, card: 'T', victim: 1 }, name)).toContain('P1');
    expect(GAMES.map((g) => g.kind)).toEqual(['masala', 'chili', 'dash']);
  });
});
