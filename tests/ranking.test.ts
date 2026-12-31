import { expect, test } from 'vitest';
import { Crowd } from '../worker/crowd';
import { Ranking } from '../worker/ranking';

const names = (ranking: Ranking) => ranking.rows().map((row) => row.name);

test('each action is worth its points', () => {
  const ranking = new Ranking();
  for (const action of ['like', 'comment', 'share', 'gift'] as const) ranking.add('a', 'Ada', action);
  expect(ranking.rows()).toEqual([{ id: 'a', name: 'Ada', points: 66 }]);
});

test('in a draw, whoever got there first stays in front', () => {
  const ranking = new Ranking();
  ranking.add('b', 'Bea', 'comment');
  ranking.add('a', 'Ada', 'comment');
  expect(names(ranking)).toEqual(['Bea', 'Ada']);
  ranking.add('a', 'Ada', 'like');
  expect(names(ranking)).toEqual(['Ada', 'Bea']);
  ranking.add('b', 'Bea', 'like'); // equal again, but Ada had six points first
  expect(names(ranking)).toEqual(['Ada', 'Bea']);
});

test('a saved ranking comes back the same, draws included', () => {
  const ranking = new Ranking();
  for (const id of ['c', 'a', 'b']) ranking.add(id, id, 'share');
  const again = new Ranking(structuredClone(ranking.toSave()));
  expect(names(again)).toEqual(['c', 'a', 'b']);
  again.add('b', 'b', 'like');
  expect([names(again), again.events]).toEqual([['b', 'c', 'a'], 4]);
});

test('the crowd is busy and the lead changes hands', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const crowd = new Crowd(random);
  const ranking = new Ranking();
  const leaders = new Set<string>();
  for (let tick = 0; tick < 900; tick++) {
    for (const { id, name, action } of crowd.next()) ranking.add(id, name, action);
    const [first] = ranking.rows();
    if (first) leaders.add(first.name);
  }
  expect(ranking.events).toBeGreaterThan(3000);
  expect(leaders.size).toBeGreaterThan(3);
});
