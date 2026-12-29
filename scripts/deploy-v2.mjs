import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { getAddress, parseEther, encodeDeployData, formatEther, keccak256 } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { connect, token, registry, underlying, verifyToken } from './network.mjs';
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, item) => writeFileSync(path, JSON.stringify(item, null, 2) + '\n', { flag: 'wx' });
const file = 'deployed/bscTestnet-v2.json';
let phase = 'preflight';
async function main() {
  const fund = process.argv[2] === '--fund-owner-once';
  const send = process.argv[2] === '--send' || fund;
  const dest = fund ? 'deployed/v2-owner-funding.json' : file;
  const journal = 'secrets/deployment-progress-v2' + (fund ? '-owner' : '') + '.json';
  if (existsSync(dest)) throw Error();
  const { client } = await connect();
  await verifyToken(client);
  const { deployer } = read('deployed/bscTestnet.json');
  const { abi, bytecode } = read('artifacts/contracts/VeilAgentPay.sol/VeilAgentPay.json');
  if (!abi.some((a) => a.name === 'getReceipt') || !abi.some((a) => a.name === 'setDailyCap')) throw Error();
  const to = '0x12FE2a947d947ecc0191A9d8D6941D73f77F51d0';
  if (fund && (!existsSync(file) || read('deployed/frontend-funding.json')['demo-owner'].to !== to)) throw Error();
  const params = fund
    ? { to, value: parseEther('0.00015') }
    : { data: encodeDeployData({ abi, bytecode, args: [token] }) };
  let hash = existsSync(journal) ? read(journal).hash : undefined;
  if (!hash) {
    phase = 'estimate';
    const price = await client.getGasPrice();
    const balance = await client.getBalance({ address: deployer });
    const estimate = await client.estimateGas({ account: deployer, ...params });
    const gas = fund ? 21000n : (estimate * 12n) / 10n;
    console.log('tBNB', formatEther(balance), 'gas', String(estimate), 'wei/gas', String(price));
    if (!send) return;
    phase = 'balance and signer';
    if (
      price > (fund ? 120000000n : 100000000n) ||
      estimate > gas ||
      gas > 6000000n ||
      balance < gas * price + (params.value ?? 0n) + parseEther('0.001')
    )
      throw Error();
    if (fund && (await client.getBalance({ address: to })) >= price * 3200000n) throw Error();
    const account = privateKeyToAccount(read('secrets/wallets.json').deployer.privateKey);
    if (account.address !== deployer || (await client.getChainId()) !== 97) throw Error();
    const nonce = await client.getTransactionCount({ address: deployer, blockTag: 'pending' });
    if (nonce !== (await client.getTransactionCount({ address: deployer }))) throw Error();
    const raw = await account.signTransaction({ ...params, type: 'legacy', nonce, gas, gasPrice: price, chainId: 97 });
    hash = keccak256(raw);
    save(journal, { hash });
    phase = 'broadcast';
    if ((await client.sendRawTransaction({ serializedTransaction: raw })) !== hash) throw Error();
  }
  if (!send) return;
  phase = 'receipt';
  console.log('Transaction', hash);
  const r = await client.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 120000 });
  const tx = await client.getTransaction({ hash });
  if (r.status !== 'success' || r.transactionHash !== hash || getAddress(r.from) !== deployer || tx.chainId !== 97)
    throw Error();
  const block = await client.getBlock({ blockNumber: r.blockNumber });
  const info = {
    chainId: 97,
    blockNumber: Number(r.blockNumber),
    gasUsed: String(r.gasUsed),
    feeTBNB: formatEther(r.gasUsed * r.effectiveGasPrice),
    timestamp: new Date(Number(block.timestamp) * 1000).toISOString(),
  };
  if (fund) {
    if (getAddress(tx.to) !== to || tx.value !== params.value || tx.input !== '0x') throw Error();
    save(dest, { ...info, to, hash, amountTBNB: formatEther(tx.value) });
    console.log('Owner balance', formatEther(await client.getBalance({ address: to })));
    return;
  }
  phase = 'bytecode and token';
  const address = r.contractAddress;
  if (
    !address ||
    tx.input !== params.data ||
    !(await client.getCode({ address })) ||
    getAddress(await client.readContract({ address, abi, functionName: 'token' })) !== token
  )
    throw Error();
  save(file, {
    ...info,
    network: 'bscTestnet',
    VeilAgentPay: address,
    token,
    underlying,
    registry,
    deployer,
    deploymentTx: hash,
    compiler: '0.8.27',
    fhevmSolidity: read('node_modules/@fhevm/solidity/package.json').version,
  });
  console.log('v2', address, info);
}
main().catch((e) => {
  console.error('Stopped at', phase, e.name);
  process.exitCode = 1;
});
