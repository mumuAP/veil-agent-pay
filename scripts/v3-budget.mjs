import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getAddress, formatEther, keccak256, encodeDeployData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { token, verifyToken } from './network.mjs';
export const pathFor = (name) => fileURLToPath(new URL('../' + name, import.meta.url));
export const readJSON = (name) => JSON.parse(readFileSync(pathFor(name), 'utf8'));
export const saveJSON = (name, data) =>
  writeFileSync(pathFor(name), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
export const artifact = 'artifacts/contracts/VeilAgentVaultV3.sol/VeilAgentVaultV3.json';
export const deployment = 'deployed/bscTestnet-v3.json';
export const runFile = 'deployed/v3-demo-runs.json';
export const abiFile = 'abi/VeilAgentVaultV3.json';
export const deployData = () => encodeDeployData({ ...readJSON(artifact), args: [token] });
const check = (ok) => {
  if (!ok) throw Error('Preflight failed');
};
const journal = (key) => 'work/veil-v3-' + key + '.json';
export async function budget(client, deploy) {
  check((await client.getChainId()) === 97);
  await verifyToken(client);
  const a = readJSON('secrets/addresses.json'),
    keys = readJSON('secrets/wallets.json');
  const deployGas = deploy ? await client.estimateGas({ account: a.deployer, data: deployData() }) : 0n;
  const price = await client.getGasPrice();
  check(price > 0n);
  // Conservative envelopes: setup, operator grant/revoke, funding, five limits,
  // deposit, pause, seal and withdrawal. Four posts, three settlements and disclosure.
  const plan = {
    deployer: deployGas + 10500000n,
    boss: 10100000n,
    'worker-research': 300000n,
    'worker-summary': 300000n,
  };
  const rows = {};
  let funded = true;
  for (const [role, gas] of Object.entries(plan)) {
    const address = getAddress(a[role]);
    check(privateKeyToAccount(keys[role].privateKey).address === address);
    const balance = await client.getBalance({ address });
    const needed = (gas * price * 3n + 1n) / 2n;
    rows[role] = {
      address,
      gas: String(gas),
      balance: formatEther(balance),
      needed: formatEther(needed),
      shortfall: formatEther(balance < needed ? needed - balance : 0n),
    };
    if (balance < needed) funded = false;
  }
  check(getAddress(a.deployer) === getAddress(readJSON('deployed/bscTestnet.json').deployer));
  console.log('Gas price (wei)', String(price), 'deployment gas', String(deployGas), '50% reserve included');
  console.table(rows);
  check(funded);
  return { gasPrice: String(price), accounts: rows };
}
// Hash only. If broadcasting was interrupted, reconcile the original hash and never submit it again.
export async function once(client, key, role, make, price) {
  check(/^[a-z0-9-]+$/.test(key) && (await client.getChainId()) === 97);
  mkdirSync(pathFor('work'), { recursive: true });
  const file = journal(key);
  const account = privateKeyToAccount(readJSON('secrets/wallets.json')[role].privateKey);
  check(account.address === getAddress(readJSON('secrets/addresses.json')[role]));
  let hash;
  if (existsSync(pathFor(file))) hash = readJSON(file).hash;
  else {
    const { data, to } = await make();
    const gasPrice = await client.getGasPrice();
    check(gasPrice * 2n <= BigInt(price) * 3n);
    const estimate = await client.estimateGas({ account: account.address, data, to });
    const gas = (estimate * 13n) / 10n;
    const nonce = await client.getTransactionCount({ address: account.address, blockTag: 'pending' });
    check(
      estimate <= 5500000n &&
        nonce === (await client.getTransactionCount({ address: account.address })) &&
        (await client.getChainId()) === 97,
    );
    const raw = await account.signTransaction({ type: 'legacy', nonce, chainId: 97, gas, gasPrice, data, to });
    hash = keccak256(raw);
    saveJSON(file, {
      key,
      hash,
      role,
      to: to ?? null,
      nonce,
      gas: String(gas),
      gasPrice: String(gasPrice),
      dataHash: keccak256(data),
    });
    check(hash === (await client.request({ method: 'eth_sendRawTransaction', params: [raw] }, { retryCount: 0 })));
  }
  console.log(key, hash);
  const r = await client.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 120000 });
  check(r.transactionHash === hash && r.status === 'success' && getAddress(r.from) === account.address);
  return r;
}
