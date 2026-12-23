import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const data = JSON.parse(
  readFileSync(new URL('../web/records.json', import.meta.url), 'utf8'),
);

import { rank, values, evidence, shareOf } from '../web/model.mjs';
test('request count, shares and sources', () => {
  const all = rank(data.rows, 'Canada');
  assert.equal(all.total, 105451);
  assert.deepEqual(all.sorted[0], ['Chevrolet Bolt', 12009]);
  const indices = data.rows.flatMap((r) => r[6]).sort((a, b) => a - b);
  assert.ok(indices.every((n, i) => n === i + 2));
  assert.equal(rank(data.rows, 'Canada', { kind: 'Lease' }).total, 37731);
  assert.equal(rank(data.rows, 'Canada', { power: 'BEV' }).total, 84423);
  const bc = rank(data.rows, 'British Columbia');
  assert.deepEqual(bc.sorted[0], ['Tesla Model Y', 2791]);
  assert.equal(bc.total, 19023);
  assert.equal(
    evidence(bc.groups, 'Tesla Model Y').flatMap((v) => v[1]).length,
    2791,
  );
  assert.equal(shareOf(1, 0), null);
});
test('new vehicles and combined filters', () => {
  const input = [
    ['New region', 'Lease', 'New model', 'BEV', '2027-02', 2000, [5, 8]],
    ['BC', 'Lease', 'Other', 'BEV', '2027-01', 3000, [6]],
  ];
  assert.equal(values(input, 2)[0], 'New model');
  assert.equal(
    rank(input, 'Canada', { kind: 'Lease', period: '2027-02' }).total,
    2,
  );
  assert.equal(rank(input, 'New region', { kind: 'Purchase' }).total, 0);
});
