import {
  type Address,
  type Hex,
  type Abi,
  formatEther,
  parseEther,
  parseAbi,
  getAddress,
  parseEventLogs,
  zeroAddress,
  zeroHash,
} from 'viem';
import {
  Identity,
  v2,
  abi,
  contract,
  token,
  underlying,
  roles,
  workers,
  read,
  rpc,
  message,
  display,
  injected,
} from './chain';
import steps from './demo-script.json';

export type Task = {
  id: string;
  w: number;
  status: 'Posted' | 'Completed' | 'Paid';
  description: string;
  hash: Hex;
  block?: string;
  time: string;
};
type Tx = { name: string; role: string; status: string; hash?: Hex; gas?: string; fee?: string; block?: string };
const texts = [
  'Find three sources on private payments',
  'Summarize the research brief',
  'Translate the brief into Spanish',
];
export const outputs = [
  '3 sources curated on encrypted settlement.',
  'Brief ready · 3 key findings extracted.',
  'Spanish version ready for review.',
];
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const one = 1000000n;
const tokenAbi = parseAbi([
  'function mint(address,uint256)',
  'function isOperator(address,address) view returns (bool)',
  'function setOperator(address,uint48)',
  'function confidentialBalanceOf(address) view returns (bytes32)',
  'function balanceOf(address) view returns (uint256)',
]);
export const metrics = [
  'Income',
  'Last payment',
  'Total spent',
  'Budget cap',
  'Worker cap',
  ...(v2 ? ['Max per task', 'Daily cap', 'Spent today'] : []),
] as const;
const getters = [
  'getEarned',
  'getLastPayment',
  'getTotalSpent',
  'getBudgetCap',
  'getWorkerCap',
  'getMaxPerTask',
  'getDailyCap',
  'getDailySpent',
];
const needWorker = (metric: number) => [0, 1, 4].includes(metric);
const deny = 'Access denied: you are not allowed to decrypt this value';
export class Workspace {
  id = new Identity();
  role = 0;
  worker = 2;
  metric = 2;
  tasks: Task[] = [];
  txs: Tx[] = [];
  balances: string[] = [];
  online = false;
  busy = false;
  running = false;
  step = 0;
  paused = false;
  done = false;
  error = '';
  note = 'Checking the testnet connection…';
  result = '';
  denied = false;
  revealed: Record<string, string> = {};
  proof: string[] = [];
  count = '—';
  allowed = false;
  private resume?: () => void;
  private listeners = new Set<() => void>();
  private current: Task[] = [];
  private epoch = 0;
  get a() {
    return this.id.addresses;
  }
  get owner() {
    return this.a[0];
  }
  get key() {
    return 'veil:tasks:97:' + contract + ':' + this.owner;
  }
  get mode() {
    return this.id.mode;
  }
  get latest() {
    return this.txs.at(-1);
  }
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  change = () => {
    this.listeners.forEach((f) => f());
  };
  notify(t: string) {
    this.note = t;
    this.change();
  }
  view(i: number) {
    this.role = i;
    this.result = '';
    this.error = '';
    this.denied = false;
    this.revealed = {};
    this.metric = i === 0 || i === 5 ? 2 : 0;
    if (workers.includes(i)) this.worker = i;
    this.change();
  }
  async refresh() {
    const id = this.id;
    const [count, balances, allowed] = await Promise.all([
      read('paymentCount', [this.owner]),
      Promise.all(this.a.slice(0, 6).map((address) => rpc.getBalance({ address }))),
      this.operator(),
    ]);
    if (id !== this.id) return;
    this.count = String(count);
    this.balances = balances.map(formatEtherSafe);
    this.allowed = allowed;
    this.change();
  }
  async init() {
    const current = ++this.epoch;
    this.id.onRetry = (text) => this.notify(text);
    this.online = false;
    this.tasks = [];
    this.count = '—';
    this.balances = [];
    this.allowed = false;
    this.notify('Checking BSC testnet…');
    try {
      await this.id.check();
      if (current !== this.epoch) return;
      const saved: Task[] = JSON.parse(localStorage.getItem(this.key) || '[]');
      this.tasks = saved.filter((t) => workers.includes(t.w) && /^0x[\da-f]{64}$/i.test(t.hash)).slice(0, 40);
      await this.refresh();
      if (current !== this.epoch) return;
      this.online = true;
      this.error = '';
      this.notify('Connected to BSC testnet · Chain 97');
    } catch (e) {
      this.error = message(e);
      this.notify('Network check failed. Retry to enable transactions.');
    }
  }
  async modeSwitch(mode: 'demo' | 'guest' | 'injected') {
    if (this.busy || this.running) return;
    this.busy = true;
    this.change();
    try {
      const id = mode === 'injected' ? await injected() : new Identity(mode);
      this.id.dispose();
      this.id = id;
      this.reset();
      await this.init();
    } catch (e) {
      this.error = message(e);
    } finally {
      this.busy = false;
      this.change();
    }
  }
  async action(work: () => Promise<unknown>) {
    if (this.busy || this.running) return;
    this.error = '';
    this.result = '';
    this.denied = false;
    this.busy = true;
    this.change();
    try {
      if (!this.online) throw Error('Connect to BSC testnet first.');
      await work();
      await this.refresh();
    } catch (e) {
      this.error = message(e);
      this.note = 'Action stopped. Review the last receipt before retrying.';
    } finally {
      this.busy = false;
      this.change();
    }
  }
  async receipt(tx: Tx, hash: Hex) {
    Object.assign(tx, { hash, status: 'Submitted' });
    this.notify(tx.name + ' · Submitted');
    const r = await rpc.waitForTransactionReceipt({ hash, timeout: 120000, confirmations: 1 });
    tx.gas = String(r.gasUsed);
    tx.fee = formatEther(r.gasUsed * r.effectiveGasPrice);
    tx.block = String(r.blockNumber);
    tx.status = r.status === 'success' ? 'Confirmed' : 'Reverted';
    this.notify(tx.name + ' · ' + tx.status);
    if (r.status !== 'success') throw Error('Transaction reverted. Review the active workspace.');
    return r;
  }
  pending(i: number, name: string) {
    const tx: Tx = { name, role: roles[i], status: 'Awaiting signature' };
    this.txs.push(tx);
    this.notify(name + ' · Awaiting signature');
    return tx;
  }
  async send(i: number, fn: string, args: unknown[], name: string, address: Address = contract, iface: Abi = abi) {
    if (i > 4 || !this.online || (await rpc.getChainId()) !== 97) throw Error('Wrong signer or testnet.');
    const wallet = await this.id.signer(i);
    const req = { address, abi: iface, functionName: fn, args, account: wallet.account };
    const gas = await rpc.estimateContractGas(req);
    const tx = this.pending(i, name);
    try {
      const hash = await wallet.writeContract({ ...req, gas: (gas * 12n) / 10n });
      return await this.receipt(tx, hash);
    } catch (e) {
      if (!tx.hash) tx.status = 'Not sent';
      throw e;
    }
  }
  async register() {
    const [b, all] = await Promise.all([
      read('bossOf', [this.owner]) as Promise<Address>,
      read('workersOf', [this.owner]) as Promise<Address[]>,
    ]);
    if (b !== zeroAddress && b !== this.a[1]) throw Error('Unexpected boss in this workspace. Registration stopped.');
    let changed = false;
    if (b === zeroAddress) {
      await this.send(0, 'setBoss', [this.a[1]], 'Register boss');
      changed = true;
    }
    for (const w of workers) {
      if (!all.includes(this.a[w])) {
        await this.send(0, 'addWorker', [this.a[w], roles[w].toLowerCase()], 'Register ' + roles[w]);
        changed = true;
      } else {
        const [, active] = (await read('workerInfo', [this.owner, this.a[w]])) as [string, boolean];
        if (!active) {
          await this.send(0, 'setWorkerActive', [this.a[w], true], 'Enable ' + roles[w]);
          changed = true;
        }
      }
    }
    this.notify(changed ? 'Boss and three workers registered' : 'Boss and workers already registered');
  }
  async auditor() {
    if ((await read('auditorOf', [this.owner])) === this.a[5]) {
      this.notify('Roles already registered · Auditor active');
      return;
    }
    await this.send(0, 'setAuditor', [this.a[5]], 'Assign auditor');
  }
  async handle(m: number, w: number, block?: bigint) {
    return (await read(getters[m], needWorker(m) ? [this.owner, this.a[w]] : [this.owner], block)) as Hex;
  }
  async value(i: number, m: number, w: number) {
    const h = await this.handle(m, w);
    return h === zeroHash ? 0n : this.id.open(i, h);
  }
  async caps(values: { w: number; n: bigint }[]) {
    if (!values.length) {
      this.notify('Encrypted limits already cover this run');
      return;
    }
    this.notify('Encrypting limits · First load downloads the FHE public key');
    const enc = await this.id.encrypt(
      0,
      values.map((x) => x.n),
    );
    for (const [index, { w }] of values.entries()) {
      const args = [enc.encryptedValues[index], enc.inputProof];
      if (w === -1) await this.send(0, 'setMaxPerTask', args, 'Encrypted task maximum');
      else if (w === -2) await this.send(0, 'setDailyCap', args, 'Encrypted daily cap');
      else if (w) await this.send(0, 'setWorkerCap', [this.a[w], ...args], roles[w] + ' · Encrypted cap');
      else await this.send(0, 'setBudgetCap', args, 'Encrypted budget');
    }
  }
  async prepareCaps() {
    this.notify('Checking current encrypted limits and usage…');
    const list = [0, ...workers];
    const [caps, usage] = await Promise.all([
      Promise.all(list.map((w) => this.handle(w ? 4 : 3, w))),
      Promise.all(list.map((w) => this.handle(w ? 0 : 2, w))),
    ]);
    const readMany = async (i: number, handles: Hex[]) => {
      const unique = [...new Set(handles.filter((h) => h !== zeroHash))];
      if (!unique.length) return handles.map(() => 0n);
      const result = await this.id.retryRead(async () =>
        (await this.id.sdk(i)).decryption.decryptValues(
          unique.map((encryptedValue) => ({ encryptedValue, contractAddress: contract })),
          { timeout: 150000 },
        ),
      );
      return handles.map((h) => (h === zeroHash ? 0n : BigInt(String(result[h]))));
    };
    const [limits, earnings] = await Promise.all([readMany(0, [...caps, usage[0]]), readMany(1, usage.slice(1))]);
    const values = [];
    for (const [i, w] of list.entries()) {
      const prior = i ? earnings[i - 1] : limits[4];
      if (limits[i] < prior + (w ? 120n : 250n) * one) values.push({ w, n: prior + (w ? 1500n : 5000n) * one });
    }
    if (v2) {
      const [single, daily, spent] = await readMany(0, await Promise.all([5, 6, 7].map((m) => this.handle(m, 0))));
      if (single < 120n * one) values.push({ w: -1, n: 150n * one });
      if (daily < spent + 250n * one) values.push({ w: -2, n: spent + 1500n * one });
    }
    await this.caps(values);
  }
  async operator() {
    return rpc.readContract({ address: token, abi: tokenAbi, functionName: 'isOperator', args: [this.a[1], contract] });
  }
  async approve() {
    if (await this.operator()) {
      this.allowed = true;
      this.notify('Operator approval already active');
      return;
    }
    await this.send(
      1,
      'setOperator',
      [contract, Math.floor(Date.now() / 1000) + 31536000],
      'Authorize payment contract',
      token,
      tokenAbi,
    );
    this.allowed = true;
  }
  async fund() {
    const a = this.a[1];
    this.notify('Checking the boss’s confidential balance…');
    const sdk = await this.id.sdk(1);
    const wrap = sdk.createWrappedToken(token);
    const h = await rpc.readContract({
      address: token,
      abi: tokenAbi,
      functionName: 'confidentialBalanceOf',
      args: [a],
    });
    const balance = h === zeroHash ? 0n : await this.id.retryRead(() => wrap.balanceOf(a));
    if (balance >= 250n * one) {
      this.notify('Existing shielded funds are sufficient');
      return;
    }
    const target = 3000n * one - balance;
    const liquid = await rpc.readContract({ address: underlying, abi: tokenAbi, functionName: 'balanceOf', args: [a] });
    if (liquid < target) await this.send(1, 'mint', [a, target - liquid], 'Mint test USDC', underlying, tokenAbi);
    let pending = this.pending(1, 'Shield test USDC');
    const hashes: [Tx, Hex][] = [];
    const out = await wrap.shield(target, {
      onApprovalSubmitted: (h) => {
        pending.name = 'Approve test USDC';
        pending.hash = h;
        pending.status = 'Submitted';
        hashes.push([pending, h]);
        pending = this.pending(1, 'Shield test USDC');
      },
      onShieldSubmitted: (h) => {
        pending.hash = h;
        pending.status = 'Submitted';
        this.notify('Shield test USDC · Submitted');
      },
    });
    for (const [tx, hash] of hashes) await this.receipt(tx, hash);
    await this.receipt(pending, out.txHash);
  }
  save() {
    localStorage.setItem(this.key, JSON.stringify(this.tasks.slice(0, 40)));
    this.change();
  }
  async post(w: number, description: string) {
    if (!description.trim() || description.length > 160)
      throw Error('Enter a public task description, up to 160 characters.');
    const r = await this.send(1, 'postTaskFor', [this.owner, this.a[w], description], 'Post · ' + roles[w]);
    const [event] = parseEventLogs({
      abi: parseAbi([
        'event TaskPosted(uint256 indexed taskId,address indexed owner,address indexed worker,address boss,string description)',
      ]),
      logs: r.logs.filter((l) => getAddress(l.address) === contract),
    });
    if (!event || event.args.owner !== this.owner || event.args.worker !== this.a[w])
      throw Error('Task event mismatch.');
    const t: Task = {
      id: String(event.args.taskId),
      w,
      description,
      status: 'Posted',
      hash: r.transactionHash,
      time: new Date().toISOString(),
    };
    this.tasks.unshift(t);
    this.save();
    return t;
  }
  async validate(t: Task, status: number) {
    const state = (await read('getTask', [BigInt(t.id)])) as {
      owner: Address;
      boss: Address;
      worker: Address;
      status: number;
    };
    if (
      state.owner !== this.owner ||
      state.boss !== this.a[1] ||
      state.worker !== this.a[t.w] ||
      state.status !== status
    )
      throw Error('This task has changed. Check the workspace before proceeding.');
  }
  async complete(t: Task) {
    if (this.role !== t.w) throw Error('Select the assigned worker.');
    await this.validate(t, 0);
    const r = await this.send(t.w, 'completeTask', [BigInt(t.id)], 'Complete · ' + roles[t.w]);
    t.hash = r.transactionHash;
    t.status = 'Completed';
    this.save();
    this.notify(outputs[t.w - 2]);
  }
  async pay(t: Task, n: bigint, prepared?: { h: Hex; proof: Hex }) {
    await this.validate(t, 1);
    if (!prepared) this.notify('Encrypting payment · Generating an input proof');
    const enc =
      prepared ?? (await this.id.encrypt(1, [n]).then((r) => ({ h: r.encryptedValues[0], proof: r.inputProof })));
    if (!enc?.h || !enc.proof || enc.proof === '0x')
      throw Error('Encryption proof missing. Payment was not submitted.');
    const r = await this.send(1, 'payTask', [BigInt(t.id), enc.h, enc.proof], 'Pay · ' + roles[t.w]);
    t.hash = r.transactionHash;
    t.status = 'Paid';
    t.block = String(r.blockNumber);
    this.save();
  }
  async decrypt(i: number, m: number, w: number, t?: Task, expectDeny = false) {
    this.view(i);
    this.worker = w;
    this.metric = m;
    this.notify('Requesting a signed decryption permit for ' + roles[i] + '…');
    if (t && v2) return this.openReceipt(t.id);
    const h = await this.handle(m, w, t?.block ? BigInt(t.block) : undefined);
    try {
      const val = await this.id.open(i, h);
      if (expectDeny) throw Error('Unexpected access. Privacy check failed.');
      const label = t ? 'Task #' + t.id : metrics[m] + (needWorker(m) ? ' · ' + roles[w] : '');
      this.result = label + ' · ' + display(val) + ' cUSDC';
      if (t) this.revealed[t.id] = display(val);
      this.notify('Decryption successful · ' + roles[i]);
      if (this.running) this.proof.push(roles[i] + ' · ' + this.result);
      return val;
    } catch (e) {
      if (message(e) !== deny) throw e;
      this.denied = true;
      this.result = deny;
      if (this.running) this.proof.push(roles[i] + ' · ' + metrics[m] + ' · denied');
      this.notify('Access denied · Zama ACL');
      if (this.running && !expectDeny) throw e;
    }
  }
  async openReceipt(id: string) {
    const i = this.role;
    const [amount, executed] = (await read('getReceipt', [BigInt(id)])) as readonly [Hex, Hex];
    const out = await this.id.retryRead(async () =>
      (await this.id.sdk(i)).decryption.decryptValues(
        [amount, executed].map((encryptedValue) => ({ encryptedValue, contractAddress: contract })),
        { timeout: 150000 },
      ),
    );
    if (out[amount] === undefined || out[executed] === undefined) throw Error('Missing receipt');
    this.result =
      'Task #' + id + ' · ' + display(BigInt(String(out[amount]))) + ' cUSDC · executed = ' + String(out[executed]);
    this.revealed[id] = this.result;
    this.notify('Signed receipt read · ' + roles[i]);
  }
  async disclose(id: string, to: string) {
    if (this.role !== 1 || !v2) throw Error('Select the v2 boss first.');
    const reviewer = getAddress(to);
    if (!window.confirm('Permanently grant ' + reviewer + ' access to the amount and outcome of task #' + id + '?'))
      return;
    await this.send(1, 'discloseTask', [BigInt(id), reviewer], 'Disclose task #' + id);
  }
  async over() {
    const w = 4;
    this.view(1);
    this.worker = w;
    this.notify('Checking encrypted worker cap and current income…');
    const [prior, cap] = await Promise.all([this.value(w, 0, w), this.value(1, 4, w)]);
    if (cap === 0n || cap + one >= 2n ** 64n) throw Error('Set a finite, positive translation cap first.');
    const t = await this.post(w, 'Translate the appendix · Cap test');
    this.view(w);
    await this.complete(t);
    this.view(1);
    await this.pay(t, cap + one);
    this.view(w);
    this.notify('Comparing translation income before and after settlement…');
    const last = await this.value(w, 1, w);
    const after = await this.value(w, 0, w);
    if (last !== 0n || after !== prior) throw Error('Zero-settlement check failed.');
    this.revealed[t.id] = '0';
    this.result = '0 cUSDC paid · Income ' + display(prior) + ' → ' + display(after);
    this.proof.push(this.result);
    this.notify('Transaction confirmed · Worker income unchanged');
  }
  // Re-read a confirmed translation settlement without ever posting another task.
  async verify(hash: Hex) {
    if (this.running || this.busy || this.mode !== 'demo') return;
    this.reset();
    this.running = true;
    this.step = 12;
    this.view(4);
    this.notify('Verifying a confirmed payment · No new transaction');
    try {
      const r = await rpc.getTransactionReceipt({ hash });
      if (r.status !== 'success' || !r.to || getAddress(r.to) !== contract || getAddress(r.from) !== this.a[1])
        throw Error('Unexpected payment receipt.');
      const [log] = parseEventLogs({
        abi: parseAbi(['event PaymentProcessed(uint256 indexed taskId,address indexed owner,address indexed worker)']),
        logs: r.logs.filter((l) => getAddress(l.address) === contract),
      });
      if (!log || log.args.owner !== this.owner || log.args.worker !== this.a[4])
        throw Error('Wrong workspace or worker.');
      const id = String(log.args.taskId);
      const onchain = (await read('getTask', [log.args.taskId])) as { description: string };
      const task: Task = {
        id,
        w: 4,
        status: 'Paid',
        description: onchain.description,
        hash,
        block: String(r.blockNumber),
        time: new Date().toISOString(),
      };
      const previous = await this.handle(0, 4, r.blockNumber - 1n);
      const prior = previous === zeroHash ? 0n : await this.id.open(4, previous);
      const last = await this.id.open(4, await this.handle(1, 4, r.blockNumber));
      const after = await this.id.open(4, await this.handle(0, 4, r.blockNumber));
      if (last !== 0n || prior !== after) throw Error('Zero settlement not verified.');
      this.current = [task];
      this.tasks = [task, ...this.tasks.filter((t) => t.id !== id)];
      this.result = '0 cUSDC paid · Income ' + display(prior) + ' → ' + display(after);
      this.proof.push(this.result);
      this.revealed[id] = '0';
      this.notify('Confirmed receipt · Income unchanged');
      await wait(2400);
      this.step = 13;
      await this.refresh();
      this.done = true;
      this.notify('Receipt verified · No repeat payment');
      console.log('[demo] done');
    } catch (e) {
      this.error = message(e);
      console.log('[demo] error: ' + this.error);
    } finally {
      this.running = false;
      this.change();
    }
  }

