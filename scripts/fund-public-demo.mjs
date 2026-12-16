import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { connect } from './network.mjs';
import { demoRoles, publicActor } from './demo-identities.mjs';
import { createWalletClient, http, parseEther, formatEther } from 'viem';
import { bscTestnet } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const file = 'deployed/frontend-funding.json';
const snapshot = read('deployed/demo-budget.json')
  .filter((s) => s.profile === 'public-v1')
  .at(-1);
const journal = existsSync(file) ? read(file) : {};
const target = {
  'demo-owner': '0.00038',
  boss: '0.002',
  'worker-research': '0.00004',
  'worker-summary': '0.00004',
  'worker-translation': '0.00004',
};
const save = () => writeFileSync(file, JSON.stringify(journal, null, 2) + '\n');
async function main() {
  const { client, url } = await connect();
  const deployer = read('deployed/bscTestnet.json').deployer;
  const account = privateKeyToAccount(read('secrets/wallets.json').deployer.privateKey);
  if (
    deployer !== account.address ||
    deployer !== '0x7283827653b904fCee2B085a4bfcE1575D5780dd' ||
    (await client.getChainId()) !== 97
  )
    throw Error('Signer or network mismatch');
  const price = await client.getGasPrice();
  if (price > 100000000n) throw Error('Recheck fees');
  const wallet = createWalletClient({ account, chain: bscTestnet, transport: http(url, { retryCount: 0 }) });
  let need = parseEther('0.0005');
  for (const [role, t] of Object.entries(target)) {
    const to = publicActor(role).address;
    if (to !== snapshot.wallets[role].address) throw Error('Unexpected target');
    if (!journal[role]) need += parseEther(t) + price * 21000n;
  }
  if ((await client.getBalance({ address: deployer })) < need) throw Error('Insufficient budget');
  for (const [role, t] of Object.entries(target)) {
    const to = publicActor(role).address;
    if (!journal[role]) {
      const value = parseEther(t) - (await client.getBalance({ address: to }));
      if (value <= 0n) continue;
      const hash = await wallet.sendTransaction({ to, value, gas: 21000n, gasPrice: price });
      journal[role] = { to, amount: formatEther(value), hash };
      save();
    }
    const r = await client.waitForTransactionReceipt({ hash: journal[role].hash, confirmations: 2, timeout: 120000 });
    if (r.status !== 'success' || r.to.toLowerCase() !== to.toLowerCase()) throw Error('Funding failed');
    journal[role].gas = String(r.gasUsed);
    console.log(role, to, journal[role].amount, journal[role].hash);
    save();
  }
}
main().catch((e) => {
  console.error(
    String(e.shortMessage ?? e.message)
      .replace(/[a-f0-9]{64,}/gi, '[redacted]')
      .slice(0, 180),
  );
  process.exitCode = 1;
});
