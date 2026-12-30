import { createInterface } from 'node:readline';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { root } from './lib.js';
import { VaultClient, fields, schema, writes, roles, liveBackend, type Actor, type Backend } from './vault-client.js';

const args = process.argv.slice(2);
const role = (args.find((s) => s.startsWith('--role='))?.slice(7) ?? 'boss') as Actor;
const write = args.includes('--allow-write');
const sim = args.find((s) => s.startsWith('--simulation='))?.slice(13);
if (!roles.includes(role) || (sim !== undefined && !/^[a-zA-Z0-9_-]{1,50}$/.test(sim))) process.exit(2);
const tools = Object.entries(fields).map(([name, keys]) => ({
  name,
  description:
    (sim ? 'SIMULATION. ' : 'BSC testnet 97. ') +
    (
      {
        status: 'Read delegation and pause status.',
        list_tasks: 'List up to ten task commitments from a cursor.',
        post_task: 'Post a hashed brief for a registered worker.',
        complete_task: 'Commit your assigned task delivery hash.',
        pay_task: 'Pay in six-decimal base units. A mined payment may transfer zero.',
        read_receipt: 'Sign a private read. Returns plaintext to the client.',
      } as Record<string, string>
    )[name],
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    required: keys.filter((k) => k !== 'cursor'),
    properties: Object.fromEntries(keys.map((k) => [k, schema(k)])),
  },
  annotations: { readOnlyHint: !writes.includes(name) },
}));
function simulation(group: string): Backend {
  mkdirSync(root('work'), { recursive: true });
  const file = root('work/synthetic-' + group + '.json');
  return {
    scope: 'simulation:' + group,
    async execute(name, x) {
      const rows = existsSync(file)
        ? (JSON.parse(readFileSync(file, 'utf8')) as { id: number; worker: string; state: number; units?: number }[])
        : [];
      const item = rows.find((t) => t.id === x.id);
      if (name === 'status') return { simulation: true, role, count: rows.length };
      if (name === 'list_tasks')
        return { simulation: true, rows: rows.map(({ id, state, worker }) => ({ id, state, worker })) };
      if (name === 'post_task') rows.push({ id: rows.length + 1, worker: String(x.worker), state: 0 });
      else if (name === 'complete_task' && item?.worker === role && item.state === 0) item.state = 1;
      else if (name === 'pay_task' && item?.state === 1) {
        item.units = Number(x.units);
        item.state = 2;
      } else if (name === 'read_receipt' && item?.state === 2 && (role === 'boss' || item.worker === role))
        return { simulation: true, id: item.id, units: item.units, executed: true };
      else throw Error('Invalid simulation request');
      writeFileSync(file, JSON.stringify(rows));
      return { simulation: true, id: item?.id ?? rows.length };
    },
  };
}
let client: VaultClient | undefined;
const send = (value: unknown) => process.stdout.write(JSON.stringify(value) + '\n');
console.log = console.warn = console.error = () => {};
const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of input) {
  let id: unknown = null;
  try {
    if (line.length > 16384) throw Error();
    const req = JSON.parse(line);
    if (req.jsonrpc !== '2.0') throw Error();
    if (req.id === undefined) continue;
    if (!Number.isSafeInteger(req.id) && typeof req.id !== 'string') throw Error();
    id = req.id;
    let result;
    if (req.method === 'initialize') {
      const version = req.params?.protocolVersion;
      result = {
        protocolVersion: ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'].includes(version)
          ? version
          : '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'veil-vault', version: '3.0.0' },
      };
    } else if (req.method === 'ping') result = {};
    else if (req.method === 'tools/list') result = { tools };
    else if (req.method === 'tools/call') {
      try {
        client ??= new VaultClient(sim ? simulation(sim) : await liveBackend(role), role, write);
        const value = await client.call(req.params.name, req.params.arguments ?? {});
        result = { content: [{ type: 'text', text: JSON.stringify(value) }] };
      } catch {
        result = {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'Request denied or incomplete. Check role, permissions and journal before retrying.',
            },
          ],
        };
      }
    } else {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } });
      continue;
    }
    send({ jsonrpc: '2.0', id, result });
  } catch {
    send({ jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid request' } });
  }
}
