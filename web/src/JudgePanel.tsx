import { useState } from 'react';
import { rpc } from './chain';
import './judge.css';

const vault = '0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260';
const token = '0xbd875fbc6048461f703691793049da082cef9e78';
const coprocessor = '0x24f6bbcd97e2fe90e43cb9c32b89a9828d8ece08';
const paymentProcessed = '0x719b031e64235876e478ff718aca76605499557fbc52ef88ed23c129ee34c942';
const confidentialTransfer = '0x67500e8d0ed826d2194f514dd0d8124f35648ab6e3fb5e6ed867134cffe661e9';
const trivialEncrypt = '0x063ccd1bba45151d91f6a418065047a3d048d058a922535747bb2b575a01d236';
const scan = 'https://testnet.bscscan.com/tx/';
const repo = 'https://github.com/mumuAP/veil-agent-pay/blob/main/';

export const payments = [
  {
    label: 'Task 1 · Research · first payment in the vault',
    outcome: 'Paid 100 (within the 120 per-task limit)',
    paid: true,
    hash: '0x2673add4e2e9c9432695ec09499f45d19474d839049e3d582470f5214dbb788a',
  },
  {
    label: 'Task 2 · Summary · first payment to this worker',
    outcome: 'Paid 80 (within the limit)',
    paid: true,
    hash: '0x22b5c1e6ed26d9cfb113f6b13f0c6bea535f35de1faaa77ed57d46c14a30c03d',
  },
  {
    label: 'Task 3 · Research · later payment',
    outcome: 'Paid 0 (requested 121, above the 120 per-task limit)',
    paid: false,
    hash: '0x3647933b218ace2eecd9e092736b05b0a7b29a241556bba05ed14ac4251dd861',
  },
] as const;

type Row = {
  status: string;
  gas: bigint;
  logs: number;
  vaultEvents: number;
  vaultDataEmpty: boolean;
  tokenEvents: number;
  tokenDataEmpty: boolean;
  trivial: number;
  trivialPlaintexts: string[];
  shape: string;
};

const words = (data: string) => {
  const hex = data.slice(2);
  const out: string[] = [];
  for (let i = 0; i + 64 <= hex.length; i += 64) out.push(hex.slice(i, i + 64));
  return out;
};

export async function observe(hash: `0x${string}`): Promise<Row> {
  if ((await rpc.getChainId()) !== 97) throw Error('wrong chain');
  const receipt = await rpc.getTransactionReceipt({ hash });
  const logs = receipt.logs;
  const vaultLogs = logs.filter((l) => l.address.toLowerCase() === vault && l.topics[0] === paymentProcessed);
  const tokenLogs = logs.filter((l) => l.address.toLowerCase() === token && l.topics[0] === confidentialTransfer);
  const trivials = logs.filter((l) => l.address.toLowerCase() === coprocessor && l.topics[0] === trivialEncrypt);
  return {
    status: receipt.status,
    gas: receipt.gasUsed,
    logs: logs.length,
    vaultEvents: vaultLogs.length,
    vaultDataEmpty: vaultLogs.every((l) => l.data === '0x' && l.topics.length === 4),
    tokenEvents: tokenLogs.length,
    tokenDataEmpty: tokenLogs.every((l) => l.data === '0x'),
    trivial: trivials.length,
    trivialPlaintexts: [...new Set(trivials.map((l) => BigInt('0x' + (words(l.data)[0] ?? '0')).toString()))],
    shape: logs
      .map(
        (l) =>
          l.address.slice(2, 6).toLowerCase() + '/' + (l.topics[0] ?? '').slice(2, 8) + '/' + (l.data.length - 2) / 2,
      )
      .join(' '),
  };
}

