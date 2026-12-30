import { mkdirSync, writeFileSync } from 'node:fs';
import { formatUnits, getAddress, parseEventLogs, isHash, createPublicClient, http, type Abi, type Hex } from 'viem';
import { bscTestnet } from 'viem/chains';
import { root } from './lib.js';
import { readJSON, abiFile, deployment, runFile } from '../../scripts/v3-budget.mjs';
import { urls } from '../../scripts/network.mjs';
import { type Actor, roles, liveBackend, VaultClient } from './vault-client.js';
import { statement } from './statement.js';

const args = process.argv.slice(2);
const option = (key: string) => args.find((a) => a.startsWith('--' + key + '='))?.split('=')[1];
async function main() {
  console.warn(
    'Privacy warning: the local JSON contains plaintext payment amounts and task identifiers. Keep it private.',
  );
  if (!args.includes('--confirm-plaintext')) {
    console.log('No read or export performed. Add --confirm-plaintext to consent to local storage.');
    return;
  }
  const id = Number(option('task')),
    role = option('role') as Actor;
  if (!Number.isSafeInteger(id) || id < 1 || !roles.includes(role)) throw Error();
  const d = readJSON(deployment),
    address = getAddress(d.VeilAgentVaultV3);
  const abi = readJSON(abiFile) as Abi;
  const run = readJSON(runFile);
  const index = run.tasks.indexOf(String(id));
  const hash =
    option('hash') ??
    (index >= 0 ? run.transactions.find((t: { step: string }) => t.step === 'pay-' + index)?.hash : undefined);
  if (typeof hash !== 'string' || !isHash(hash)) throw Error();
  const c = createPublicClient({ chain: bscTestnet, transport: http(urls[0], { retryCount: 0, timeout: 20000 }) });
  if ((await c.getChainId()) !== 97 || d.chainId !== 97) throw Error();
  const r = await c.getTransactionReceipt({ hash });
  if (!r.to || getAddress(r.to) !== address || r.status !== 'success') throw Error();
  const event = parseEventLogs({
    abi,
    eventName: 'PaymentProcessed',
    logs: r.logs.filter((l) => getAddress(l.address) === address),
  }).find((log) => (log.args as unknown as { id: bigint }).id === BigInt(id));
  if (!event) throw Error();
  const t = (await c.readContract({ address, abi, functionName: 'getTask', args: [BigInt(id)] })) as {
    owner: Hex;
    boss: Hex;
    worker: Hex;
    brief: Hex;
    delivery: Hex;
    state: number;
  };
  if (t.owner !== d.deployer || getAddress(r.from) !== t.boss || t.state !== 2) throw Error();
  const client = new VaultClient(await liveBackend(role), role);
  const result = (await client.call('read_receipt', { id })) as { units: string; executed: string };
  const data = statement(
    {
      id,
      contract: address,
      txHash: hash,
      briefHash: t.brief,
      deliveryHash: t.delivery,
      worker: t.worker,
      workspace: t.owner,
      amount: formatUnits(BigInt(result.units), 6),
      executed: result.executed,
    },
    true,
  );
  mkdirSync(root('work/statements'), { recursive: true });
  const out = root('work/statements/task-' + id + '-' + Date.now() + '.json');
  writeFileSync(out, data, { mode: 0o600, flag: 'wx' });
  console.log('Private statement saved', out);
}
main()
  .then(() => process.exit(0))
  .catch(() => {
    console.error('Export stopped. Check role, task, payment hash and network.');
    process.exit(1);
  });
