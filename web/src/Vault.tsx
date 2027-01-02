import { useEffect, useState } from 'react';
import { getAddress, keccak256, stringToHex, zeroHash, parseAbi, type Address, type Abi, type Hex } from 'viem';
import { rpc, short } from './chain';
import { simulate, scenario } from './vault-model';
import deployment from '../../deployed/bscTestnet-v3.json';
import contractAbi from '../../abi/VeilAgentVaultV3.json';
import './vault.css';
import { JudgePanel } from './JudgePanel';
import { lazy, Suspense } from 'react';
const VaultWallet = lazy(() => import('./VaultWallet').then((m) => ({ default: m.VaultWallet })));

const address = getAddress(deployment.VeilAgentVaultV3),
  owner = getAddress(deployment.deployer);
const acl = '0x9Adac873Ae2f737AF011f0778305Cff0B220ac36';
const abi = contractAbi as Abi;
const scan = 'https://testnet.bscscan.com/address/';
const names = ['Research', 'Summary'];
function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="vstat">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}
function Lab() {
  const [step, move] = useState(0),
    [single, setSingle] = useState(scenario.single),
    [daily, setDaily] = useState(scenario.daily);
  const { balance, spent, rows, canSeal } = simulate(single, daily, step);
  return (
    <>
      <div className="vstats">
        <Tile label="Vault · mock tokens" value={String(balance)} />
        <Tile label="Spent today" value={String(spent)} />
        <Tile label="Audit threshold" value={canSeal ? 'Met · wait 60s' : 'Not met'} />
      </div>
      <div className="vsplit">
        <section className="panel">
          <h2>Set spending limits</h2>
          <p>
            Simulated owner deposit of 500. The lifetime limit is 400, with 180 per worker. Change either slider to
            replay this UTC day.
          </p>
          <label>
            Maximum per task · {single}
            <input
              aria-label="Task limit"
              type="range"
              min="0"
              max="200"
              value={single}
              onChange={(e) => setSingle(Number(e.target.value))}
            />
          </label>
          <label>
            Daily cap · {daily}
            <input
              aria-label="Daily limit"
              type="range"
              min="0"
              max="400"
              value={daily}
              onChange={(e) => setDaily(Number(e.target.value))}
            />
          </label>
          <div className="row wrap">
            <button
              onClick={() => {
                move(0);
                setSingle(scenario.single);
                setDaily(scenario.daily);
              }}
            >
              Reset
            </button>
            <button className="primary" disabled={step === scenario.payments.length} onClick={() => move(step + 1)}>
              Process next
            </button>
            <button onClick={() => move(scenario.payments.length)}>Run all</button>
          </div>
        </section>
        <section className="panel">
          <h2>Simulated receipts · {step} / 5</h2>
          <div aria-live="polite">
            {rows.length === 0 ? (
              <p>Process a task to see its request and actual payout. A rejected amount creates a zero receipt.</p>
            ) : (
              rows.map((r) => (
                <div className="simrow" key={r.id}>
                  <span>
                    #{r.id} {names[r.worker]} · {r.request} requested
                  </span>
                  <b className={r.executed ? 'yes' : 'no'}>{r.amount} paid</b>
                </div>
              ))
            )}
          </div>
          <p>
            Three processed tasks across two workers meet the participation threshold. Zero payments also count. The
            live owner must wait at least one minute before sealing.
          </p>
        </section>
      </div>
    </>
  );
}
async function audit(id: number) {
  if ((await rpc.getChainId()) !== 97) throw Error();
  const blockNumber = await rpc.getBlockNumber({ cacheTime: 0 });
  const read = (functionName: string, args: unknown[]) =>
    rpc.readContract({ address, abi, functionName, args, blockNumber });
  const [ws, totals, task] = (await Promise.all([
    read('workspace', [owner]),
    read('totals', [owner]),
    read('getTask', [BigInt(id)]),
  ])) as [
    [Address, number, boolean, Address, bigint, bigint],
    Hex[],
    { owner: Address; worker: Address; boss: Address; delivery: Hex; brief: Hex; state: number; label: string },
  ];
  if (task.owner !== owner) throw Error();
  const [boss, until, paused, auditor, payments, closed] = ws;
  const [amount, flag] = task.state === 2 ? ((await read('getReceipt', [BigInt(id)])) as Hex[]) : [zeroHash, zeroHash];
  const snap = closed ? ((await read('snapshots', [owner, closed])) as [Address, bigint, bigint, bigint, Hex]) : null;
  const handles = [amount, flag, totals[1], snap?.[4] ?? zeroHash];
  const rows = [];
  const roles: [string, Address][] = [
    ['Owner', owner],
    ['Boss', boss],
    ['Worker', task.worker],
    ['Auditor', auditor],
  ];
  for (const [name, actor] of roles) {
    const allowed = await Promise.all(
      handles.map((h) =>
        h === zeroHash
          ? null
          : rpc.readContract({
              address: acl,
              abi: parseAbi(['function isAllowed(bytes32,address) view returns(bool)']),
              functionName: 'isAllowed',
              args: [h, actor],
              blockNumber,
            }),
      ),
    );
    rows.push({ name, actor, allowed });
  }
  return { blockNumber, task, until, paused, payments, snap, closed, rows, balance: totals[0] };
}
function Live() {
  const [id, select] = useState(1),
    [rev, reload] = useState(0),
    [data, show] = useState<Awaited<ReturnType<typeof audit>>>(),
    [error, fail] = useState(false);
  const [input, set] = useState(''),
    [now, clock] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => clock(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    let active = true;
    show(undefined);
    fail(false);
    void audit(id)
      .then((r) => {
        if (active) show(r);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [id, rev]);
  const left = data ? Math.max(Math.ceil(data.until - now / 1000), 0) : 0;
  return (
    <>
      <section className="row wrap vbar">
        <b>CLI workspace</b>
        <a href={scan + owner}>{short(owner)}</a>
        <select
          aria-label="Task"
          value={id}
          onChange={(e) => {
            select(Number(e.target.value));
            set('');
          }}
        >
          {[1, 2, 3, 4].map((n) => (
            <option value={n} key={n}>
              Demo task #{n}
            </option>
          ))}
        </select>
        <button onClick={() => reload(rev + 1)}>Refresh</button>
      </section>
      {error ? (
        <p role="alert">Live reads unavailable. Refresh or open the simulated vault.</p>
      ) : !data ? (
        <p role="status">Reading the vault and Zama ACL…</p>
      ) : (
        <>
          <div className="vstats">
            <Tile label="Vault · encrypted balance" value={short(data.balance)} />
            <Tile label="Payment controls" value={data.paused ? 'Paused' : 'Active'} />
            <Tile
              label="Delegation remaining"
              value={
                left
                  ? Math.floor(left / 3600) + 'h ' + Math.floor((left % 3600) / 60) + 'm ' + (left % 60) + 's'
                  : 'Expired'
              }
            />
          </div>
          <div className="vsplit">
            <section className="panel">
              <h2>
                Task #{id} · {['Posted', 'Completed', 'Processed', 'Cancelled'][data.task.state]}
              </h2>
              <p>{data.task.label} · Synthetic work on BSC testnet</p>
              <small>Brief commitment</small>
              <code>{data.task.brief}</code>
              <small>Delivery commitment</small>
              <code>{data.task.delivery}</code>
              <input
                aria-label="Delivery text"
                placeholder={'Try Synthetic delivery ' + (id - 1)}
                value={input}
                onChange={(e) => set(e.target.value)}
              />
              <p aria-live="polite">
                {!input
                  ? 'Check exact UTF-8 text locally with Keccak-256.'
                  : keccak256(stringToHex(input)) === data.task.delivery
                    ? 'Delivery matches'
                    : 'Different delivery'}
              </p>
            </section>
            <section className="panel">
              <h2>Audit period · {String(data.closed)} sealed</h2>
              {data.snap && (
                <>
                  <p>
                    Last snapshot · {String(data.snap[1])} processed tasks · auditor {short(data.snap[0])}
                  </p>
                  <small>Encrypted snapshot</small>
                  <code>{data.snap[4]}</code>
                  <p>Sealed {new Date(Number(data.snap[3]) * 1000).toUTCString()}</p>
                </>
              )}
              <p>
                {String(data.payments)} lifetime settlements. A period needs at least 60 seconds, three settlements and
                two workers. Its total can include zero transfers.
              </p>
            </section>
          </div>
          <section className="panel">
            <h2>Who can decrypt what?</h2>
            <p>
              Public ACL check at block {String(data.blockNumber)}. Yes means an on-chain grant. Reading plaintext also
              requires a valid permit and a responsive relayer.
            </p>
            <div className="vtable">
              <table>
                <thead>
                  <tr>
                    {['Role', 'Amount', 'Executed', 'Live total', 'Last snapshot'].map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.name}>
                      <th>
                        <a href={scan + r.actor}>
                          {r.name} · {short(r.actor)}
                        </a>
                      </th>
                      {r.allowed.map((ok, i) => (
                        <td key={i} className={ok ? 'yes' : ''}>
                          {ok === null ? 'N/A' : ok ? 'Yes' : 'No'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
export function Vault() {
  const mode = new URLSearchParams(location.search).get('mode');
  const simulated = mode === 'sandbox';
  const wallet = mode === 'wallet';
  return (
    <div className="vault">
      {simulated && <header className="simlabel">SIMULATED VAULT (NO ON-CHAIN TX)</header>}
      {wallet && <header className="simlabel">OPTIONAL WALLET · NO FUNDING KEYS IN THIS PAGE</header>}
      <main className="page">
        <nav className="switcher">
          <a href="./">← V2 workspace</a>
          <a aria-current={!simulated && !wallet ? 'page' : undefined} href="?v=3">
            Live vault
          </a>
          <a aria-current={simulated ? 'page' : undefined} href="?v=3&mode=sandbox">
            Simulated vault
          </a>
          <a aria-current={wallet ? 'page' : undefined} href="?v=3&mode=wallet">
            Wallet payment
          </a>
        </nav>
        {wallet && (
          <Suspense fallback={<p>Loading wallet payment…</p>}>
            <VaultWallet />
          </Suspense>
        )}
        <JudgePanel compact />
        <div className="simhero">
          <div className="eyebrow">
            VEIL AGENT PAY　/　V3　·　
            {simulated ? 'SIMULATED' : wallet ? 'OPTIONAL WALLET' : 'BSC TESTNET 97 · READ ONLY'}
          </div>
          <h1>Owner-funded vault</h1>
          <p>
            The owner holds withdrawal rights. A delegated boss can only settle assigned work within encrypted limits.
          </p>
          {!simulated && !wallet && <a href={scan + address}>Contract · {short(address)} ↗</a>}
        </div>
        {simulated ? <Lab /> : wallet ? null : <Live />}
      </main>
    </div>
  );
}
