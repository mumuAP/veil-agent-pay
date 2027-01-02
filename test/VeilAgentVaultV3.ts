import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { network } from 'hardhat';
import {
  encodeFunctionData,
  parseAbi,
  zeroAddress,
  zeroHash,
  keccak256,
  stringToHex,
  getAddress,
  type Hex,
  type Address,
} from 'viem';

void describe('VeilAgentVaultV3', async () => {
  const { viem, fhevm } = await network.create();
  const client = await viem.getPublicClient();
  const [owner, boss, a, b, auditor, next, other, reader] = (await viem.getWalletClients()).map((w) =>
    getAddress(w.account.address),
  );
  const brief = keccak256(stringToHex('brief')),
    delivery = keccak256(stringToHex('delivery'));
  const acl = /not allowed|not authorized|unauthorized|permission|not permitted|acl|access denied/i;
  const now = async () => (await client.getBlock()).timestamp;
  const tick = async (time: bigint) => {
    const tc = await viem.getTestClient();
    await tc.setNextBlockTimestamp({ timestamp: time });
    await tc.mine({ blocks: 1 });
  };
  const max = (1n << 64n) - 1n;
  async function fixture(funds = 500n, ceiling = 400n, single = 120n, daily = 210n, cap = 180n) {
    const token = await viem.deployContract('MockConfidentialToken');
    const v = await viem.deployContract('VeilAgentVaultV3', [token.address]);
    const enc = async (value: bigint, userAddress = owner, contractAddress = v.address) => {
      const q = await fhevm.helpers.encryptUint64({ value, userAddress, contractAddress });
      return [q.externalEuint64, q.inputProof] as const;
    };
    const dec = (euint64: Hex, userAddress = owner, contractAddress = v.address) =>
      fhevm.helpers.decryptUint64({ euint64, userAddress, contractAddress });
    const flag = (ebool: Hex, userAddress: Address) =>
      fhevm.helpers.decryptBool({ ebool, userAddress, contractAddress: v.address });
    const limit = async (kind: number, n: bigint) => v.write.setLimit([kind, ...(await enc(n))]);
    const delegate = async (w = boss) => v.write.delegate([w, Number(await now()) + 300000]);
    await delegate();
    await v.write.setAuditor([auditor]);
    for (const w of [a, b]) {
      await v.write.setWorker([w, true]);
      await v.write.setWorkerCap([w, ...(await enc(cap))]);
    }
    await limit(0, ceiling);
    await limit(1, single);
    await limit(2, daily);
    await token.write.mintClear([owner, funds]);
    await token.write.setOperator([v.address, 4102444800]);
    await v.write.deposit(await enc(funds));
    const totals = () => v.read.totals([owner]);
    const balance = async () => dec((await totals())[0]);
    const post = async (w = a, account = boss) => {
      await v.write.postTaskFor([owner, w, brief, 'Research'], { account });
      return v.read.taskCount();
    };
    const done = async (w = a) => {
      const id = await post(w);
      await v.write.completeTask([id, delivery], { account: w });
      return id;
    };
    const settle = async (id: bigint, n: bigint, account = boss) =>
      v.write.payTask([id, ...(await enc(n, account))], { account });
    const pay = async (n: bigint, w = a) => {
      const id = await done(w);
      const hash = await settle(id, n);
      const [amt, ok] = await v.read.getReceipt([id]);
      return { id, hash, amt, ok, value: await dec(amt, w) };
    };
    return { v, token, enc, dec, flag, limit, delegate, totals, balance, post, done, settle, pay };
  }
  type Setup = Awaited<ReturnType<typeof fixture>>;
  function check(name: string, run: (f: Setup) => Promise<void>) {
    void it(name, async () => run(await fixture()));
  }
  check('pull deposit credits actual funds', async ({ balance, token, dec }) => {
    assert.equal(await balance(), 500n);
    assert.equal(await dec(await token.read.confidentialBalanceOf([owner]), owner, token.address), 0n);
  });
  check('empty source adds zero', async ({ v, balance, enc }) => {
    await v.write.deposit(await enc(20n));
    assert.equal(await balance(), 500n);
  });
  check('reject forged receiver callback', async ({ v }) => {
    await assert.rejects(
      client.call({
        account: other,
        to: v.address,
        data: encodeFunctionData({
          abi: parseAbi(['function onConfidentialTransferReceived(address,address,bytes32,bytes)']),
          functionName: 'onConfidentialTransferReceived',
          args: [other, owner, zeroHash, '0x'],
        }),
      }),
    );
  });
  check('boss has no withdrawal right', async ({ v, enc }) => {
    await assert.rejects(v.write.withdraw(await enc(1n, boss), { account: boss }), /Unauthorized/);
  });
  check('boss is not an owner operator', async ({ token }) => {
    assert.equal(await token.read.isOperator([owner, boss]), false);
  });
  check('withdraw during pause', async ({ v, enc, balance }) => {
    await v.write.setPaused([true]);
    await v.write.withdraw(await enc(200n));
    assert.equal(await balance(), 300n);
  });
  check('withdraw cannot drain another workspace', async ({ v, enc, balance, token, dec }) => {
    await token.write.mintClear([other, 200n]);
    await token.write.setOperator([v.address, 4102444800], { account: other });
    await v.write.deposit(await enc(200n, other), { account: other });
    await v.write.withdraw(await enc(600n));
    assert.equal(await balance(), 500n);
    assert.equal(await dec((await v.read.totals([other]))[0], other), 200n);
  });
  check('wrong workspace boss', async ({ v }) => {
    await assert.rejects(v.write.postTaskFor([other, a, brief, ''], { account: boss }), /Unauthorized/);
  });
  check('pause blocks new tasks', async ({ v, post }) => {
    await v.write.setPaused([true]);
    await assert.rejects(post(), /Paused/);
  });
  check('pause blocks settlement and can resume', async ({ v, done, settle }) => {
    const id = await done();
    await v.write.setPaused([true]);
    await assert.rejects(settle(id, 1n), /Paused/);
    await v.write.setPaused([false]);
    await settle(id, 1n);
  });
  check('delegation expiry is exclusive', async ({ v, done, settle }) => {
    const id = await done();
    await tick(BigInt((await v.read.workspace([owner]))[1]));
    await assert.rejects(settle(id, 1n), /Expired/);
  });
  check('reject conflicting role assignments', async ({ v, delegate }) => {
    await assert.rejects(delegate(a), /Invalid/);
    await assert.rejects(v.write.setAuditor([boss]), /Invalid/);
    await assert.rejects(v.write.setWorker([zeroAddress, true]), /Invalid/);
  });
  check('reject empty brief or long public label', async ({ v }) => {
    await assert.rejects(v.write.postTaskFor([owner, a, zeroHash, ''], { account: boss }), /Invalid/);
    await assert.rejects(v.write.postTaskFor([owner, a, brief, 'a'.repeat(49)], { account: boss }), /Invalid/);
  });
  check('delivery is bound to worker', async ({ v, post }) => {
    const id = await post();
    await assert.rejects(v.write.completeTask([id, delivery], { account: b }), /Unauthorized/);
    await assert.rejects(v.write.completeTask([id, zeroHash], { account: a }), /WrongState/);
  });
  check('disable worker before pay', async ({ v, done, settle }) => {
    const id = await done();
    await v.write.setWorker([a, false]);
    await assert.rejects(settle(id, 20n), /WrongState/);
  });
  check('cancel posted', async ({ v, post }) => {
    const id = await post();
    await v.write.cancel([id]);
    await assert.rejects(v.write.completeTask([id, delivery], { account: a }), /WrongState/);
  });
  check('cancel completed', async ({ v, done, settle }) => {
    const id = await done();
    await assert.rejects(v.write.cancel([id], { account: boss }), /Unauthorized/);
    await v.write.cancel([id]);
    await assert.rejects(settle(id, 1n), /WrongState/);
  });
  check('rotation requires owner handoff', async ({ v, done, delegate, settle }) => {
    const id = await done();
    await delegate(next);
    for (const who of [boss, next]) await assert.rejects(settle(id, 10n, who), /Unauthorized/);
    await assert.rejects(v.write.reassign([id], { account: next }), /Unauthorized/);
    await v.write.reassign([id]);
    await settle(id, 10n, next);
    assert.equal((await v.read.getTask([id])).delivery, delivery);
  });
  check('cannot replay or cancel paid task', async ({ v, pay, settle }) => {
    const { id } = await pay(1n);
    await assert.rejects(settle(id, 2n), /WrongState/);
    await assert.rejects(v.write.cancel([id]), /WrongState/);
  });
  check('single limit zero receipt', async ({ pay, flag, balance }) => {
    const r = await pay(121n);
    assert.equal(r.value, 0n);
    assert.equal(await flag(r.ok, boss), false);
    assert.equal(await balance(), 500n);
  });
  check('worker cap is cumulative', async ({ pay }) => {
    await pay(100n);
    assert.equal((await pay(81n)).value, 0n);
    assert.equal((await pay(80n)).value, 80n);
  });
  check('lifetime limit survives a cap change', async ({ pay, limit }) => {
    await pay(100n);
    await limit(0, 110n);
    assert.equal((await pay(11n, b)).value, 0n);
  });
  check('daily rollover is UTC', async ({ pay, totals, dec }) => {
    await pay(120n);
    assert.equal((await pay(91n, b)).value, 0n);
    await tick(((await now()) / 86400n + 1n) * 86400n);
    assert.equal((await totals())[2], zeroHash);
    assert.equal((await pay(91n, b)).value, 91n);
    assert.equal(await dec((await totals())[1]), 211n);
  });
  check('insufficient vault balance settles zero', async ({ v, enc, pay, balance }) => {
    await v.write.withdraw(await enc(480n));
    assert.equal((await pay(21n)).value, 0n);
    assert.equal(await balance(), 20n);
  });

  check('receipt ACL independent of totals and earnings', async ({ pay, v, dec, flag, totals }) => {
    const r = await pay(110n);
    const acc = await totals();
    const w = await v.read.workerInfo([owner, a]);
    assert.equal(new Set([...acc.slice(0, 3), r.amt, w.earned, w.last]).size, 6);
    for (const x of [auditor, b, owner]) {
      await assert.rejects(dec(r.amt, x), acl);
      await assert.rejects(flag(r.ok, x), acl);
    }
    for (const h of acc) await assert.rejects(dec(h, auditor), acl);
  });
  check('single disclosure excludes equal neighboring receipt', async ({ v, pay, dec, flag, totals }) => {
    const r = await pay(80n),
      s = await pay(80n);
    await v.write.discloseTask([r.id, reader], { account: boss });
    assert.equal(await dec(r.amt, reader), 80n);
    assert.ok(await flag(r.ok, reader));
    await assert.rejects(dec(s.amt, reader), acl);
    await assert.rejects(flag(s.ok, reader), acl);
    await assert.rejects(dec((await totals())[1], reader), acl);
  });
  check('unauthorized disclosure fails', async ({ v, pay }) => {
    const r = await pay(10n);
    await assert.rejects(v.write.discloseTask([r.id, reader], { account: auditor }), /Unauthorized/);
  });
  check('period needs three settlements', async ({ v, pay }) => {
    await pay(10n);
    await pay(10n, b);
    await tick((await now()) + 61n);
    await assert.rejects(v.write.sealPeriod(), /NotReady/);
  });
  check('period needs two workers', async ({ v, pay }) => {
    for (let i = 0; i < 3; i++) await pay(10n);
    await tick((await now()) + 61n);
    await assert.rejects(v.write.sealPeriod(), /NotReady/);
  });
  check('period maturity and isolated snapshot', async ({ v, pay, dec, totals }) => {
    await pay(10n);
    await pay(20n, b);
    await pay(121n);
    await assert.rejects(v.write.sealPeriod(), /NotReady/);
    await tick((await now()) + 61n);
    await v.write.sealPeriod();
    const snap = (await v.read.snapshots([owner, 1n]))[4];
    assert.equal(await dec(snap, auditor), 30n);
    for (const h of (await totals()).slice(0, 3)) await assert.rejects(dec(h, auditor), acl);
    assert.equal((await v.read.periodInfo([owner]))[1], 0n);
    await assert.rejects(v.write.sealPeriod(), /NotReady/);
  });
  check('missing proof fails closed', async ({ v, enc }) => {
    const [h] = await enc(1n);
    await assert.rejects(v.write.deposit([h, '0x']), /Invalid/);
  });
  check('reject reentry during token call', async ({ enc }) => {
    const t = await viem.deployContract('ReentryProbeV3');
    const target = await viem.deployContract('VeilAgentVaultV3', [t.address]);
    await target.write.deposit(await enc(10n, owner, target.address));
  });
  void it('uint64 rollover never credits wrapped totals', async () => {
    const { pay, v, enc, token, balance } = await fixture(max, max, max, max, max);
    assert.equal((await pay(max)).value, max);
    await token.write.mintClear([owner, 1n]);
    await v.write.deposit(await enc(1n));
    assert.equal((await pay(1n, b)).value, 0n);
    assert.equal(await balance(), 1n);
  });
  check('fixed seed settlement model', async ({ pay, balance, totals, dec }) => {
    let seed = 317,
      total = 0;
    const earned = [0, 0];
    for (let i = 0; i < 12; i++) {
      seed = (seed * 16807) % 2147483647;
      const x = seed % 164,
        w = seed % 2;
      const expected = x <= 120 && earned[w] + x <= 180 && total + x <= 210 ? x : 0;
      const r = await pay(BigInt(x), [a, b][w]);
      assert.equal(r.value, BigInt(expected));
      total += expected;
      earned[w] += expected;
      assert.equal(await balance(), BigInt(500 - total));
    }
    assert.equal(await dec((await totals())[1]), BigInt(total));
  });
  check('batch of two payments settles independently', async ({ v, done, enc, dec, balance }) => {
    const first = await done();
    const second = await done(b);
    const [h1, p1] = await enc(40n, boss);
    const [h2, p2] = await enc(50n, boss);
    await v.write.payTasks(
      [
        [first, second],
        [h1, h2],
        [p1, p2],
      ],
      { account: boss },
    );
    assert.equal(await dec((await v.read.getReceipt([first]))[0], a), 40n);
    assert.equal(await dec((await v.read.getReceipt([second]))[0], b), 50n);
    assert.equal(await balance(), 410n);
    await assert.rejects(
      v.write.payTasks(
        [
          [first, second],
          [h1, h2],
          [p1, p2],
        ],
        { account: boss },
      ),
      /WrongState/,
    );
  });
  check('batch of three includes a zero settlement', async ({ v, done, enc, dec, flag }) => {
    const ids = [await done(), await done(b), await done()];
    const inputs = await Promise.all([80n, 70n, 121n].map((n) => enc(n, boss)));
    await v.write.payTasks([ids, inputs.map((x) => x[0]), inputs.map((x) => x[1])], { account: boss });
    assert.equal(await dec((await v.read.getReceipt([ids[0]]))[0], a), 80n);
    assert.equal(await dec((await v.read.getReceipt([ids[1]]))[0], b), 70n);
    assert.equal(await dec((await v.read.getReceipt([ids[2]]))[0], a), 0n);
    assert.equal(await flag((await v.read.getReceipt([ids[2]]))[1], a), false);
  });
  check('batch rejects a single id or a replayed task', async ({ v, done, enc, settle }) => {
    const id = await done();
    const [h, p] = await enc(10n, boss);
    await assert.rejects(v.write.payTasks([[id], [h], [p]], { account: boss }), /Invalid/);
    await settle(id, 10n);
    const other = await done();
    const [h2, p2] = await enc(11n, boss);
    await assert.rejects(
      v.write.payTasks(
        [
          [id, other],
          [h, h2],
          [p, p2],
        ],
        { account: boss },
      ),
      /WrongState/,
    );
    assert.equal((await v.read.getTask([other])).state, 1);
  });
  void it('shared sandbox vector and measured HCU', async () => {
    const sc = JSON.parse(readFileSync('web/src/v3-scenario.json', 'utf8')) as {
      balance: number;
      budget: number;
      single: number;
      daily: number;
      workerCap: number;
      payments: number[][];
    };
    const { pay } = await fixture(
      BigInt(sc.balance),
      BigInt(sc.budget),
      BigInt(sc.single),
      BigInt(sc.daily),
      BigInt(sc.workerCap),
    );
    for (const [w, x, y] of sc.payments) {
      const r = await pay(BigInt(x), [a, b][w]);
      assert.equal(r.value, BigInt(y));
      const h = await fhevm.computeTransactionHCU(r.hash);
      console.log('V3 HCU', h.globalHCU, h.maxHCUDepth);
    }
  });
});
