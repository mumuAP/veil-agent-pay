import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createPublicClient, http, formatEther, getAddress, parseAbi, parseEventLogs, decodeFunctionData } from 'viem';
import { bscTestnet } from 'viem/chains';
import { urls, token, underlying, registry } from './network.mjs';
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const v1 = json('deployed/bscTestnet.json');
const wallets = json('deployed/demo-budget.json').at(-1).wallets;
const eq = (a, b) => getAddress(a) === getAddress(b);
const ensure = (ok, why) => {
  if (!ok) throw Error(why);
};
export async function match(address) {
  const res = await fetch('https://sourcify.dev/server/v2/contract/97/' + address, {
    signal: AbortSignal.timeout(22000),
  });
  ensure(res.ok, 'Sourcify HTTP ' + res.status);
  const m = await res.json();
  ensure(
    Number(m.chainId) === 97 &&
      eq(m.address, address) &&
      m.creationMatch === 'exact_match' &&
      m.runtimeMatch === 'exact_match',
    'Sourcify exact match unavailable',
  );
  return {
    creation: m.creationMatch,
    runtime: m.runtimeMatch,
    source: 'https://sourcify.dev/server/repo-ui/97/' + address,
  };
}
async function verify(client, url) {
  ensure((await client.getChainId()) === 97, 'Chain mismatch');
  const blockNumber = await client.getBlockNumber();
  const abi = json('abi/VeilAgentPay.json');
  const report = {
    chainId: 97,
    rpc: url,
    block: String(blockNumber),
    checkedAt: new Date().toISOString(),
    contracts: {},
    balances: {},
  };
  for (const [name, path] of [
    ['v1', 'deployed/bscTestnet.json'],
    ['v2', 'deployed/bscTestnet-v2.json'],
    ['v3', 'deployed/bscTestnet-v3.json'],
  ]) {
    if (!existsSync(path)) continue;
    const d = json(path),
      address = name === 'v3' ? d.VeilAgentVaultV3 : d.VeilAgentPay;
    const code = await client.getCode({ address, blockNumber });
    ensure(d.chainId === 97 && code && code !== '0x', name + ' bytecode missing');
    ensure(
      eq(await client.readContract({ abi, address, functionName: 'token', blockNumber }), token),
      'Token mismatch',
    );
    report.contracts[name] = { address, bytecodeBytes: (code.length - 2) / 2 };
  }
  const [valid, wrapper] = await client.readContract({
    address: registry,
    blockNumber,
    abi: parseAbi(['function getConfidentialTokenAddress(address) view returns (bool,address)']),
    functionName: 'getConfidentialTokenAddress',
    args: [underlying],
  });
  ensure(valid && eq(wrapper, token), 'Invalid wrapper registration');
  report.registry = { registry, valid, wrapper, underlying };
  await Promise.all(
    Object.entries(wallets).map(async ([role, { address }]) => {
      report.balances[role] = { address, tBNB: formatEther(await client.getBalance({ address, blockNumber })) };
    }),
  );
  const hash = '0x2b353178ec3de20b0671e86bda3e37915b3faddfd2bcb35b05ae71ef325e6df1';
  const [tx, r] = await Promise.all([client.getTransaction({ hash }), client.getTransactionReceipt({ hash })]);
  const input = decodeFunctionData({ abi, data: tx.input });
  ensure(
    input.functionName === 'payTask' &&
      input.args[0] === 24n &&
      r.status === 'success' &&
      eq(r.to, v1.VeilAgentPay) &&
      eq(r.from, wallets.boss.address),
    'Task 24 transaction mismatch',
  );
  const logs = parseEventLogs({
    abi,
    eventName: 'PaymentProcessed',
    logs: r.logs.filter((l) => eq(l.address, v1.VeilAgentPay)),
  });
  ensure(
    logs.some(
      ({ args: a }) =>
        a.taskId === 24n &&
        eq(a.owner, wallets['demo-owner'].address) &&
        eq(a.worker, wallets['worker-translation'].address),
    ),
    'Task 24 event mismatch',
  );
  const run = json('deployed/frontend-demo-runs.json').find((x) => x.transactions.some((t) => t.hash === hash));
  ensure(run?.result.startsWith('0 cUSDC paid'), 'Archived result missing');
  report.task24 = {
    hash,
    status: r.status,
    block: String(r.blockNumber),
    gas: String(r.gasUsed),
    event: 'PaymentProcessed',
    archivedDecryption: run.result,
    source: 'deployed/frontend-demo-runs.json',
  };
  const path = 'deployed/v2-demo-runs.json';
  if (report.contracts.v2 && existsSync(path)) {
    const demo = json(path).find((d) => d.done);
    const address = report.contracts.v2.address;
    const v2Abi = json('abi/VeilAgentPayV2.json');
    const payments = demo?.transactions.filter((t) => t.name.startsWith('Pay ·')) || [];
    ensure(payments.length === 4 && new Set(demo.tasks).size === 4, 'Incomplete v2 demo');
    report.v2Payments = await Promise.all(
      payments.map(async ({ hash, gas }, i) => {
        const id = BigInt(demo.tasks[i]);
        const [tx, receipt, handles] = await Promise.all([
          client.getTransaction({ hash }),
          client.getTransactionReceipt({ hash }),
          client.readContract({ abi: v2Abi, address, functionName: 'getReceipt', args: [id], blockNumber }),
        ]);
        const data = decodeFunctionData({ abi: v2Abi, data: tx.input });
        ensure(
          data.functionName === 'payTask' &&
            data.args[0] === id &&
            receipt.status === 'success' &&
            eq(receipt.to, address) &&
            eq(receipt.from, wallets.boss.address) &&
            String(receipt.gasUsed) === gas,
          'Invalid v2 payment',
        );
        const logs = parseEventLogs({
          abi: v2Abi,
          eventName: 'PaymentProcessed',
          logs: receipt.logs.filter((l) => eq(l.address, address)),
        });
        const worker =
          wallets[['worker-research', 'worker-summary', 'worker-translation', 'worker-translation'][i]].address;
        ensure(
          logs.some(
            ({ args: a }) => a.taskId === id && eq(a.owner, wallets['demo-owner'].address) && eq(a.worker, worker),
          ),
          'Invalid v2 event',
        );
        ensure(handles.length === 2 && handles.every((h) => BigInt(h) !== 0n), 'Missing encrypted receipt');
        return {
          taskId: String(id),
          hash,
          gas,
          status: receipt.status,
          block: String(receipt.blockNumber),
          encryptedReceipt: true,
        };
      }),
    );
  }
  report.v3 = { status: 'pending deployment' };
  if (report.contracts.v3) {
    const { address } = report.contracts.v3,
      meta = json('deployed/bscTestnet-v3.json');
    const created = await client.getTransactionReceipt({ hash: meta.deploymentTx });
    ensure(
      created.status === 'success' && eq(created.contractAddress, address) && eq(created.from, meta.deployer),
      'v3 deployment mismatch',
    );
    report.v3 = { status: 'pending demonstration', deploymentTx: meta.deploymentTx };
    if (existsSync('deployed/v3-demo-runs.json')) report.v3 = await checkVault(client, address, meta);
  }
  return report;
}
async function checkVault(client, address, meta) {
  const run = json('deployed/v3-demo-runs.json'),
    abi = json('abi/VeilAgentVaultV3.json');
  ensure(run.chainId === 97 && eq(run.contract, address) && eq(run.owner, meta.deployer), 'v3 run mismatch');
  const seen = new Set(),
    transactions = [];
  const { computeReceiptHCU } = await import('../node_modules/@fhevm/hardhat-plugin-v3/_esm/internal/hcu/hcu.js');
  const executor = {
    address: '0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08',
    abi: json('node_modules/@fhevm/host-contracts-cleartext/abi/CleartextFHEVMExecutor.json'),
  };
  for (let i = 0; i < run.transactions.length; i += 4) {
    const group = await Promise.all(
      run.transactions.slice(i, i + 4).map(async (t) => {
        const { step, hash } = t;
        ensure(!seen.has(hash), 'duplicate receipt');
        seen.add(hash);
        const r = await client.getTransactionReceipt({ hash });
        const target = ['mint', 'approve'].includes(step)
          ? underlying
          : ['wrap', 'authorize', 'revoke'].includes(step)
            ? token
            : address;
        ensure(
          r.status === 'success' &&
            eq(r.to, target) &&
            eq(r.from, meta.funding.accounts[t.role].address) &&
            String(r.gasUsed) === t.gas &&
            String(r.blockNumber) === t.block &&
            formatEther(r.gasUsed * r.effectiveGasPrice) === t.feeTBNB,
          'v3 receipt mismatch ' + step,
        );
        const result = { step, hash, gas: t.gas };
        if (eq(target, address)) {
          const events = parseEventLogs({ abi, logs: r.logs.filter((l) => eq(l.address, address)) });
          const event = events[0];
          ensure(event, 'missing v3 event');
          result.event = event.eventName;
          if (step.startsWith('pay-')) {
            const id = BigInt(run.tasks[Number(step.slice(4))]);
            ensure(
              event.eventName === 'PaymentProcessed' && event.args.id === id && eq(event.args.owner, run.owner),
              'v3 payment mismatch',
            );
            const handles = await client.readContract({ address, abi, functionName: 'getReceipt', args: [id] });
            ensure(
              handles.every((h) => BigInt(h) !== 0n),
              'missing receipt handles',
            );
          }
          if (step === 'disclose')
            ensure(
              event.eventName === 'TaskDisclosed' &&
                event.args.id === BigInt(run.tasks[0]) &&
                eq(event.args.reviewer, run.auditor),
              'disclosure mismatch',
            );
          if (step === 'seal')
            ensure(
              event.eventName === 'Sealed' && event.args.count >= 3n && eq(event.args.auditor, run.auditor),
              'seal mismatch',
            );
        }
        const { globalHCU, maxHCUDepth } = computeReceiptHCU(executor, r);
        if (globalHCU) Object.assign(result, { globalHCU, maxHCUDepth });
        return result;
      }),
    );
    transactions.push(...group);
  }
  for (const event of ['Deposited', 'PaymentProcessed', 'TaskDisclosed', 'Sealed', 'PausedSet', 'Withdrawn'])
    ensure(
      transactions.some((t) => t.event === event),
      'missing event ' + event,
    );
  ensure(transactions.filter((t) => t.event === 'PaymentProcessed').length === 3, 'expected three payments');
  return {
    status: 'receipts verified',
    deploymentTx: meta.deploymentTx,
    source: 'deployed/v3-demo-runs.json',
    transactions,
  };
}
async function main() {
  let report;
  for (const url of urls) {
    try {
      report = await verify(
        createPublicClient({ chain: bscTestnet, transport: http(url, { timeout: 14000, retryCount: 1 }) }),
        url,
      );
      break;
    } catch (e) {
      console.warn(url, e.shortMessage || e.message.slice(0, 100));
    }
  }
  ensure(report, 'No RPC could validate all checks. Previous evidence preserved.');
  for (const entry of Object.values(report.contracts)) Object.assign(entry, await match(entry.address));
  console.table(report.contracts);
  console.log('V3', report.v3.status);
  if (report.v3.transactions) console.table(report.v3.transactions);
  console.table(report.registry);
  console.table(report.balances);
  console.table(report.task24);
  if (report.v2Payments) console.table(report.v2Payments);
  console.log('Receipt proves processing only. Zero comes from the archived signed read.');
  if (process.argv.includes('--write'))
    writeFileSync(
      'JUDGE_EVIDENCE.md',
      '# BSC testnet evidence\n\nRead-only snapshot from `npm run verify:live -- --write`. The receipt proves processing. For private outcomes see the archived signed reads for [v1 task 24](deployed/frontend-demo-runs.json) and [v2 tasks 1 and 4](deployed/v2-demo-runs.json). V3 includes public events and executor HCU where available. See [the signed CLI results](deployed/v3-demo-runs.json) for private outcomes. This keyless check cannot repeat signed reads.\n\n```json\n' +
        JSON.stringify(report, null, 2) +
        '\n```\n',
    );
}
main().catch((e) => {
  console.error(e.shortMessage || e.message.slice(0, 140));
  process.exitCode = 1;
});
