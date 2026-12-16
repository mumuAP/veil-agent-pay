import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { formatEther, formatGwei, getAddress, parseEther } from 'viem';
import { urls } from './network.mjs';
import { createPublicClient, http } from 'viem';
import { bscTestnet } from 'viem/chains';
import { setTimeout as sleep } from 'node:timers/promises';
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const d = read('deployed/bscTestnet.json'),
  abi = read('abi/VeilAgentPay.json');
import { demoRoles, publicActor } from './demo-identities.mjs';
const users = { deployer: d.deployer, ...Object.fromEntries(demoRoles.map((n) => [n, publicActor(n).address])) };
const expected = [
  '0x7283827653b904fCee2B085a4bfcE1575D5780dd',
  '0xEB48dae729B548D3BA806a784d45526C28A0f1C8',
  '0xF426f964a2C3A11CdBBe7DbE3BEB859E3dF7A3ef',
  '0x152EA73CB66a5c14b9eE7D081534e6e8D7Ee5608',
  '0xd01bff396f6A97e7509dbBf43a39BEf04a1fF76e',
  '0x600254734cbbbF24e1Db861A57f2FD02cfFEA250',
  '0x42B60253569670a8522E421767F5116B4bdb63B1',
];
const names = ['deployer', 'boss', 'worker-research', 'worker-summary', 'worker-translation', 'auditor', 'demo-owner'];
if (
  getAddress(users.deployer) !== expected[0] ||
  demoRoles.some((n) => expected.includes(users[n])) ||
  new Set(Object.values(users)).size !== 7
)
  throw Error('Address mismatch');
const file = 'deployed/demo-budget.json';
async function check(url) {
  const client = createPublicClient({
    chain: bscTestnet,
    transport: http(url, { batch: { wait: 15 }, retryCount: 0, timeout: 10000 }),
  });
  if ((await client.getChainId()) !== 97) throw Error('Wrong chain');

  const price = await client.getGasPrice();
  const p = price > 100000000n ? price : 100000000n;
  const blockNumber = await client.getBlockNumber();
  const readApp = (functionName, args = []) =>
    client.readContract({ address: d.VeilAgentPay, abi, functionName, args, blockNumber });
  const [count, original, demo, boss] = await Promise.all([
    readApp('taskCount'),
    readApp('paymentCount', [users.deployer]),
    readApp('paymentCount', [users['demo-owner']]),
    readApp('bossOf', [users['demo-owner']]),
  ]);
  const runsPath = 'deployed/frontend-demo-runs.json';
  const completed = existsSync(runsPath)
    ? read(runsPath).filter((r) => r.done && r.owner === users['demo-owner']).length
    : 0;
  const remaining = BigInt(Math.max(0, 3 - completed));
  const wallets = {},
    targets =
      completed === 0
        ? [0n, 20000000n, 400000n, 400000n, 400000n, 0n, 3800000n]
        : [0n, 5600000n, 50000n, 50000n, 100000n, 0n, 0n].map((gas) => gas * remaining);
  const balances = await Promise.all(names.map((name) => client.getBalance({ address: users[name], blockNumber })));
  let need = parseEther('0.0005');
  for (const [i, name] of names.entries()) {
    const target = targets[i] * p,
      balance = balances[i],
      delta = target > balance ? target - balance : 0n;
    if (delta) need += delta + 21000n * price;
    wallets[name] = {
      address: users[name],
      balance: formatEther(balance),
      target: formatEther(target),
      topUp: formatEther(delta),
    };
    console.log(name, users[name], '余额', formatEther(balance), '应补', formatEther(delta));
  }
  const missing = need > balances[0] ? need - balances[0] : 0n;
  wallets.deployer.target = formatEther(need);
  wallets.deployer.topUp = formatEther(missing);
  const snapshot = {
    profile: 'public-v1',
    plan: 'three-runs',
    completed,
    remaining: Number(remaining),
    rpc: url,
    time: new Date().toISOString(),
    chainId: 97,
    block: String(blockNumber),
    gasGwei: formatGwei(price),
    taskCount: String(count),
    originalPayments: String(original),
    demoPayments: String(demo),
    demoBoss: boss,
    wallets,
    needed: formatEther(need),
    missing: formatEther(missing),
    sufficient: missing === 0n,
  };
  console.log(
    'gas',
    formatGwei(price),
    'gwei',
    '任务',
    count,
    '原工作区付款',
    original,
    '演示工作区付款',
    demo,
    '演示老板',
    boss,
    '部署者最低余额',
    formatEther(need),
    '缺口',
    formatEther(missing),
    'tBNB',
  );
  const history = existsSync(file) ? read(file) : [];
  history.push(snapshot);
  writeFileSync(file, JSON.stringify(history, null, 2) + '\n');
  return missing === 0n;
}
const watch = process.argv.includes('--watch'),
  start = Date.now();
const attempts = Number(process.env.WATCH_MINUTES ?? 30);
outer: for (let i = 0; i <= (watch ? Math.min(30, attempts) : 0); i++) {
  if (i) await sleep(Math.max(0, start + i * 60000 - Date.now()));
  for (const url of urls) {
    try {
      if (await check(url)) break outer;
      continue outer;
    } catch (e) {
      console.warn(url, e.shortMessage ?? e.message.slice(0, 90));
    }
  }
  if (!watch) throw Error('Network unavailable');
}
