import { existsSync } from 'node:fs';
import {
  parseAbi,
  encodeFunctionData,
  keccak256,
  stringToHex,
  parseEventLogs,
  formatEther,
  getAddress,
  zeroHash,
  toFunctionSelector,
  type Address,
  type Hex,
  type Abi,
} from 'viem';
import { provider, wallets, identity, encrypt, root, type Role } from './lib.js';
import { budget, once, readJSON, saveJSON, runFile, deployment, abiFile } from '../../scripts/v3-budget.mjs';
import { token, underlying } from '../../scripts/network.mjs';
import assert from 'node:assert/strict';

const ids = new Map<Role, ReturnType<typeof identity>>();
let phase = 'preflight';
async function main() {
  const { client: c, url } = await provider();
  const d = readJSON(deployment);
  const addr = getAddress(d.VeilAgentVaultV3);
  const abi = readJSON(abiFile) as Abi;
  const keys = wallets(),
    owner = keys.deployer.address,
    boss = keys.boss.address;
  const a = keys['worker-research'].address,
    b = keys['worker-summary'].address;
  const reviewer = keys.auditor.address;
  const origin = await c.getTransactionReceipt({ hash: d.deploymentTx });
  assert.ok(
    d.chainId === 97 &&
      (await c.getChainId()) === 97 &&
      getAddress(origin.contractAddress!) === addr &&
      getAddress(origin.from) === owner &&
      origin.status === 'success',
  );
  const read = async (fn: string, args: unknown[] = []) =>
    c.readContract({ address: addr, abi, functionName: fn, args });
  assert.equal(await read('token'), token);
  if (existsSync(root(runFile))) throw Error('Completed');
  const pre = await budget(c, false);
  if (!process.argv.includes('--send')) return;
  const signer = (role: Role) => {
    const prev = ids.get(role);
    if (prev) return prev;
    const actor = identity({ client: c, url }, keys[role]);
    ids.set(role, actor);
    return actor;
  };
  const unit = 1000000n;
  async function encrypted(role: Role, n: number) {
    const q = await encrypt(signer(role), addr, [BigInt(n) * unit]);
    return [q.encryptedValues[0], q.inputProof];
  }
  const transactions: { step: string; role: Role; hash: Hex; gas: string; feeTBNB: string; block: string }[] = [];
  const send = async (
    step: string,
    role: Role,
    fn: string,
    params: unknown[] | (() => Promise<unknown[]>),
    to: Address = addr,
    iface: Abi = abi,
  ) => {
    phase = step;
    const r: import('viem').TransactionReceipt = await once(
      c,
      step,
      role,
      async () => ({
        to,
        data: encodeFunctionData({
          abi: iface,
          functionName: fn,
          args: typeof params === 'function' ? await params() : params,
        }),
      }),
      pre.gasPrice,
    );
    assert.equal(getAddress(r.to!), to);
    transactions.push({
      step,
      role,
      hash: r.transactionHash,
      gas: String(r.gasUsed),
      feeTBNB: formatEther(r.gasUsed * r.effectiveGasPrice),
      block: String(r.blockNumber),
    });
    return r;
  };
  const time = async () => Number((await c.getBlock()).timestamp);
  const ta = parseAbi([
    'function mint(address,uint256)',
    'function approve(address,uint256)',
    'function wrap(address,uint256)',
    'function setOperator(address,uint48)',
  ]);
  const who = 'deployer';
  const money = 500n * unit;
  await send('mint', who, 'mint', [owner, money], underlying, ta);
  await send('approve', who, 'approve', [token, money], underlying, ta);
  await send('wrap', who, 'wrap', [owner, money], token, ta);
  await send('authorize', who, 'setOperator', [addr, (await time()) + 3600], token, ta);
  await send('deposit', who, 'deposit', () => encrypted(who, 500));
  await send('revoke', who, 'setOperator', [addr, 0], token, ta);
  await send('delegate', who, 'delegate', [boss, (await time()) + 86400]);
  await send('auditor', who, 'setAuditor', [reviewer]);
  for (const [i, n] of [400, 120, 210].entries())
    await send('limit-' + i, who, 'setLimit', async () => [i, ...(await encrypted(who, n))]);
  for (const [i, w] of [a, b].entries()) {
    await send('register-' + i, who, 'setWorker', [w, true]);
    await send('worker-cap-' + i, who, 'setWorkerCap', async () => [w, ...(await encrypted(who, 180))]);
  }
  const tasks: string[] = [];
  const digest = (s: string) => keccak256(stringToHex(s));
  for (const [i, amount] of [100, 80, 121, 5].entries()) {
    const worker = i === 1 ? 'worker-summary' : 'worker-research';
    const w = keys[worker].address;
    const post = await send('post-' + i, 'boss', 'postTaskFor', [
      owner,
      w,
      digest('Veil synthetic task ' + i),
      'Synthetic brief ' + i,
    ]);
    const log = parseEventLogs({
      abi,
      eventName: 'Posted',
      logs: post.logs.filter((l) => getAddress(l.address) === addr),
    })[0];
    const id = (log.args as unknown as { id: bigint }).id;
    tasks.push(String(id));
    await send('complete-' + i, worker, 'completeTask', [id, digest('Synthetic delivery ' + i)]);
    if (i === 3) break;
    await send('pay-' + i, 'boss', 'payTask', async () => [id, ...(await encrypted('boss', amount))]);
  }
  const id = BigInt(tasks[0]);
  await send('disclose', 'boss', 'discloseTask', [id, reviewer]);
  phase = 'period maturity';
  const [opened] = (await read('periodInfo', [owner])) as [bigint, bigint, boolean];
  if (!existsSync(root('work/veil-v3-seal.json'))) {
    for (let i = 0; i < 45 && (await time()) < Number(opened) + 60; i++) await new Promise((r) => setTimeout(r, 2000));
  }
  await send('seal', who, 'sealPeriod', []);
  await send('pause', who, 'setPaused', [true]);
  phase = 'paused eth_call';
  let rejected = false;
  try {
    await c.simulateContract({
      address: addr,
      account: boss,
      abi,
      functionName: 'payTask',
      args: [BigInt(tasks[3]), zeroHash, '0x'],
    });
  } catch (e) {
    rejected = String(e).includes('Paused') || String(e).includes(toFunctionSelector('Paused()'));
  }
  assert.ok(rejected);
  await send('withdraw', who, 'withdraw', () => encrypted(who, 320));
  phase = 'signed reads';
  const [first, executed] = (await read('getReceipt', [id])) as [Hex, Hex];
  const [last, zero] = (await read('getReceipt', [BigInt(tasks[2])])) as [Hex, Hex];
  const snap = ((await read('snapshots', [owner, 1n])) as Hex[])[4];
  const [balance, total] = (await read('totals', [owner])) as Hex[];
  const open = async (role: Role, handles: Hex[]) => {
    const r = await signer(role).sdk.decryption.decryptValues(
      handles.map((encryptedValue) => ({ encryptedValue, contractAddress: addr })),
      { timeout: 150000 },
    );
    return handles.map((h) => String(r[h]));
  };
  const disclosure = await open('auditor', [first, executed, snap]);
  assert.deepEqual(disclosure, ['100000000', 'true', '180000000']);
  const blocked = await open('worker-research', [last, zero]);
  assert.deepEqual(blocked, ['0', 'false']);
  const final = await open('deployer', [balance, total]);
  assert.deepEqual(final, ['0', '180000000']);
  const after: Record<string, string> = {};
  for (const [role, row] of Object.entries(pre.accounts) as [string, { address: Address }][])
    after[role] = formatEther(await c.getBalance({ address: row.address }));
  saveJSON(runFile, {
    chainId: 97,
    contract: addr,
    owner,
    boss,
    workers: [a, b],
    auditor: reviewer,
    work: 'synthetic deliverables, real BSC testnet transactions',
    tasks,
    transactions,
    pausedPayment: 'eth_call simulation: Paused()',
    reads: {
      units: 'six-decimal base units',
      disclosedReceiptAndSnapshot: disclosure,
      overLimitReceipt: blocked,
      finalBalanceAndSpend: final,
    },
    pre,
    after,
  });
  console.log('Signed reads confirmed', disclosure, blocked, final, transactions.length);
}
main()
  .catch((e) => {
    console.error('Stopped', phase, e.name, e.cause?.name ?? '', e.cause?.cause?.code ?? '');
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.allSettled([...ids.values()].map((actor) => actor.sdk.terminate()));
    process.exit(process.exitCode ?? 0);
  });
