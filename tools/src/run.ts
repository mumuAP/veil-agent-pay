import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { parseAbi, parseEventLogs, getAddress, zeroHash, type Hex, type Abi } from 'viem';
import {
  abi,
  root,
  workers,
  identity,
  provider,
  wallets,
  encrypt,
  decrypt,
  details,
  deployment,
  type Role,
} from './lib.js';

const unit = 1000000n;
const owner = 'deployer';
type Mode = 'smoke' | 'demo' | 'agents';
type Tx = { hash: Hex; gasUsed?: string; block?: string };
type Report = {
  chainId: number;
  contract: Hex;
  transactions: Record<string, Tx>;
  checks: Record<string, { expected: string; actual: string; passed: boolean; errorType?: string }>;
  passed: boolean;
};
const results = [
  'Found three relevant references.',
  'Summarized the key findings.',
  'Translated the summary into Spanish.',
];
const tasks = ['Research a topic', 'Summarize the findings', 'Translate the summary'];
const mintAbi = parseAbi(['function mint(address account,uint256 amount)']);
const operatorAbi = parseAbi(['function setOperator(address operator,uint48 until)']);
async function run(mode: Mode) {
  if (!existsSync(root('deployed/bscTestnet.json')))
    throw Error('No BSC testnet deployment record. Complete deployment before starting the runner.');
  const d = deployment();
  const net = await provider();
  const { client } = net;
  const address = d.VeilAgentPay;
  const keys = wallets();
  const addr = (r: Role) => keys[r].address;
  const deployed = await client.getTransactionReceipt({ hash: d.deploymentTx });
  if (
    deployed.status !== 'success' ||
    deployed.contractAddress?.toLowerCase() !== address.toLowerCase() ||
    getAddress(deployed.from) !== addr(owner) ||
    getAddress(d.deployer) !== addr(owner)
  )
    throw Error('Deployment receipt or owner mismatch');
  const read = (functionName: string, args: unknown[] = []) =>
    client.readContract({ address, abi, functionName, args });
  if (getAddress((await read('token')) as Hex) !== getAddress(d.token)) throw Error('Wrong token');
  const ids = new Map<Role, ReturnType<typeof identity>>();
  function user(r: Role) {
    const found = ids.get(r);
    if (found) return found;
    const u = identity(net, keys[r]);
    ids.set(r, u);
    return u;
  }
  const smoke = mode === 'smoke';
  const delay = mode === 'demo' ? Number(process.env.STEP_DELAY_MS ?? 1200) : 0;
  if (!Number.isSafeInteger(delay) || delay < 0 || delay > 600000) throw Error('Invalid STEP_DELAY_MS');
  mkdirSync(root('deployed'), { recursive: true });
  const file = root(smoke ? 'deployed/smoketest-report.json' : 'work/' + mode + '-' + Date.now() + '.json');
  mkdirSync(root('work'), { recursive: true });
  const report: Report = existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as Report)
    : { chainId: 97, contract: address, transactions: {}, checks: {}, passed: false };
  if (report.contract !== address || report.passed)
    throw Error('Smoke needs a fresh deployment. Use demo for repeat runs.');
  const save = () => writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  let step = 0;
  async function show(s: string) {
    console.log('Step ' + ++step + ' — ' + s);
    if (delay) await wait(delay);
  }
  function check(name: string, expected: bigint | string, actual: bigint | string) {
    const passed = expected === actual;
    report.checks[name] = { expected: String(expected), actual: String(actual), passed };
    save();
    console.log(name, String(actual), passed ? 'PASS' : 'FAIL');
    if (!passed) throw Error('Check failed: ' + name);
  }
  const txs = report.transactions;
  function record(name: string, hash: Hex) {
    txs[name] = { hash };
    save();
    console.log(name, hash);
  }
  async function confirm(name: string) {
    const tx = txs[name];
    const r = await client.waitForTransactionReceipt({ hash: tx.hash, confirmations: 2, timeout: 120000 });
    if (r.status !== 'success') throw Error('Reverted: ' + name);
    tx.gasUsed = String(r.gasUsed);
    tx.block = String(r.blockNumber);
    save();
    if (name.startsWith('payTask')) console.log('Gas used', tx.gasUsed);
    return r;
  }
  async function send(name: string, r: Role, fn: string, args: unknown[], target = address, iface: Abi = abi) {
    if (!txs[name]) {
      const { walletClient } = user(r);
      const request = { address: target, abi: iface, functionName: fn, args, account: walletClient.account };
      const gas = await client.estimateContractGas(request);
      record(name, await walletClient.writeContract({ ...request, gas: (gas * 13n) / 10n }));
    }
    return confirm(name);
  }
  async function handle(fn: string, w?: Role) {
    return (await read(fn, w ? [addr(owner), addr(w)] : [addr(owner)])) as Hex;
  }
  async function clear(r: Role, h: Hex) {
    if (h === zeroHash) return 0n;
    return decrypt(user(r).sdk, address, h);
  }
  async function denied(r: Role, w: Role) {
    const name = r + ' cannot read ' + w;
    const h = await handle('getEarned', w);
    if (h === zeroHash) throw Error('No income handle to test');
    try {
      await clear(r, h);
    } catch (e) {
      const reason = details(e);
      if (
        !/user .*not authorized to decrypt|not allowed to decrypt|unauthorized.*handle|user.*not allowed.*handle/i.test(
          reason,
        )
      )
        throw e;
      console.log('Expected ACL rejection', e instanceof Error ? e.name : 'unknown');
      check(name, 'ACL rejected', 'ACL rejected');
      report.checks[name].errorType = e instanceof Error ? e.name : 'unknown';
      save();
      return;
    }
    check(name, 'ACL rejected', 'decrypted');
  }
  async function setCap(n: bigint, w?: Role) {
    const fn = w ? 'setWorkerCap' : 'setBudgetCap';
    const label = fn + ' ' + (w ?? 'workspace');
    if (txs[label]) {
      await confirm(label);
      return;
    }
    const { encryptedValues, inputProof } = await encrypt(user(owner), address, [n]);
    await send(label, owner, fn, [...(w ? [addr(w)] : []), encryptedValues[0], inputProof]);
  }
  async function task(i: number, amount: bigint, over = false) {
    const w = workers[i];
    const label = w + (over ? ' over cap' : '');
    await show('Boss posts work for ' + label);
    const receipt = await send('postTask ' + label, 'boss', 'postTaskFor', [addr(owner), addr(w), tasks[i]]);
    const event = parseEventLogs({
      abi: parseAbi([
        'event TaskPosted(uint256 indexed taskId,address indexed owner,address indexed worker,address boss,string description)',
      ]),
      logs: receipt.logs.filter((l) => getAddress(l.address) === getAddress(address)),
    })[0];
    if (!event || event.args.owner !== addr(owner) || event.args.worker !== addr(w) || event.args.boss !== addr('boss'))
      throw Error('Task event mismatch');
    const id = event.args.taskId;
    await show(w + ' completes task ' + id + ' (simulated). ' + results[i]);
    await send('completeTask ' + label, w, 'completeTask', [id]);
    await show('Boss submits encrypted payment of ' + amount / unit + ' test tokens');
    const name = 'payTask ' + label;
    if (txs[name]) {
      await confirm(name);
      return;
    }
    const { encryptedValues, inputProof } = await encrypt(user('boss'), address, [amount]);
    await send(name, 'boss', 'payTask', [id, encryptedValues[0], inputProof]);
  }
  try {
    await show('Check BSC testnet wrapper and workspace');
    check(
      'Underlying',
      getAddress(d.underlying),
      getAddress(
        await client.readContract({
          address: d.token,
          abi: parseAbi(['function underlying() view returns (address)']),
          functionName: 'underlying',
        }),
      ),
    );
    if (smoke) {
      if (!txs.setBoss && (await read('paymentCount', [addr(owner)])) !== 0n)
        throw Error('Smoke expects a fresh workspace');
      await send('setBoss', owner, 'setBoss', [addr('boss')]);
      for (const w of workers) await send('addWorker ' + w, owner, 'addWorker', [addr(w), w.slice(7)]);
      await send('setAuditor', owner, 'setAuditor', [addr('auditor')]);
    } else if ((await read('bossOf', [addr(owner)])) !== addr('boss')) throw Error('Run smoke first');
    const initial = smoke ? 0n : await clear(owner, await handle('getTotalSpent'));
    const before: bigint[] = [];
    for (const w of workers) before.push(smoke ? 0n : await clear(w, await handle('getEarned', w)));
    await show('Owner encrypts cumulative workspace and worker limits');
    await setCap(initial + 1000n * unit);
    for (const [i, w] of workers.entries()) await setCap(before[i] + 400n * unit, w);
    await show('Mint and shield mock USDC for the boss');
    const mint = (smoke ? 4000n : 250n) * unit;
    await send('mint', owner, 'mint', [addr('boss'), mint], d.underlying, mintAbi);
    if (!txs.shield) {
      const wrapped = user('boss').sdk.createWrappedToken(d.token);
      const result = await wrapped.shield((smoke ? 3000n : 250n) * unit, {
        onApprovalSubmitted: (hash) => record('approve', hash),
        onShieldSubmitted: (hash) => record('shield', hash),
      });
      if (!txs.shield) record('shield', result.txHash);
    }
    if (txs.approve) await confirm('approve');
    await confirm('shield');
    await send(
      'setOperator',
      'boss',
      'setOperator',
      [address, Math.floor(Date.now() / 1000) + 31536000],
      d.token,
      operatorAbi,
    );
    const amounts = [120n, 80n, 50n].map((v) => v * unit);
    for (const [i, n] of amounts.entries()) await task(i, n);
    await show('Workers decrypt their own cumulative income in micro-USDC');
    for (const [i, w] of workers.entries())
      check(w + ' earned', before[i] + amounts[i], await clear(w, await handle('getEarned', w)));
    if (mode !== 'agents') {
      await show('Check that individual income stays private');
      await denied(workers[0], workers[1]);
      await denied(owner, workers[0]);
      await denied('auditor', workers[0]);
      const total = await handle('getTotalSpent');
      for (const r of [owner, 'auditor'] as const) check(r + ' total', initial + 250n * unit, await clear(r, total));
      await task(2, 500n * unit, true);
      const w = workers[2];
      check('Over cap transfer', 0n, await clear(w, await handle('getLastPayment', w)));
      check('Unchanged translation income', before[2] + 50n * unit, await clear(w, await handle('getEarned', w)));
      check('Unchanged total', initial + 250n * unit, await clear(owner, await handle('getTotalSpent')));
    }
    report.passed = true;
    save();
    console.log(mode, 'passed', file);
  } finally {
    for (const u of ids.values()) await u.sdk.terminate();
  }
}
export function start(mode: Mode) {
  run(mode)
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(details(e));
      process.exit(1);
    });
}
