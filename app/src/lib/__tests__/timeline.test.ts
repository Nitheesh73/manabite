import { groupByMonth } from '../timeline';

test('groups newest-first by month', () => {
  const s = groupByMonth([{ id: 'a', visited_on: '2026-10-03' }, { id: 'b', visited_on: '2026-11-20' }, { id: 'c', visited_on: '2026-10-28' }]);
  expect(s.map((x) => x.title)).toEqual(['November 2026', 'October 2026']);
  expect(s[1]!.data.map((v) => v.id)).toEqual(['c', 'a']);
});
test('empty input', () => expect(groupByMonth([])).toEqual([]));
