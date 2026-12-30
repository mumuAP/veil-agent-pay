import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statement } from './statement.js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { root } from './lib.js';
const a = '0x' + '1'.repeat(40),
  h = '0x' + '2'.repeat(64);
const example = {
  id: 2,
  contract: a,
  worker: a,
  workspace: a,
  txHash: h,
  briefHash: h,
  deliveryHash: h,
  amount: '1.5',
  executed: 'true',
};
test('plaintext export requires confirmation', () => assert.throws(() => statement(example, false)));
test('no contradictory outcome or malformed hash', () => {
  assert.throws(() => statement({ ...example, amount: '0' }, true));
  assert.throws(() => statement({ ...example, txHash: 'x' }, true));
});
test('synthetic JSON round trip with explicit fields', () => {
  mkdirSync(root('work'), { recursive: true });
  const path = root('work/synthetic-statement.json');
  writeFileSync(path, statement({ ...example, executed: 'false', amount: '0' }, true));
  const out = JSON.parse(readFileSync(path, 'utf8'));
  assert.deepEqual(
    [out.chainId, out.task, out.transactionHash, out.deliverableHash, out.executed, out.amount],
    [97, 2, h, h, false, '0'],
  );
  assert.equal(out.classification, 'PRIVATE PLAINTEXT');
});
