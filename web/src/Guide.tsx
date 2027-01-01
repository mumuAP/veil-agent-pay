import { JudgePanel } from './JudgePanel';
import { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, Play, Pause, RotateCcw } from 'lucide-react';
import { rpc, roles, contract, v2 } from './chain';
import { publicActor } from './demo-identities.js';
import { formatEther, parseAbi, zeroAddress } from 'viem';
import { app } from './workspace';
const sandboxLink = './?mode=sandbox';
export function Modes({ simulated = false }: { simulated?: boolean }) {
  return (
    <nav className="switcher" aria-label="Execution mode">
      <a href="./" aria-current={!simulated ? 'page' : undefined} data-testid="live-mode">
        Live BSC Testnet
      </a>
      <a href={sandboxLink} aria-current={simulated ? 'page' : undefined} data-testid="sandbox-mode">
        Zero-Gas Guided Sandbox
      </a>
    </nav>
  );
}
export function GasStrip() {
  const [snapshot, setSnapshot] = useState<{ balances: string[]; runs: number; at: string; slow: boolean }>();
  const [problem, setProblem] = useState('');
  useEffect(() => {
    let stopped = false,
      timer: number;
    const read = async () => {
      const started = Date.now();
      const warning = window.setTimeout(() => {
        if (!stopped) setProblem('The testnet is responding slowly.');
      }, 9500);
      try {
        const addresses = ['demo-owner', 'boss', 'worker-research', 'worker-summary', 'worker-translation'].map(
          (r) => publicActor(r).address,
        );
        const [price, balances, boss] = await Promise.all([
          rpc.getGasPrice(),
          Promise.all(addresses.map((address) => rpc.getBalance({ address }))),
          rpc.readContract({
            address: contract,
            abi: parseAbi(['function bossOf(address) view returns(address)']),
            functionName: 'bossOf',
            args: [addresses[0]],
          }),
        ]);
        const first = boss === zeroAddress;
        const per = v2 ? 8800000 : 5400000;
        const needs = [first ? (v2 ? 3200000 : 2150000) : 0, per + (first ? 900000 : 0), 40000, 40000, 80000];
        const runs = balances.some((b, i) => b < price * BigInt(needs[i]))
          ? 0
          : Math.min(
              ...balances
                .slice(1)
                .map((b, i) => 1 + Number((b / price - BigInt(needs[i + 1])) / BigInt(i ? needs[i + 1] : per))),
            );
        if (!stopped) {
          setSnapshot({
            balances: balances.map((b) => Number(formatEther(b)).toFixed(7)),
            runs,
            at: new Date().toLocaleTimeString(),
            slow: Date.now() - started > 9500,
          });
          setProblem('');
        }
      } catch {
        if (!stopped) setProblem('Live balances unavailable.');
      } finally {
        clearTimeout(warning);
        if (!stopped) timer = window.setTimeout(read, 30000);
      }
    };
    void read();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);
  const reason =
    problem ||
    (snapshot?.slow
      ? 'Slow testnet responses.'
      : snapshot?.runs === 0
        ? 'Shared test gas is low.'
        : /network|retry|test gas|insufficient|timeout/i.test(app.error + ' ' + app.note)
          ? 'Live service delayed.'
          : '');
  return (
    <section className="gasbar" aria-label="Shared demo gas">
      <div>
        <b>Shared demo · tBNB</b>
        <small>{snapshot ? (problem ? 'Last known · ' : 'Updated ') + snapshot.at : 'Checking balances…'}</small>
      </div>
      {snapshot &&
        [0, 1, 2, 3, 4].map((i) => (
          <div key={i}>
            <small>{roles[i]}</small>
            <strong>{snapshot.balances[i]}</strong>
          </div>
        ))}
      <div title="Gas estimate at current price, assuming valid approvals and sufficient shielded funds after setup.">
        <b>{snapshot && !problem ? '≈ ' + snapshot.runs + ' runs' : 'Runs pending'}</b>
        <small>Gas estimate · 30s refresh</small>
      </div>
      {reason && (
        <aside role="status">
          {reason} <a href={sandboxLink}>Try the zero-gas sandbox →</a>
        </aside>
      )}
    </section>
  );
}
const scenes = [
  [
    'Private fees, public work',
    'Follow a purchase through an offline v2 model. Values are illustrative. No wallet, signatures or FHE services are used.',
  ],
  [
    'Build the team',
    'The owner appoints a boss, three workers and a totals auditor. A separate reviewer will see just one receipt.',
  ],
  [
    'Set encrypted limits',
    'Adjust the two policy sliders. The live contract uses encrypted comparisons. Here you can see the arithmetic.',
  ],
  [
    'Prepare the funds',
    'The boss starts with 3,000 mock tokens and grants operator access. No funds leave your browser.',
  ],
  [
    'Assign and complete',
    'Research finds sources, Summary prepares a brief and Translation localizes it. Each worker marks one job complete.',
  ],
  [
    'Pay the agents',
    'Check both lifetime caps, the single-task maximum and daily budget. Only actual transfers count.',
  ],
  ['Read my income', 'Research opens its own earnings and latest receipt.'],
  ['Test a private boundary', 'Research requests Summary’s earnings. A different worker has no grant.'],
  [
    'Audit one receipt',
    'A totals auditor can compare snapshots. The boss instead gives a separate reviewer only receipt #1, without any total access.',
  ],
  ['Check owner access', 'The owner sees limits and spending but cannot directly read a worker’s earnings.'],
  ['See the public record', 'Observers see participants, status and timing. Paid includes zero settlements.'],
  [
    'Challenge the policy',
    'An injected instruction requests more than the task maximum. A second fee would exceed today’s cap by one. Retry it tomorrow as a new task.',
  ],
  [
    'Settlement complete',
    'Midnight UTC restores daily room while lifetime spending persists. Switch to Live for signed access checks on real testnet data.',
  ],
];
export function Sandbox() {
  const [step, move] = useState(1),
    [play, setPlay] = useState(false);
  const [max, limit] = useState(150),
    [daily, cap] = useState(260);
  useEffect(() => {
    if (!play) return;
    if (step === 13) {
      setPlay(false);
      return;
    }
    const t = setTimeout(
      () => move((s) => Math.min(s + 1, 13)),
      new URLSearchParams(location.search).get('speed') === 'fast' ? 500 : 4200,
    );
    return () => clearTimeout(t);
  }, [play, step]);
  let total = 0,
    used = 0;
  const income = [0, 0, 0];
  function settle(i: number, n: number) {
    const paid = n <= max && used + n <= daily && total + n <= 5000 && income[i] + n <= 1500 ? n : 0;
    used += paid;
    total += paid;
    income[i] += paid;
    return paid;
  }
  const amounts = [120, 80, 50],
    paid = amounts.map((n, i) => settle(i, n));
  const dayOne = total,
    attack = settle(2, max + 1),
    test = daily - used + 1;
  const blocked = settle(2, test);
  used = 0;
  const tomorrow = settle(2, test);
  const highlights = [
    '13 steps · local simulation',
    '1 owner · 1 boss · 3 workers',
    'Lifetime caps · 5,000 team / 1,500 each',
    '3,000 mock cUSDC',
    '3 tasks completed',
    dayOne + ' cUSDC credited',
    'Research income · ' + paid[0],
    'Access denied · Summary income',
    'Receipt #1 · ' + paid[0] + ' · executed = ' + (paid[0] > 0) + ' · #2 denied',
    'Spent ' + dayOne + ' · Individual income denied',
    '3 processed · amounts hidden',
    'Over task cap · ' + attack + ' paid',
    total + ' mock cUSDC over two UTC days',
  ];
  const [title, caption] = scenes[step - 1];
  return (
    <div className="simulation">
      <header className="simlabel">SIMULATED SANDBOX (NO ON-CHAIN TX)</header>
      <main className="page">
        <JudgePanel />
        <Modes simulated />
        <section className="simhero">
          <div className="eyebrow">VEIL AGENT PAY　 /　 V2　 ·　 STEP {step} OF 13</div>
          <h1>{title}</h1>
          <p>{caption}</p>
          <strong aria-live="polite" data-testid="sim-result">
            {highlights[step - 1]}
          </strong>
          <progress value={step} max="13" aria-label="Guide progress" />
        </section>
        <div className="simnav">
          <button
            onClick={() => {
              setPlay(false);
              move(1);
              limit(150);
              cap(260);
            }}
          >
            <RotateCcw />
            Reset
          </button>
          <button
            disabled={step === 1}
            onClick={() => {
              setPlay(false);
              move(step - 1);
            }}
          >
            <ChevronLeft />
            Back
          </button>
          <button data-testid="sim-play" disabled={step === 13} onClick={() => setPlay(!play)}>
            {play ? <Pause /> : <Play />}
            {play ? 'Pause' : 'Auto play'}
          </button>
          <button
            className="mint"
            data-testid="sim-next"
            disabled={step === 13}
            onClick={() => {
              setPlay(false);
              move(step + 1);
            }}
          >
            Next <ArrowRight />
          </button>
        </div>
        <div className="simgrid">
          <section className="panel">
            <h2>Policy lab</h2>
            <label>
              Max per task · {max}
              <input
                aria-label="Simulated task limit"
                type="range"
                min="120"
                max="180"
                step="10"
                value={max}
                onChange={(e) => limit(+e.target.value)}
              />
            </label>
            <label>
              Daily cap · {daily}
              <input
                aria-label="Simulated daily cap"
                type="range"
                min="200"
                max="270"
                step="10"
                value={daily}
                onChange={(e) => cap(+e.target.value)}
              />
            </label>
            <p>Replay with different limits. Try 200 per day. Values use mock cUSDC.</p>
          </section>
          <section className="panel">
            <h2>{step >= 12 ? 'UTC rollover' : 'Task ledger'}</h2>
            {step < 12 ? (
              amounts.map((n, i) => (
                <div key={i} className="simrow">
                  <b>{roles[i + 2]}</b>
                  <span>
                    {step < 5
                      ? 'Waiting'
                      : step === 5
                        ? 'Completed'
                        : step === 11
                          ? 'Paid · encrypted'
                          : n + ' requested → ' + paid[i] + ' paid'}
                  </span>
                </div>
              ))
            ) : (
              <>
                <div className="simrow">
                  Injected fee · {max + 1}
                  <b>{attack} paid</b>
                </div>
                <div className="simrow">
                  Day 1 · fee {test}
                  <b>{blocked} paid</b>
                </div>
                <div className="simrow">
                  Day 2 · new task<b>{tomorrow} paid</b>
                </div>
              </>
            )}
            <p>
              {step >= 12
                ? 'Day 1 spent ' + dayOne + '. Day 2 starts at zero.'
                : 'Illustrative outcomes only. No live receipts.'}
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
