import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, simulate } from './src/vault-model.ts';
import { processPaymentQueue } from './src/payment-queue.ts';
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
test('payment queue skips an already paid task', async () => {
  const paid = new Set(['1']);
  let sends = 0;
  const items = [
    { taskId: '1', amount: '10', status: 'queued' },
    { taskId: '2', amount: '11', status: 'queued' },
  ];
  await processPaymentQueue(items, {
    readState: async (id) => (paid.has(id) ? 2 : 1),
    pay: async (item) => {
      sends += 1;
      paid.add(item.taskId);
      return '0xabc';
    },
  });
  assert.equal(items[0].status, 'skipped');
  assert.equal(items[1].status, 'paid');
  assert.equal(sends, 1);
  await processPaymentQueue(items, {
    readState: async (id) => (paid.has(id) ? 2 : 1),
    pay: async () => {
      sends += 1;
      return '0xdef';
    },
  });
  assert.equal(sends, 1);
});
