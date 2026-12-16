import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createWalletClient, getAddress, http, parseEther, encodeDeployData, formatEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';
import { connect, token, registry, underlying, verifyToken } from './network.mjs';
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const path = 'deployed/bscTestnet.json';
const pending = 'secrets/deployment-progress.json';
const shares = process.argv.includes('--compact')
  ? {
      boss: '0.005',
      'demo-owner': '0.0005',
      'worker-research': '0.0002',
      'worker-summary': '0.0002',
      'worker-translation': '0.0002',
    }
  : {
      boss: '0.02',
      'demo-owner': '0.02',
      'worker-research': '0.005',
      'worker-summary': '0.005',
      'worker-translation': '0.005',
    };
async function start() {
  const { client, url } = await connect();
  await verifyToken(client);
  const addresses = read('secrets/addresses.json');
  const { abi, bytecode } = read('artifacts/contracts/VeilAgentPay.sol/VeilAgentPay.json');
  const data = encodeDeployData({ abi, bytecode, args: [token] });
  const deployer = addresses.deployer;
  const balance = await client.getBalance({ address: deployer });
  const cost = await client.estimateGas({ account: deployer, data });
  const price = await client.getGasPrice();
  console.log('Balance', formatEther(balance), 'tBNB. Estimated deployment gas', cost.toString());
  if (process.argv[2] !== '--send') return;
  if (existsSync(path)) throw Error('Deployment record exists. Refusing duplicate deployment.');
  const state = existsSync(pending) ? read(pending) : { funding: {} };
  if (state.shares && JSON.stringify(state.shares) !== JSON.stringify(shares))
    throw Error('Resume with the same funding profile');
  state.shares = shares;
  const reserve = Object.entries(shares).reduce(
    (sum, [name, value]) => (state.funding[name] ? sum : sum + parseEther(value)),
    0n,
  );
  if (balance < reserve + price * (state.hash ? 200000n : cost + 200000n) * 2n + parseEther('0.001'))
    throw Error('Insufficient testnet gas reserve');
  const wallets = read('secrets/wallets.json');
  for (const role of Object.keys(shares)) {
    if (privateKeyToAccount(wallets[role].privateKey).address !== addresses[role]) throw Error('Recipient mismatch');
  }
  const account = privateKeyToAccount(wallets.deployer.privateKey);
  if (account.address !== deployer || (await client.getChainId()) !== 97) throw Error('Signer or network mismatch');
  const wallet = createWalletClient({ chain: bscTestnet, account, transport: http(url, { retryCount: 0 }) });
  const save = () => writeFileSync(pending, JSON.stringify(state, null, 2));
  const confirm = async (hash) => {
    console.log(hash);
    const receipt = await client.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 120000 });
    if (receipt.status !== 'success') throw Error('Transaction reverted');
    return receipt;
  };
  state.hash ??= await wallet.sendTransaction({ data });
  save();
  const receipt = await confirm(state.hash);
  const address = receipt.contractAddress;
  if (
    !address ||
    !(await client.getCode({ address })) ||
    getAddress(await client.readContract({ address, abi, functionName: 'token' })) !== token
  )
    throw Error('Deployment mismatch');
  console.log('VeilAgentPay', address);
  for (const [name, share] of Object.entries(shares)) {
    state.funding[name] ??= await wallet.sendTransaction({ to: addresses[name], value: parseEther(share) });
    save();
    await confirm(state.funding[name]);
  }
  const block = await client.getBlock({ blockNumber: receipt.blockNumber });
  mkdirSync('deployed', { recursive: true });
  writeFileSync(
    path,
    JSON.stringify(
      {
        chainId: 97,
        network: 'bscTestnet',
        VeilAgentPay: address,
        token,
        underlying,
        registry,
        deployer,
        deploymentTx: state.hash,
        blockNumber: Number(receipt.blockNumber),
        compiler: '0.8.27',
        fhevmSolidity: read('node_modules/@fhevm/solidity/package.json').version,
        timestamp: new Date(Number(block.timestamp) * 1000).toISOString(),
        funding: state.funding,
        fundingAmountsTBNB: shares,
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  );
}
start().catch((e) => {
  console.error(
    String(e.shortMessage ?? e.message)
      .replace(/[a-f0-9]{64,}/gi, '[redacted]')
      .slice(0, 300),
  );
  process.exitCode = 1;
});
