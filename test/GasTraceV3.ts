import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { network } from 'hardhat';
import { getAddress, keccak256, stringToHex, type Hex } from 'viem';

void describe('V3 paid versus zero gas trace', async () => {
  const { viem, fhevm } = await network.create();
  const client = await viem.getPublicClient();
  const [owner, boss, worker] = (await viem.getWalletClients()).map((w) => getAddress(w.account.address));
  const brief = keccak256(stringToHex('brief'));
  const delivery = keccak256(stringToHex('delivery'));
  const json = (value: unknown) =>
    JSON.stringify(value, (_, item: unknown) => (typeof item === 'bigint' ? item.toString() : item));

  async function receiptGas(hash: Hex) {
    const receipt = await client.getTransactionReceipt({ hash });
    const hcu = await fhevm.computeTransactionHCU(hash);
    return { gas: receipt.gasUsed, logs: receipt.logs.length, hcu: hcu.globalHCU, depth: hcu.maxHCUDepth };
  }

  void it('isolates token, vault math and full settlement gas', async () => {
    const token = await viem.deployContract('MockConfidentialToken');
    const vault = await viem.deployContract('VeilAgentVaultV3', [token.address]);
    const tokenProbe = await viem.deployContract('TokenGasProbeV3', [token.address]);
    const mathProbe = await viem.deployContract('VaultMathProbeV3');
    const encVault = async (value: bigint, user = owner, contractAddress = vault.address) => {
      const q = await fhevm.helpers.encryptUint64({ value, userAddress: user, contractAddress });
      return [q.externalEuint64, q.inputProof] as const;
    };
    const now = async () => (await client.getBlock()).timestamp;

    await vault.write.delegate([boss, Number(await now()) + 300000]);
    await vault.write.setWorker([worker, true]);
    await vault.write.setWorkerCap([worker, ...(await encVault(10_000n))]);
    await vault.write.setLimit([0, ...(await encVault(10_000n))]);
    await vault.write.setLimit([1, ...(await encVault(120n))]);
    await vault.write.setLimit([2, ...(await encVault(10_000n))]);
    await token.write.mintClear([owner, 5_000n]);
    await token.write.setOperator([vault.address, 4102444800]);
    await vault.write.deposit(await encVault(5_000n));

    const settle = async (amount: bigint) => {
      await vault.write.postTaskFor([owner, worker, brief, 'Research'], { account: boss });
      const id = await vault.read.taskCount();
      await vault.write.completeTask([id, delivery], { account: worker });
      const hash = await vault.write.payTask([id, ...(await encVault(amount, boss))], { account: boss });
      const [amt] = await vault.read.getReceipt([id]);
      const value = await fhevm.helpers.decryptUint64({
        euint64: amt,
        userAddress: worker,
        contractAddress: vault.address,
      });
      return { id, value, ...(await receiptGas(hash)) };
    };

    const firstPaid = await settle(50n);
    const laterPaidA = await settle(40n);
    const laterZeroA = await settle(121n);
    const laterPaidB = await settle(30n);
    const laterZeroB = await settle(121n);
    const laterPaidC = await settle(20n);
    const laterZeroC = await settle(121n);

    const batchReady = async (n: number, amounts: bigint[]) => {
      const ids: bigint[] = [];
      const handles: Hex[] = [];
      const proofs: Hex[] = [];
      for (let i = 0; i < n; i++) {
        await vault.write.postTaskFor([owner, worker, brief, 'Research'], { account: boss });
        const id = await vault.read.taskCount();
        await vault.write.completeTask([id, delivery], { account: worker });
        const [h, p] = await encVault(amounts[i], boss);
        ids.push(id);
        handles.push(h);
        proofs.push(p);
      }
      const hash = await vault.write.payTasks([ids, handles, proofs], { account: boss });
      const values = [];
      for (const id of ids) {
        const [amt] = await vault.read.getReceipt([id]);
        values.push(
          await fhevm.helpers.decryptUint64({ euint64: amt, userAddress: worker, contractAddress: vault.address }),
        );
      }
      return { ids, values, ...(await receiptGas(hash)) };
    };
    const batch2 = await batchReady(2, [10n, 11n]);
    const batch3 = await batchReady(3, [12n, 13n, 121n]);
    assert.deepEqual(batch2.values, [10n, 11n]);
    assert.deepEqual(batch3.values, [12n, 13n, 0n]);

    assert.equal(firstPaid.value, 50n);
    assert.equal(laterPaidA.value, 40n);
    assert.equal(laterZeroA.value, 0n);
    assert.equal(laterPaidB.value, 30n);
    assert.equal(laterZeroB.value, 0n);
    assert.equal(laterPaidC.value, 20n);
    assert.equal(laterZeroC.value, 0n);

    await token.write.mintClear([owner, 1_000n]);
    await token.write.setOperator([tokenProbe.address, 4102444800]);
    const pull = async (amount: bigint) => {
      const q = await fhevm.helpers.encryptUint64({
        value: amount,
        userAddress: owner,
        contractAddress: tokenProbe.address,
      });
      const hash = await tokenProbe.write.pull([owner, worker, q.externalEuint64, q.inputProof]);
      return receiptGas(hash);
    };
    const tokenWarm = await pull(5n);
    const tokenPaid = await pull(7n);
    const tokenZero = await pull(0n);
    const tokenPaid2 = await pull(8n);
    const tokenZero2 = await pull(0n);

    const math = async (amount: bigint) => {
      const q = await fhevm.helpers.encryptUint64({
        value: amount,
        userAddress: owner,
        contractAddress: mathProbe.address,
      });
      const hash = await mathProbe.write.applyMoved([q.externalEuint64, q.inputProof]);
      return receiptGas(hash);
    };
    const mathWarm = await math(3n);
    const mathPaid = await math(4n);
    const mathZero = await math(0n);
    const mathPaid2 = await math(5n);
    const mathZero2 = await math(0n);

    const rows = {
      firstPaid,
      laterPaidA,
      laterZeroA,
      laterPaidB,
      laterZeroB,
      laterPaidC,
      laterZeroC,
      batch2,
      batch3,
      tokenWarm,
      tokenPaid,
      tokenZero,
      tokenPaid2,
      tokenZero2,
      mathWarm,
      mathPaid,
      mathZero,
      mathPaid2,
      mathZero2,
    };
    console.log('GAS_TRACE', json(rows));

    const paidGas = [laterPaidA.gas, laterPaidB.gas, laterPaidC.gas];
    const zeroGas = [laterZeroA.gas, laterZeroB.gas, laterZeroC.gas];
    const mean = (xs: bigint[]) => xs.reduce((a, b) => a + b, 0n) / BigInt(xs.length);
    console.log(
      'GAS_TRACE_SUMMARY',
      json({
        laterPaidMean: mean(paidGas).toString(),
        laterZeroMean: mean(zeroGas).toString(),
        laterDelta: (mean(paidGas) - mean(zeroGas)).toString(),
        tokenDelta: (tokenPaid.gas + tokenPaid2.gas - tokenZero.gas - tokenZero2.gas) / 2n,
        mathDelta: (mathPaid.gas + mathPaid2.gas - mathZero.gas - mathZero2.gas) / 2n,
        laterPaidHCU: laterPaidA.hcu,
        laterZeroHCU: laterZeroA.hcu,
        batch2Gas: batch2.gas.toString(),
        batch2HCU: batch2.hcu,
        batch2Depth: batch2.depth,
        batch3Gas: batch3.gas.toString(),
        batch3HCU: batch3.hcu,
        batch3Depth: batch3.depth,
      }),
    );
  });
});