  async checkGas() {
    const first = (await read('bossOf', [this.owner])) === zeroAddress;
    const price = await rpc.getGasPrice();
    for (const [i, gas] of [
      first ? (v2 ? 3200000 : 2150000) : 0,
      v2 ? (first ? 9700000 : 8800000) : first ? 6300000 : 5400000,
      40000,
      40000,
      80000,
    ].entries()) {
      if ((await rpc.getBalance({ address: this.a[i] })) < BigInt(gas) * price)
        throw Error(roles[i] + ' needs more test gas. Fund this role before starting.');
    }
  }
  async distribute() {
    if (this.mode === 'demo') throw Error('Only guest wallets can distribute gas here.');
    for (const i of [1, 2, 3, 4]) {
      const to = this.a[i],
        amount = parseEther(i === 1 ? '0.001' : '0.00004') - (await rpc.getBalance({ address: to }));
      if (amount <= 0n) continue;
      const wallet = await this.id.signer(0);
      const tx = this.pending(0, 'Send test gas · ' + roles[i]);
      await this.receipt(tx, await wallet.sendTransaction({ to, value: amount }));
    }
    this.notify('Guest agents funded with test gas');
  }
  state() {
    return {
      step: this.step,
      paused: this.paused,
      running: this.running,
      done: this.done,
      error: this.error,
      note: this.note,
      result: this.result,
      owner: this.owner,
      proof: [...this.proof],
      transactions: this.txs.map((t) => ({ ...t })),
      tasks: this.current.map((t) => t.id),
    };
  }
  reset() {
    if (this.running) return;
    this.done = false;
    this.step = 0;
    this.paused = false;
    this.current = [];
    this.txs = [];
    this.proof = [];
    this.view(0);
    this.notify('Ready for a new run. Existing on-chain history is preserved.');
  }
  next() {
    this.resume?.();
  }
  private async perform(k: number) {
    switch (k) {
      case 1:
        await this.checkGas();
        this.notify('Ready · All transfers use BSC testnet');
        break;
      case 2:
        this.view(0);
        await this.register();
        await this.auditor();
        break;
      case 3:
        await this.prepareCaps();
        break;
      case 4:
        this.view(1);
        await this.fund();
        await this.approve();
        break;
      case 5:
        for (const w of workers) this.current.push(await this.post(w, texts[w - 2]));
        for (const t of this.current) {
          this.view(t.w);
          await this.complete(t);
        }
        break;
      case 6: {
        this.view(1);
        this.notify('Encrypting three payments in one proof…');
        const amounts = [120n, 80n, 50n].map((n) => n * one);
        const enc = await this.id.encrypt(1, amounts);
        for (const [i, t] of this.current.entries())
          await this.pay(t, amounts[i], { h: enc.encryptedValues[i], proof: enc.inputProof });
        break;
      }
      case 7:
        await this.decrypt(2, 0, 2);
        break;
      case 8:
        await this.decrypt(2, 0, 3, undefined, true);
        break;
      case 9:
        await this.decrypt(5, 2, 2);
        await wait(1600);
        await this.decrypt(5, 0, 2, undefined, true);
        break;
      case 10:
        await this.decrypt(0, 2, 2);
        await wait(1600);
        await this.decrypt(0, 0, 2, undefined, true);
        break;
      case 11:
        this.view(6);
        this.notify('Public receipts show participants and status. Transfer values stay encrypted.');
        break;
      case 12:
        await this.over();
        this.current.push(this.tasks[0]);
        break;
      case 13:
        await this.refresh();
        this.notify('Four payments processed · Three access checks denied · One zero settlement');
        break;
    }
  }
  async start(stepMode = false) {
    if (this.running || this.busy) return;
    if (this.mode !== 'demo') await this.modeSwitch('demo');
    if (this.id.mode !== 'demo') return;
    this.reset();
    this.running = true;
    this.change();
    try {
      if (!this.online) await this.init();
      if (!this.online) throw Error('Testnet connection required.');
      const speed = new URLSearchParams(location.search).get('speed');
      const delay = speed === 'fast' ? 850 : speed === 'slow' ? 6500 : 4000;
      for (let k = 1; k <= steps.length; k++) {
        const started = Date.now();
        this.step = k;
        console.log('[demo] step ' + k + ': ' + steps[k - 1].title);
        this.change();
        await this.perform(k);
        this.change();
        window.dispatchEvent(new CustomEvent('veil:step', { detail: k }));
        if (k < steps.length && stepMode) {
          this.paused = true;
          this.change();
          await new Promise<void>((res) => {
            this.resume = res;
          });
          this.resume = undefined;
          this.paused = false;
        } else
          await wait(Math.max(speed === 'slow' ? 3500 : speed === 'fast' ? 750 : 1800, delay - (Date.now() - started)));
      }
      this.done = true;
      console.log('[demo] done');
    } catch (e) {
      this.error = message(e);
      console.log('[demo] error: ' + this.error);
    } finally {
      this.running = false;
      this.paused = false;
      this.change();
    }
  }
}
function formatEtherSafe(value: bigint) {
  return formatEther(value);
}
export const app = new Workspace();
