import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  createPublicClient,
  http,
  getAddress,
  encodeFunctionData,
  parseEventLogs,
  formatEther,
  type Address,
  type Abi,
  type Hex,
  type TransactionReceipt,
} from 'viem';
import { bscTestnet } from 'viem/chains';
import { root, identity, encrypt, wallets } from './lib.js';
import { readJSON, deployment, abiFile, once } from '../../scripts/v3-budget.mjs';
import { urls, token } from '../../scripts/network.mjs';

export const roles = ['boss', 'worker-research', 'worker-summary'] as const;
export type Actor = (typeof roles)[number];
type Input = Record<string, unknown>;
export const writes = ['post_task', 'complete_task', 'pay_task'];
export const fields: Record<string, string[]> = {
  status: [],
  list_tasks: ['cursor'],
  post_task: ['worker', 'briefHash', 'requestId'],
  complete_task: ['id', 'deliveryHash', 'requestId'],
  pay_task: ['id', 'units', 'requestId'],
  read_receipt: ['id'],
};
export const schema = (f: string) =>
  f === 'worker'
    ? { type: 'string', enum: roles.slice(1) }
    : f.endsWith('Hash')
      ? { type: 'string', pattern: '^0x[0-9a-fA-F]{64}$' }
      : f === 'requestId'
        ? { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' }
        : { type: 'integer', minimum: 1, maximum: f === 'units' ? 120000000 : 2147483647 };
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
function requireValid(ok: unknown): asserts ok {
  if (!ok) throw Error('Rejected');
}
export type Backend = { scope: string; execute: (name: string, x: Input, request: string) => Promise<unknown> };
export class VaultClient {
  private calls = 0;
  private pending = new Map<string, Promise<unknown>>();
  constructor(
    readonly backend: Backend,
    readonly role: Actor,
    readonly write = false,
    readonly limit = 20,
  ) {
    requireValid(roles.includes(role) && Number.isInteger(limit) && limit > 0 && limit <= 40);
  }
  async call(name: string, x: Input = {}) {
    requireValid(
      ++this.calls <= this.limit && Object.hasOwn(fields, name) && x && typeof x === 'object' && !Array.isArray(x),
    );
    const allowed = fields[name];
    requireValid(Object.keys(x).every((k) => allowed.includes(k)));
    for (const k of allowed) {
      const v = x[k];
      if (k === 'cursor' && v === undefined) continue;
      const spec = schema(k);
      if (spec.pattern)
        requireValid(typeof v === 'string' && new RegExp(spec.pattern).test(v) && v !== '0x' + '0'.repeat(64));
      else if (spec.enum) requireValid(spec.enum.includes(v as Actor));
      else requireValid(typeof v === 'number' && Number.isSafeInteger(v) && v >= 1 && v <= spec.maximum!);
    }
    const isWrite = writes.includes(name);
    if (isWrite) requireValid(this.write && (name === 'complete_task' ? this.role !== 'boss' : this.role === 'boss'));
    if (!isWrite) return this.backend.execute(name, x, '');
    const key = digest(JSON.stringify([this.backend.scope, this.role, x.requestId]));
    const fingerprint = digest(JSON.stringify([name, allowed.map((k) => x[k])]));
    const dir = root('work/mcp-requests');
    mkdirSync(dir, { recursive: true });
    const file = dir + '/' + key,
      result = file + '.result';
    if (existsSync(file)) {
      requireValid(readFileSync(file, 'utf8') === fingerprint);
      if (this.pending.has(key)) return this.pending.get(key);
      requireValid(existsSync(result));
      return JSON.parse(readFileSync(result, 'utf8')) as unknown;
    }
    writeFileSync(file, fingerprint, { flag: 'wx' });
    const pending = this.backend.execute(name, x, key).then((value) => {
      writeFileSync(result, JSON.stringify(value), { flag: 'wx' });
      return value;
    });
    this.pending.set(key, pending);
    return pending;
  }
}
export async function liveBackend(role: Actor): Promise<Backend> {
  requireValid(roles.includes(role));
  const d = readJSON(deployment),
    address = getAddress(d.VeilAgentVaultV3),
    owner = getAddress(d.deployer);
  const accounts = d.funding.accounts;
  const sender = getAddress(accounts[role].address);
  const abi = readJSON(abiFile) as Abi;
  const url = urls[0];
  const c = createPublicClient({ chain: bscTestnet, transport: http(url, { timeout: 20000, retryCount: 0 }) });
  requireValid(
    d.chainId === 97 &&
      (await c.getChainId()) === 97 &&
      address === getAddress('0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260') &&
      owner === '0x7283827653b904fCee2B085a4bfcE1575D5780dd',
  );
  const read = (functionName: string, args: unknown[] = []) => c.readContract({ address, abi, functionName, args });
  requireValid((await read('token')) === token);
  const task = async (id: bigint) => {
    const t = (await read('getTask', [id])) as {
      owner: Address;
      boss: Address;
      worker: Address;
      brief: Hex;
      delivery: Hex;
      state: number;
    };
    return t.owner === owner
      ? { id: Number(id), boss: t.boss, worker: t.worker, brief: t.brief, delivery: t.delivery, state: t.state }
      : null;
  };
  return {
    scope: '97:' + address + ':' + owner,
    async execute(name, x, key) {
      requireValid((await c.getChainId()) === 97);
      const [boss, until, paused, , payments, closed] = (await read('workspace', [owner])) as [
        Address,
        number,
        boolean,
        Address,
        bigint,
        bigint,
      ];
      if (name === 'status')
        return {
          chain: 97,
          address,
          owner,
          boss,
          until,
          paused,
          payments: String(payments),
          closed: String(closed),
          actor: sender,
        };
      if (name === 'list_tasks') {
        const high = Number(await read('taskCount')),
          start = Number(x.cursor ?? 1);
        const rows = [];
        for (let i = start; i <= Math.min(high, start + 9); i++) {
          const t = await task(BigInt(i));
          if (t) rows.push(t);
        }
        return { rows, next: start + 10 <= high ? start + 10 : null };
      }
      const id = BigInt(Number(x.id ?? 0)),
        t = id ? await task(id) : null;
      if (id) requireValid(t && (role === 'boss' ? t.boss === sender : t.worker === sender));
      if (name === 'read_receipt') {
        requireValid(t?.state === 2);
        const [amt, ok] = (await read('getReceipt', [id])) as [Hex, Hex];
        const user = identity({ client: c, url }, wallets()[role]);
        try {
          requireValid(user.address === sender);
          const values = await user.sdk.decryption.decryptValues(
            [amt, ok].map((encryptedValue) => ({ encryptedValue, contractAddress: address })),
            { timeout: 120000 },
          );
          requireValid(values[amt] !== undefined && values[ok] !== undefined);
          return { id: x.id, units: String(values[amt]), executed: String(values[ok]) };
        } finally {
          await user.sdk.terminate();
        }
      }
      requireValid(!paused && getAddress(wallets()[role].address) === sender);
      if (role === 'boss') requireValid(sender === boss && BigInt(until) > (await c.getBlock()).timestamp);
      const price = await c.getGasPrice();
      const envelope = name === 'pay_task' ? 3000000n : 300000n;
      requireValid(
        price > 0n && price <= 200000000n && (await c.getBalance({ address: sender })) >= (price * envelope * 3n) / 2n,
      );
      const r: TransactionReceipt = await once(
        c,
        'mcp-' + key,
        role,
        async () => {
          let fn: string, args: unknown[];
          if (name === 'post_task') {
            fn = 'postTaskFor';
            args = [owner, getAddress(accounts[String(x.worker)].address), x.briefHash, 'Agent task'];
          } else if (name === 'complete_task') {
            requireValid(t?.state === 0);
            fn = 'completeTask';
            args = [id, x.deliveryHash];
          } else {
            requireValid(name === 'pay_task' && t?.state === 1);
            const user = identity({ client: c, url }, wallets()[role]);
            try {
              const proof = await encrypt(user, address, [BigInt(Number(x.units))]);
              fn = 'payTask';
              args = [id, proof.encryptedValues[0], proof.inputProof];
            } finally {
              await user.sdk.terminate();
            }
          }
          return { to: address, data: encodeFunctionData({ abi, functionName: fn, args }) };
        },
        String(price),
      );
      const log = parseEventLogs({ abi, logs: r.logs.filter((l) => getAddress(l.address) === address) })[0];
      return {
        id: Number((log.args as unknown as { id: bigint }).id),
        hash: r.transactionHash,
        feeTBNB: formatEther(r.gasUsed * r.effectiveGasPrice),
      };
    },
  };
}
