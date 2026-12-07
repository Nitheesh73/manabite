import { en } from '../en';
import { te } from '../te';

type Tree = { [k: string]: unknown };
const leaves = (o: Tree, p = ''): [string, unknown][] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? leaves(v as Tree, `${p}${k}.`) : [[`${p}${k}`, v] as [string, unknown]]));
const placeholders = (v: unknown) => (typeof v === 'string' ? (v.match(/{{\w+}}/g) ?? []).sort().join() : '');

test('Telugu covers every English key and keeps placeholders', () => {
  const teMap = new Map(leaves(te));
  const missing = leaves(en).filter(([k]) => !teMap.has(k)).map(([k]) => k);
  expect(missing).toEqual([]);
  for (const [k, v] of leaves(en)) expect([k, placeholders(teMap.get(k))]).toEqual([k, placeholders(v)]);
});
test('Telugu has no keys English lacks', () => {
  const enKeys = new Set(leaves(en).map(([k]) => k));
  expect(leaves(te).map(([k]) => k).filter((k) => !enKeys.has(k))).toEqual([]);
});
