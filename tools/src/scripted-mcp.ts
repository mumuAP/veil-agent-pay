import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { root } from './lib.js';
import { VaultClient } from './vault-client.js';

const group = randomUUID(),
  hash = '0x' + 'a'.repeat(64);
const trace: unknown[] = [];
const children: ReturnType<typeof spawn>[] = [];
function start(role: string, write = true) {
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', 'src/mcp.ts', '--simulation=' + group, '--role=' + role, ...(write ? ['--allow-write'] : [])],
    { stdio: ['pipe', 'pipe', 'ignore'] },
  );
  children.push(child);
  const stream = createInterface({ input: child.stdout! })[Symbol.asyncIterator]();
  let id = 0;
  async function rpc(method: string, params: unknown = {}) {
    child.stdin!.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
    const text = String((await stream.next()).value);
    assert.ok(!/privateKey|mnemonic|password|0x[0-9a-f]{64}/i.test(text));
    const response = JSON.parse(text);
    assert.equal(response.id, id);
    return response.result;
  }
  async function call(name: string, x: unknown = {}, deny = false) {
    const res = await rpc('tools/call', { name, arguments: x });
    assert.equal(!!res.isError, deny);
    const value = deny ? 'denied' : JSON.parse(res.content[0].text);
    trace.push({ role, write, name, value });
    return value;
  }
  return { rpc, call };
}
try {
  const ro = start('boss', false),
    boss = start('boss'),
    worker = start('worker-research'),
    other = start('worker-summary');
  for (const c of [ro, boss, worker, other]) {
    assert.ok((await c.rpc('initialize', { protocolVersion: '2025-06-18' })).capabilities.tools);
    assert.equal((await c.rpc('tools/list')).tools.length, 6);
  }
  const post = { requestId: 'post1', briefHash: hash, worker: 'worker-research' };
  await ro.call('status');
  await ro.call('post_task', post, true);
  const { id } = await boss.call('post_task', post);
  assert.equal(id, 1);
  assert.equal((await boss.call('post_task', post)).id, 1);
  await boss.call('post_task', { ...post, worker: 'worker-summary' }, true);
  assert.equal((await ro.call('list_tasks')).rows.length, 1);
  const done = { id, deliveryHash: hash, requestId: 'complete' };
  await other.call('complete_task', done, true);
  await worker.call('complete_task', done);
  const pay = { id, units: 1000000, requestId: 'pay' };
  await worker.call('pay_task', pay, true);
  await boss.call('pay_task', { ...pay, owner: 'override' }, true);
  await boss.call('withdraw', {}, true);
  await boss.call('pay_task', pay);
  assert.equal((await worker.call('read_receipt', { id })).units, 1000000);
  await other.call('read_receipt', { id }, true);
  let attempts = 0;
  const mock = new VaultClient(
    {
      scope: group,
      execute: async () => {
        attempts++;
        throw Error('timeout');
      },
    },
    'boss',
    true,
    2,
  );
  await assert.rejects(mock.call('post_task', post));
  await assert.rejects(mock.call('post_task', post));
  await assert.rejects(mock.call('status'));
  assert.equal(attempts, 1);
  if (process.argv.includes('--record'))
    writeFileSync(
      root('docs/scripted-mcp.json'),
      JSON.stringify({ mode: 'scripted MCP client, simulated backend, no model or transactions', trace }, null, 2) +
        '\n',
    );
  console.log('PASS simulation: discovery, read-only, idempotency, roles, output, lifecycle, timeout and quota');
} finally {
  for (const c of children) c.stdin?.end();
}
