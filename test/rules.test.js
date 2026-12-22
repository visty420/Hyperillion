import test from 'node:test';
import assert from 'node:assert/strict';
import {Q} from '../public/questions.js';
import {find, dayQ} from '../public/rules.js';

test('every listed spelling resolves to its own answer and tier', () => {
  const bad = [];
  Q.forEach((q, i) => {
    assert.equal(q.length, 8, q[0]);
    q.slice(2).forEach((list, tier) => list.split(';').forEach(a => a.split('|').forEach(x => {
      const hit = find(i, x);
      if (!x || !hit || hit[1] !== tier || hit[0] !== a.split('|')[0]) bad.push(`${q[0]}: "${x}" -> ${hit}`);
    })));
  });
  assert.deepEqual(bad, []);
});
test('typos are forgiven, nonsense is not', () => {
  assert.equal(find(0, 'tatoine')[0], 'Tatooine');
  assert.equal(find(0, 'xyzzy'), null);
});
test('a daily flight has seven different prompts', () => {
  for (let d = 20000; d < 20100; d++) assert.equal(new Set(dayQ(d)).size, 7);
});
