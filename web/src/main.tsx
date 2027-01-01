import React, { useState, useReducer, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowUpRight,
  LockKeyhole,
  ShieldCheck,
  Check,
  CircleCheck,
  CircleDot,
  Copy,
  Eye,
  Play,
  Radio,
  ChevronRight,
  RotateCcw,
  Wallet,
  ArrowRight,
  ScanEye,
  UserRound,
  FileCheck2,
  Zap,
  LoaderCircle,
  X,
  ExternalLink,
  KeyRound,
  ChevronDown,
  Boxes,
} from 'lucide-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ZamaProvider, useConfidentialIsOperator } from '@zama-fhe/react-sdk';
import { roles, workers, short, contract, token, units, message, Identity } from './chain';
import { app as s, metrics, outputs, type Task } from './workspace';
import steps from './demo-script.json';
import '@fontsource-variable/inter';
import './style.css';
import './guide.css';
import { Modes, GasStrip, Sandbox } from './Guide';
import { v2 } from './chain';
import { Vault } from './Vault';
import { JudgePanel } from './JudgePanel';

const github = 'https://github.com/mumuAP/veil-agent-pay/tree/main';
const scan = 'https://testnet.bscscan.com/';
const q = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });
const captions = [
  'Workspace admin',
  'Payer',
  'Source discovery',
  'Brief writing',
  'Localization',
  'Spend review',
  'Public view',
];
const links = (url: string, children: ReactNode) => (
  <a href={url} target="_blank" rel="noreferrer">
    {children}
    <ArrowUpRight size={14} />
  </a>
);
const addr = (a: string) => links(scan + 'address/' + a, short(a));
const roleIcon = [UserRound, Boxes, ScanEye, FileCheck2, Radio, ShieldCheck, Eye];
function Agent({ i }: { i: number }) {
  const color = ['', '#66e5ba', '#9bb9ff', '#f3be64', '#c5a8fc'][i];
  return (
    <svg width="49" height="49" viewBox="0 0 56 56" aria-hidden="true">
      <rect x="1" y="1" width="54" height="54" rx="17" fill={color} opacity=".29" />
      <g stroke="#162e30" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
        {i === 1 ? (
          <path d="M18 18l-1-8 7 5 4-7 4 7 7-5-1 8" fill={color} />
        ) : (
          <>
            <path d="M28 19v-7" />
            <circle cx="28" cy="11" r="3" fill={color} />
          </>
        )}
        <rect x="9" y="26" width="38" height="10" rx="4" fill={color} />
        <rect x="13" y="18" width="30" height="24" rx="9" fill={color} />
        <rect x="17" y="23" width="22" height="13" rx="6" fill="#162e30" />
        {i === 3 ? (
          <path d="M21 30l2-2 2 2m6 0 2-2 2 2" stroke="#fff" fill="none" />
        ) : (
          <path d="M23 28v3m10-3v3" stroke="white" strokeWidth="3" />
        )}
        {i === 2 && (
          <>
            <circle cx="36" cy="33" r="6" fill="#cfeaff" fillOpacity=".5" />
            <path d="M41 38l5 5" strokeWidth="3" />
          </>
        )}
        {i === 4 && <path d="M12 25a16 16 0 0 1 32 0M44 33q0 10-12 9" fill="none" />}
      </g>
    </svg>
  );
}
function Mesh() {
  return (
    <svg className="mesh" viewBox="0 0 650 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="r">
          <stop stopColor="#38ab97" stopOpacity="0" />
          <stop offset=".45" stopColor="#72ffca" />
          <stop offset="1" stopColor="#54adff" />
        </linearGradient>
        <radialGradient id="a">
          <stop stopColor="#5affbf" stopOpacity=".33" />
          <stop offset="1" stopColor="#31b093" stopOpacity="0" />
        </radialGradient>
        <pattern id="dots" width="17" height="17" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r=".85" fill="#b2ffdc" opacity=".28" />
        </pattern>
      </defs>
      <rect x="100" width="550" height="270" fill="url(#dots)" />
      <circle cx="395" cy="140" r="198" fill="url(#a)" />
      {Array.from({ length: 35 }, (_, i) => (
        <path
          key={i}
          d={`M -8 ${120 + i * 5} C 170 ${365 - i * 7} 213 ${-110 + i * 5} 380 ${120 + i * 2} S 570 ${275 - i * 9} 693 ${18 + i * 6}`}
          stroke="url(#r)"
          opacity={0.21 + i * 0.013}
          fill="none"
          strokeWidth="1"
        />
      ))}
      <g transform="translate(391,135)">
        {[104, 87, 70].map((r, i) => (
          <circle
            key={r}
            r={r}
            stroke="#9af8d8"
            strokeOpacity=".42"
            strokeDasharray={i === 1 ? '2 6' : 'none'}
            fill="none"
          />
        ))}
        <path d="M0 -66 58 -34 58 34 0 66 -58 34 -58 -34Z" fill="#154e46" stroke="#83fac8" strokeWidth="1.5" />
        <path d="M0 -53 46 -26 46 26 0 53 -46 26 -46 -26Z" fill="#0d352f" stroke="#58ba99" />
        <path d="M-15 -6v-9a15 15 0 0 1 30 0v9" fill="none" stroke="#9affe0" strokeWidth="5" />
        <rect x="-23" y="-7" width="46" height="34" rx="8" fill="#87f6c4" />
        <circle cy="7" r="5" fill="#113b34" />
        <path d="M0 8v9" stroke="#113b34" strokeWidth="4" />
        {[
          [88, -55],
          [-90, 52],
          [51, 71],
          [-65, -56],
        ].map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} r="8" fill="#69edb7" opacity=".2" />
            <circle cx={x} cy={y} r="3" fill="#c0ffe7" />
          </g>
        ))}
      </g>
    </svg>
  );
}
function CopyButton({ a }: { a: string }) {
  const [ok, set] = useState(false);
  return (
    <button
      className="bare"
      title="Copy address"
      aria-label="Copy address"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(a);
          set(true);
          setTimeout(() => set(false), 1500);
        } catch {
          prompt('Copy this test address', a);
        }
      }}
    >
      {ok ? <Check /> : <Copy />}
    </button>
  );
}
function Operator() {
  const { data } = useConfidentialIsOperator(
    { address: token, holder: s.a[1], spender: contract },
    { refetchInterval: 30000 },
  );
  return <span>Operator · {data || s.allowed ? 'Active' : 'Not set'}</span>;
}
function OperatorStatus() {
  const [config, set] = useState<Awaited<ReturnType<Identity['config']>>>();
  useEffect(() => {
    let alive = true;
    void s.id
      .config(1)
      .then((x) => {
        if (alive) set(x);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [s.id]);
  return config ? (
    <ZamaProvider config={config}>
      <Operator />
    </ZamaProvider>
  ) : null;
}
function Act({
  id,
  label,
  fn,
  disabled = false,
}: {
  id: string;
  label: string;
  fn: () => Promise<unknown>;
  disabled?: boolean;
}) {
  return (
    <button
      className="primary"
      data-testid={'btn-' + id}
      disabled={disabled || s.busy || s.running || !s.online}
      onClick={() => void s.action(fn)}
    >
      {label}
      <ChevronRight size={16} />
    </button>
  );
}
function WorkerSelect() {
  return (
    <select
      aria-label="Select worker"
      data-testid="worker-select"
      value={s.worker}
      onChange={(e) => {
        s.worker = Number(e.target.value);
        s.change();
      }}
    >
      {workers.map((i) => (
        <option key={i} value={i}>
          {roles[i]}
        </option>
      ))}
    </select>
  );
}
function Controls() {
  const [amount, setAmount] = useState(s.role === 0 ? '1000' : '120');
  const [description, setDescription] = useState('Review the market brief');
  const [taskId, select] = useState('');
  const tasks = s.tasks.filter((t) =>
    s.role === 1 ? t.status === 'Completed' && t.w === s.worker : t.w === s.role && t.status === 'Posted',
  );
  const t = tasks.find((x) => x.id === taskId) ?? tasks[0];
  const picker = (
    <select aria-label="Task" data-testid="task-select" value={t?.id ?? ''} onChange={(e) => select(e.target.value)}>
      {tasks.length ? (
        tasks.map((x) => (
          <option key={x.id} value={x.id}>
            #{x.id} · {x.description}
          </option>
        ))
      ) : (
        <option>No eligible tasks</option>
      )}
    </select>
  );
  const input = (
    <label className="amount">
      <input
        data-testid="amount"
        aria-label="Amount"
        inputMode="decimal"
        placeholder="Amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <small>cUSDC</small>
    </label>
  );
  const i = s.role;
  return (
    <section className="panel">
      <div className="line">
        <h2>{roles[i]} controls</h2>
        <span className="muted">
          {addr(s.a[i])}
          <CopyButton a={s.a[i]} />
        </span>
      </div>
      <fieldset disabled={s.busy || s.running}>
        {i === 0 ? (
          <>
            <div className="row">
              <Act id="register" label="Register boss & workers" fn={() => s.register()} />
              <Act id="auditor" label="Set auditor" fn={() => s.auditor()} />
            </div>
            <div className="row">
              {input}
              <Act id="budget" label="Set budget cap" fn={() => s.caps([{ w: 0, n: units(amount) }])} />
            </div>
            <div className="row">
              <WorkerSelect />
              <Act id="worker-cap" label="Set worker cap" fn={() => s.caps([{ w: s.worker, n: units(amount) }])} />
            </div>
            {v2 && (
              <div className="row wrap">
                <Act id="max-task" label="Set max per task" fn={() => s.caps([{ w: -1, n: units(amount) }])} />
                <Act id="daily-cap" label="Set daily cap" fn={() => s.caps([{ w: -2, n: units(amount) }])} />
              </div>
            )}
            <p>
              The amount above sets the selected cap. Budget and worker limits are cumulative and default to zero.{' '}
              {v2 && 'Additional limits apply once set. Daily spending resets at midnight UTC.'}
            </p>
          </>
        ) : i === 1 ? (
          <>
            <div className="row">
              <Act id="fund" label="Fund boss" fn={() => s.fund()} />
              <Act id="approve" label="Approve contract" fn={() => s.approve()} />
            </div>
            <div className="row">
              <WorkerSelect />
              <input
                aria-label="Public task description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <Act id="post-task" label="Post task" fn={() => s.post(s.worker, description)} />
            </div>
            <div className="row">
              {picker}
              {input}
              <Act id="pay-task" label="Pay task" disabled={!t} fn={() => s.pay(t, units(amount))} />
            </div>
            <p>
              Funding shields mock USDC. Approval grants this contract operator access for one year. <OperatorStatus />
            </p>
          </>
        ) : workers.includes(i) ? (
          <>
            <div className="row">
              {picker}
              <Act id="complete-task" label="Complete task" disabled={!t} fn={() => s.complete(t)} />
            </div>
            <p>Only {roles[i]} can mark its assigned tasks complete. Agent work is simulated for this demo.</p>
          </>
        ) : (
          <p>
            {i === 5
              ? 'Review the encrypted workspace total. Individual earnings and limits are restricted.'
              : 'Explore public transaction links. This unassigned test address has no permission to read private amounts.'}
          </p>
        )}
      </fieldset>
    </section>
  );
}
function Access() {
  const [metric, set] = useState(0);
  const [w, worker] = useState(2);
  return (
    <section className="panel access" id="access-panel">
      <div className="line">
        <h2>Who can see what?</h2>
        <ShieldCheck />
      </div>
      <div className="rules">
        {[
          ['Worker', 'Own income and task receipts'],
          ['Boss', 'Worker earnings, payments, total and limits'],
          ['Owner', 'Total spending and limits'],
          ['Auditor', 'Total spending (differences can reveal one payment)'],
          ['Observer', 'Public activity only'],
        ].map(([k, v]) => (
          <div key={k}>
            <b>{k}</b>
            <span>{v}</span>
          </div>
        ))}
      </div>
      <h3>Try to decrypt as…</h3>
      <fieldset disabled={s.busy || s.running}>
        <div className="row">
          <select
            data-testid="access-metric"
            aria-label="Encrypted value"
            value={metric}
            onChange={(e) => set(Number(e.target.value))}
          >
            {metrics.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Whose income"
            disabled={![0, 1, 4].includes(metric)}
            value={w}
            onChange={(e) => worker(Number(e.target.value))}
          >
            {workers.map((i) => (
              <option key={i} value={i}>
                {roles[i]}
              </option>
            ))}
          </select>
        </div>
        <div className="row wrap">
          {roles.map((name, i) => (
            <button key={name} data-testid={'try-' + i} onClick={() => void s.action(() => s.decrypt(i, metric, w))}>
              {name}
            </button>
          ))}
        </div>
      </fieldset>
      {s.result && (
        <div className={'out ' + (s.denied ? 'warn' : '')}>
          {roles[s.role]} · {s.result}
        </div>
      )}
      <p>
        <b>What is public</b> · Addresses, descriptions, task status, payment count and timing. Comparing successive
        totals can reveal a single amount. Historical permissions cannot be revoked.
      </p>
    </section>
  );
}
function Decrypt() {
  return (
    <section className="panel">
      <div className="line">
        <h2>Private values</h2>
        <LockKeyhole />
      </div>
      <fieldset disabled={s.running || s.busy}>
        <div className="row">
          <select
            value={s.metric}
            aria-label="Value to decrypt"
            onChange={(e) => {
              s.metric = Number(e.target.value);
              s.change();
            }}
          >
            {metrics.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>
          {[0, 1, 4].includes(s.metric) && <WorkerSelect />}
          <Act id="decrypt" label="Decrypt" fn={() => s.decrypt(s.role, s.metric, s.worker)} />
        </div>
      </fieldset>
      <div data-testid="result" className={'out ' + (s.denied ? 'warn' : '')}>
        {s.result || (
          <>
            <LockKeyhole size={16} /> Encrypted · Sign to reveal
          </>
        )}
      </div>
    </section>
  );
}
function Ledger() {
  const [id, task] = useState(''),
    [reviewer, setReviewer] = useState('');
  return (
    <section className="panel">
      <div className="line">
        <h2>Task history</h2>
        <small>{s.count} payments on chain</small>
      </div>
      {v2 && (
        <fieldset disabled={s.running || s.busy}>
          <div className="row wrap">
            <input
              aria-label="Receipt task ID"
              placeholder="Task ID"
              inputMode="numeric"
              value={id}
              onChange={(e) => task(e.target.value.replace(/\D/g, ''))}
            />
            <Act id="receipt" label="Read receipt" disabled={!id} fn={() => s.openReceipt(id)} />
            {s.role === 1 && (
              <>
                <input
                  aria-label="Reviewer address"
                  placeholder="Reviewer address"
                  value={reviewer}
                  onChange={(e) => setReviewer(e.target.value)}
                />
                <Act
                  id="disclose"
                  label="Grant permanent access"
                  disabled={!id || !reviewer}
                  fn={() => s.disclose(id, reviewer)}
                />
              </>
            )}
          </div>
          <p>
            V2 receipts show the actual amount and whether any tokens moved. Each grant persists for that task. Use a
            separate reviewer without total access.
          </p>
        </fieldset>
      )}
      <div className="ledger">
        <table>
          <thead>
            <tr>
              {['Task', 'Worker', 'Status', 'Amount · cUSDC', 'Receipt'].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.tasks.map((t) => (
              <tr key={t.id}>
                <td>
                  <b>#{t.id}</b> {t.description}
                </td>
                <td>{roles[t.w]}</td>
                <td>
                  <span className={'tag ' + t.status}>{t.status}</span>
                </td>
                <td>
                  {s.revealed[t.id] ?? (
                    <button
                      className="bare"
                      title="Decrypt using the active role"
                      disabled={t.status !== 'Paid' || s.busy || s.running}
                      onClick={() => void s.action(() => s.decrypt(s.role, 1, t.w, t))}
                    >
                      <LockKeyhole />
                      Encrypted
                    </button>
                  )}
                </td>
                <td>{links(scan + 'tx/' + t.hash, short(t.hash))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!s.tasks.length && (
        <div className="empty">No tasks in this browser yet. Start a demo or post a task as Boss.</div>
      )}
      <p>
        Paid means processed, including zero. History shows tasks created in this browser. A receipt opens the public
        transaction. Historical reads may require an archive RPC.
      </p>
    </section>
  );
}
function Dashboard() {
  const [, render] = useReducer((x) => x + 1, 0);
  const active = s.running || s.busy;

  useEffect(() => s.subscribe(render), []);
  const step = steps[s.step - 1];
  return (
    <>
      <header>
        <div className="page nav">
          <div className="brand">
            <span className="logo">
              <svg viewBox="0 0 38 38" width="36">
                <path d="M4 7H12L19 19L26 7H34L19 33Z" fill="#7df6c6" />
                <path d="M15 7H23L19 14Z" fill="#fff" />
              </svg>
            </span>
            Veil Agent Pay
          </div>
          <div className="navlinks">
            <span className="chain">
              <i className={s.online ? 'live' : ''} />
              BNB Smart Chain Testnet · {v2 ? 'v2' : 'v1'}
            </span>
            {addr(contract)}
            <b className="git">{links(github, 'GitHub')}</b>
          </div>
        </div>
      </header>
      <main className="page">
        <JudgePanel />
        <Modes />
        <a className="read-link" href="?v=3">
          Open v3 vault →
        </a>
        <GasStrip />
        <a href="#access-panel" className="read-link">
          Try signed access checks · No gas ↓
        </a>
        <div className="hero">
          <Mesh />
          <div className="heroText">
            <div className="eyebrow">
              <span className="pulse" />{' '}
              {step ? 'LIVE DEMO   /   ' + String(s.step).padStart(2, '0') + ' OF 13' : 'ZAMA FHE   /   BNB CHAIN'}
            </div>
            <h1>{step ? step.title : 'Confidential agent payments'}</h1>
            <p>{step ? step.caption : 'Confidential payments between AI agents on BNB Chain, powered by Zama FHE'}</p>
            <div className="actions">
              {s.running ? (
                <>
                  <button data-testid="btn-next" disabled={!s.paused} className="mint" onClick={() => s.next()}>
                    {s.paused ? (
                      <>
                        <ArrowRight /> Next
                      </>
                    ) : (
                      <>
                        <LoaderCircle className="spin" /> Running demo
                      </>
                    )}
                  </button>
                  <span className="light">{roles[s.role]} view</span>
                </>
              ) : (
                <>
                  <button className="mint" disabled={active} data-testid="start-demo" onClick={() => void s.start()}>
                    <Play fill="currentColor" />
                    {s.done ? 'Run again' : 'Start demo'}
                  </button>
                  {s.step ? (
                    <>
                      <button className="outline" onClick={() => s.reset()} data-testid="reset">
                        <RotateCcw />
                        Reset view
                      </button>
                      {links(github, 'View repository')}
                    </>
                  ) : (
                    <div className="switch">
                      {['Demo mode', 'Try it yourself'].map((name, i) => (
                        <button
                          key={name}
                          disabled={active}
                          className={(s.mode === 'demo') === (i === 0) ? 'chosen' : ''}
                          data-testid={i ? 'mode-guest' : 'mode-demo'}
                          onClick={() => void s.modeSwitch(i ? 'guest' : 'demo')}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
          {step && <div className="track" style={{ width: (100 * s.step) / 13 + '%' }} />}
        </div>
        {s.mode !== 'demo' && (
          <section className="panel guest">
            <div className="line">
              <h2>
                <Wallet /> {s.mode === 'guest' ? 'Browser test wallet' : 'Connected test wallet'}
              </h2>
              <button
                disabled={active}
                data-testid="connect-wallet"
                onClick={() => void s.modeSwitch(s.mode === 'guest' ? 'injected' : 'guest')}
              >
                {s.mode === 'guest' ? 'Connect MetaMask' : 'Use browser wallet'}
              </button>
            </div>
            <p>
              Testnet only, no real value. Browser accounts stay in local storage. Never send real assets. Only use an
              external wallet dedicated to testing. Fund the owner, distribute gas, then use each role below.
            </p>
            <div className="row wrap">
              <code>{s.owner}</code>
              <CopyButton a={s.owner} />
              {links('https://ghostchain.io/faucet/bnb-testnet/', 'Free tBNB faucet')}
              <Act id="guest-gas" label="Distribute up to 0.00112 tBNB" fn={() => s.distribute()} />
            </div>
          </section>
        )}
        <section className="viewer">
          <span className="label">
            <Eye size={16} /> View as
          </span>
          <div className="tabs">
            {roles.map((name, i) => {
              const Icon = roleIcon[i];
              return (
                <button
                  key={name}
                  disabled={active}
                  className={s.role === i ? 'selected' : ''}
                  data-testid={'role-' + i}
                  onClick={() => s.view(i)}
                >
                  <Icon />
                  {name}
                </button>
              );
            })}
          </div>
        </section>
        <div className="line title">
          <h2>Agent workspace</h2>
          <div className="sub">
            {roles[s.role]} {addr(s.a[s.role])}
            <CopyButton a={s.a[s.role]} />
          </div>
        </div>
        <div className="cards">
          {[1, ...workers].map((i) => {
            const task = s.tasks.find((t) => t.w === i);
            return (
              <button
                key={i}
                data-testid={'agent-' + i}
                className={'card ' + (s.role === i ? 'on' : '')}
                disabled={active}
                onClick={() => s.view(i)}
              >
                <div className="agent">
                  <Agent i={i} />
                  <div>
                    <strong>{roles[i]}</strong>
                    <small>{captions[i]}</small>
                  </div>
                </div>
                <div className="mono">
                  {short(s.a[i])}
                  <span>{s.balances[i] ? Number(s.balances[i]).toFixed(6) + ' tBNB' : '…'}</span>
                </div>
                <div className="line cardfoot">
                  <span className={'tag ' + (i === 1 && s.allowed ? 'Paid' : (task?.status ?? ''))}>
                    <i />
                    {i === 1 ? (s.allowed ? 'Approved' : 'Payer') : (task?.status ?? 'Ready')}
                  </span>
                  <span>
                    <LockKeyhole size={13} /> Encrypted
                  </span>
                </div>
                {task && task.status !== 'Posted' && <small className="output">{outputs[i - 2]}</small>}
              </button>
            );
          })}
        </div>
        <div className="footnote">
          Agent work is simulated for this demo. Payments and decryption use the live testnet.
        </div>
        <div role="status" className={'status ' + (s.error || s.denied ? 'alert' : '')}>
          {active && !s.paused ? <LoaderCircle className="spin" /> : s.error ? <Radio /> : <CircleCheck />}
          <div>
            <strong>{s.error || s.result || s.note}</strong>
            {s.result && <small>{s.note}</small>}
          </div>
          {s.latest?.hash && links(scan + 'tx/' + s.latest.hash, short(s.latest.hash))}
          <button className="bare" disabled={active} title="Refresh balances" onClick={() => void s.init()}>
            <RotateCcw />
            Refresh
          </button>
        </div>
        {s.step > 0 && s.proof.length > 0 && (
          <div className="proofs">
            {s.proof
              .filter((x) => x.startsWith(roles[s.role] + ' · '))
              .slice(-2)
              .map((t, i) => (
                <span key={i}>{t}</span>
              ))}
          </div>
        )}
        <div className="cols">
          <div className="stack">
            <Controls key={s.role} />
            <Decrypt />
            <section className="panel cap">
              <h2>What if a payment exceeds the cap?</h2>
              <p>
                FHE cannot revert on an encrypted condition, so the contract uses select to pay 0 instead. The
                translation worker checks income before and after.
              </p>
              {s.role === 1 ? (
                <Act id="over-cap" label="Pay over the cap (demo)" fn={() => s.over()} />
              ) : (
                <button disabled={active} onClick={() => s.view(1)}>
                  Switch to Boss agent <ArrowRight />
                </button>
              )}
            </section>
          </div>
          <Access />
        </div>
        <Ledger />
        <section className="panel">
          <div className="line">
            <h2>Test gas</h2>
            <small>tBNB · Chain 97</small>
          </div>
          <div className="gas">
            {roles.slice(0, 6).map((r, i) => (
              <div key={r}>
                <b>{r}</b>
                <span>
                  {addr(s.a[i])}
                  <CopyButton a={s.a[i]} />
                </span>
                <strong>{s.balances[i] ?? '…'}</strong>
                {i < 5 &&
                  Number(s.balances[i]) < [0.00005, v2 ? 0.00088 : 0.00054, 0.000004, 0.000004, 0.000008][i] && (
                    <em>Low test gas</em>
                  )}
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="line">
            <h2>Transactions</h2>
            <small>Current session</small>
          </div>
          {!s.txs.length && <p>Confirmed testnet transactions and explorer links will appear here.</p>}
          {s.txs
            .slice()
            .reverse()
            .map((t, i) => (
              <div key={i} className="tx">
                <b>{t.name}</b>
                <span>{t.status}</span>
                <small>{t.gas && t.gas + ' gas'}</small>
                {t.hash && links(scan + 'tx/' + t.hash, short(t.hash))}
              </div>
            ))}
        </section>
        <footer>
          <div>{links(github, 'Veil Agent Pay on GitHub')} · BSC testnet only</div>Demo wallets are testnet-only
          throwaways and hold no value; anyone can use them. These shared identities are publicly reproducible. Anyone
          can sign for them, decrypt their demo values or spend their test tokens. Never send real funds. Use
          independent guest accounts for your own testing.
        </footer>
      </main>
      {(s.running || s.busy) && (
        <div className="caption">
          {step && s.running && <div className="page subtitle">{step.caption}</div>}
          <div className="page">
            <strong>{s.running ? 'STEP ' + s.step + ' / 13' : 'IN PROGRESS'}</strong>
            <span>{s.note.startsWith('Decryption delayed') ? s.note : s.result || s.note}</span>
            {s.latest?.hash && links(scan + 'tx/' + s.latest.hash, s.latest.status)}
            {s.paused && <button onClick={() => s.next()}>Next →</button>}
          </div>
        </div>
      )}
    </>
  );
}
declare global {
  interface Window {
    veilDemo: {
      start: () => Promise<void>;
      next: () => void;
      verify: (hash: import('viem').Hex) => Promise<void>;
      reset: () => void;
      state: () => ReturnType<typeof s.state>;
    };
  }
}
if (new URLSearchParams(location.search).get('v') === '3') {
  createRoot(document.getElementById('root')!).render(<Vault />);
} else if (new URLSearchParams(location.search).get('mode') === 'sandbox') {
  createRoot(document.getElementById('root')!).render(<Sandbox />);
} else {
  const mode = new URLSearchParams(location.search).get('demo');
  window.veilDemo = {
    start: () => s.start(mode === 'step'),
    next: () => s.next(),
    state: () => s.state(),
    verify: (hash) => s.verify(hash),
    reset: () => s.reset(),
  };
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && s.paused) s.next();
  });
  createRoot(document.getElementById('root')!).render(
    <QueryClientProvider client={q}>
      <Dashboard />
    </QueryClientProvider>,
  );
  void s.init().then(() => {
    if (mode === 'auto' || mode === 'step') void window.veilDemo.start();
  });
}
