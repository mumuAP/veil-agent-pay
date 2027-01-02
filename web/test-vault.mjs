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
test('payment queue marks a missing next task and continues', async () => {
  const paid = new Set(['2']);
  let sends = 0;
  const items = [
    { taskId: '2', amount: '10', status: 'queued' },
    { taskId: '3', amount: '11', status: 'queued' },
  ];
  await processPaymentQueue(items, {
    readState: async (id) => {
      if (id === '3') throw Error('The contract function "getTask" reverted with the following reason:\nInvalid()');
      return paid.has(id) ? 2 : 1;
    },
    pay: async () => {
      sends += 1;
      return '0xabc';
    },
  });
  assert.equal(items[0].status, 'skipped');
  assert.equal(items[0].error, 'Already paid. No second payment was sent.');
  assert.equal(items[1].status, 'failed');
  assert.equal(items[1].error, 'Task does not exist.');
  assert.equal(sends, 0);
  await processPaymentQueue(items, {
    readState: async (id) => {
      if (id === '3') throw Error('Invalid()');
      return paid.has(id) ? 2 : 1;
    },
    pay: async () => {
      sends += 1;
      return '0xdef';
    },
  });
  assert.equal(sends, 0);
  assert.equal(items[1].error, 'Task does not exist.');
});
test('payment queue still pays the current task when the next task is missing', async () => {
  const paid = new Set();
  let sends = 0;
  const items = [
    { taskId: '4', amount: '12', status: 'queued' },
    { taskId: '5', amount: '13', status: 'queued' },
  ];
  await processPaymentQueue(items, {
    readState: async (id) => {
      if (id === '5') throw Error('Invalid()');
      return paid.has(id) ? 2 : 1;
    },
    pay: async (item) => {
      sends += 1;
      paid.add(item.taskId);
      return '0xaaa';
    },
  });
  assert.equal(items[0].status, 'paid');
  assert.equal(items[1].status, 'failed');
  assert.equal(items[1].error, 'Task does not exist.');
  assert.equal(sends, 1);
});
test('payment queue reports a paused workspace without calling it a missing task', async () => {
  const items = [{ taskId: '6', amount: '14', status: 'queued' }];
  await processPaymentQueue(items, {
    readState: async () => 1,
    pay: async () => {
      throw Error('The contract function "payTask" reverted with the following reason:\nPaused()');
    },
  });
  assert.equal(items[0].status, 'failed');
  assert.equal(items[0].error, 'The workspace is paused.');
});
test('payment queue reports an unauthorized payer without calling it a missing task', async () => {
  const items = [{ taskId: '7', amount: '15', status: 'queued' }];
  await processPaymentQueue(items, {
    readState: async () => 1,
    pay: async () => {
      throw Error('The contract function "payTask" reverted with the following reason:\nUnauthorized()');
    },
  });
  assert.equal(items[0].status, 'failed');
  assert.equal(items[0].error, 'The connected wallet is not allowed to pay.');
});
