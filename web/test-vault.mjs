import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, simulate } from './src/vault-model.ts';
test('matches the contract fixture', () => {
  const s = simulate(120, 210, 5);
  assert.deepEqual(
    s.rows.map((r) => r.amount),
    scenario.payments.map((r) => r[2]),
  );
  assert.equal(s.balance, 290);
  assert.equal(s.spent, 210);
  assert.ok(s.canSeal);
});
test('zero cap only credits zero', () => {
  assert.equal(simulate(0, 400, 5).spent, 0);
  assert.equal(simulate(200, 0, 5).spent, 0);
});
test('worker and period limits', () => {
  assert.equal(simulate(200, 400, 5).earned[0], 100);
  assert.ok(!simulate(120, 210, 2).canSeal);
  assert.ok(simulate(0, 0, 3).canSeal);
});