function ObserverCheck() {
  const [rows, setRows] = useState<Row[]>();
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const run = async () => {
    setState('loading');
    try {
      setRows(await Promise.all(payments.map((p) => observe(p.hash))));
      setState('idle');
    } catch {
      setState('error');
    }
  };
  return (
    <div className="observer">
      <h3>What can a public observer learn from the three v3 payments?</h3>
      <p>
        This check reads the three recorded payment receipts from the public BSC testnet RPC in your browser. It sends
        no transaction and needs no wallet. The outcome column comes from the archived signed reads, because the chain
        itself does not show it.
      </p>
      <button className="judge-button" onClick={() => void run()} disabled={state === 'loading'}>
        {state === 'loading' ? 'Reading BSC testnet…' : rows ? 'Run the observer check again' : 'Run observer check'}
      </button>
      {state === 'error' && (
        <p role="alert">The public RPC did not answer. Try again, or open the transactions on BscScan.</p>
      )}
      {rows && (
        <div aria-live="polite">
          <div className="judge-table">
            <table>
              <thead>
                <tr>
                  <th>Payment</th>
                  <th>Archived outcome</th>
                  <th>Public events</th>
                  <th>Logs</th>
                  <th>Gas used</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={payments[i].hash}>
                    <th>
                      <a href={scan + payments[i].hash} target="_blank" rel="noreferrer">
                        {payments[i].label} ↗
                      </a>
                    </th>
                    <td>{payments[i].outcome}</td>
                    <td>
                      {r.status === 'success' &&
                      r.vaultEvents === 1 &&
                      r.vaultDataEmpty &&
                      r.tokenEvents === 1 &&
                      r.tokenDataEmpty
                        ? 'Success · same event · no amounts'
                        : 'Unexpected'}
                    </td>
                    <td>{r.logs}</td>
                    <td>{r.gas.toLocaleString('en-US')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="findings">
            <li>
              <b>Events carry no amount.</b> All three payments succeeded and emitted the same vault event with four
              topics and empty data, plus one token transfer event that carries only a ciphertext handle.
            </li>
            <li>
              <b>Log counts differ, but follow setup, not outcome.</b> The first payment in a vault and the first
              payment to a worker create encrypted counters, which adds coprocessor events. In local runs with the same
              worker, later approved and later zero payments produced the same log count and the same event sequence.
            </li>
            <li className="warn">
              <b>Gas is lower for zero payments, and we do not claim otherwise.</b> On the public testnet receipts the
              zero payment used {rows[2].gas.toLocaleString('en-US')} gas, against {rows[1].gas.toLocaleString('en-US')}{' '}
              for the preceding paid one. Those two payments also differ in worker history. Local traces with the same
              worker still show a gap, because the mock coprocessor stores plaintext values and writing zero is cheaper.
              Whether the production coprocessor behaves the same way is not established, so an observer may be able to
              tell a zero payment from a paid one by gas. The amount itself is not revealed this way.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

export function JudgePanel({ compact = false }: { compact?: boolean }) {
  return (
    <section className={'judge' + (compact ? ' compact' : '')} id="judge" aria-labelledby="judge-title">
      <div className="judge-head">
        <span className="judge-kicker">FOR JUDGES · ABOUT 5 MINUTES · NO WALLET</span>
        <h2 id="judge-title">Judge quick path</h2>
        <p>
          Veil Agent Pay lets an owner fund AI-agent work from a vault while Zama FHE keeps fees and spending limits
          encrypted. Start here.
        </p>
      </div>
      <ol className="judge-steps">
        <li>
          <b>Watch the v3 demo</b> (2:43).{' '}
          <a href="demo-v3.mp4" target="_blank" rel="noreferrer">
            demo-v3.mp4 ↗
          </a>
        </li>
        <li>
          <b>Inspect the live v3 vault.</b> Pick Demo task #1 and type <code>Synthetic delivery 0</code> to check its
          delivery hash, then compare the auditor row for tasks 1 and 2. <a href="?v=3">Open the live vault →</a>
        </li>
        <li>
          <b>Try the spending limits.</b> In the simulated vault, press its button that processes every task: requests
          above a limit pay 0. <a href="?v=3&mode=sandbox">Open the simulated vault →</a>
        </li>
        <li>
          <b>Verify the contract.</b>{' '}
          <a
            href="https://sourcify.dev/server/repo-ui/97/0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260"
            target="_blank"
            rel="noreferrer"
          >
            Sourcify exact match ↗
          </a>{' '}
          ·{' '}
          <a href={'https://testnet.bscscan.com/address/' + vault} target="_blank" rel="noreferrer">
            BscScan ↗
          </a>
        </li>
        <li>
          <b>Run the observer check below</b>, then read the{' '}
          <a href={repo + 'JUDGE_EVIDENCE.md'} target="_blank" rel="noreferrer">
            judge evidence ↗
          </a>{' '}
          and run <code>npm test</code> (71 contract tests).
        </li>
      </ol>
      <ObserverCheck />
    </section>
  );
}
