// Deploys a local v3 workspace on Hardhat (chain 31337). Writes public addresses only.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, getAddress } from 'viem';
import { mnemonicToAccount } from 'viem/accounts';
import { hardhat } from 'viem/chains';
import { setFhevmRuntimeConfig } from '@fhevm/sdk/viem';
import { createFhevmCleartextClient } from '@fhevm/sdk/viem/cleartext';

setFhevmRuntimeConfig({});

const rpcUrl = process.env.VEIL_RPC ?? 'http://127.0.0.1:8545';
const mnemonic = 'test test test test test test test test test test test junk';
const account = (i) => mnemonicToAccount(mnemonic, { addressIndex: i });
const owner = account(0);
const boss = account(1);
const worker = account(2);
const workerB = account(3);
const auditor = account(4);

export const localFheChain = {
  id: 31337,
  fhevm: {
    contracts: {
      acl: { address: '0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D' },
      inputVerifier: { address: '0x36772142b74871f255CbD7A3e89B401d3e45825f' },
      kmsVerifier: { address: '0x901F8942346f7AB3a01F6D7613119Bca447Bb030' },
      protocolConfig: { address: '0x44aA028fd264C76BF4A8f8B4d8A5272f6AE25CAc' },
    },
    relayerUrl: 'http://127.0.0.1:8545',
    gateway: {
      id: 100733346448153,
      contracts: {
        decryption: { address: '0xEaaA2FC6BC259dF015Aa7Dc8e59e0B67df622721' },
        inputVerification: { address: '0x6189F6c0c3E40B4a3c72ec86262295D78d845297' },
      },
    },
  },
};

const publicClient = createPublicClient({ chain: hardhat, transport: http(rpcUrl) });
if ((await publicClient.getChainId()) !== 31337) throw Error('Expected local chain 31337');

const artifact = (name) => JSON.parse(readFileSync(`artifacts/contracts/${name}.json`, 'utf8'));
const tokenArt = artifact('mocks/MockConfidentialToken.sol/MockConfidentialToken');
const vaultArt = artifact('VeilAgentVaultV3.sol/VeilAgentVaultV3');

async function deploy(art, args, signer) {
  const wallet = createWalletClient({ account: signer, chain: hardhat, transport: http(rpcUrl) });
  const hash = await wallet.deployContract({ abi: art.abi, bytecode: art.bytecode, args });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (!receipt.contractAddress) throw Error('Deploy failed');
  return { address: getAddress(receipt.contractAddress), abi: art.abi };
}

const token = await deploy(tokenArt, [], owner);
const vault = await deploy(vaultArt, [token.address], owner);
const fhe = createFhevmCleartextClient({ publicClient, chain: localFheChain });

async function encrypt(contractAddress, userAddress, value) {
  const enc = await fhe.encryptValue({
    value: { type: 'euint64', value },
    contractAddress,
    userAddress,
  });
  return [enc.encryptedValue, enc.inputProof];
}

const wait = (hash) => publicClient.waitForTransactionReceipt({ hash });
const vaultWrite = (fn, args, signer = owner) =>
  createWalletClient({ account: signer, chain: hardhat, transport: http(rpcUrl) }).writeContract({
    address: vault.address,
    abi: vault.abi,
    functionName: fn,
    args,
  });
const tokenWrite = (fn, args, signer = owner) =>
  createWalletClient({ account: signer, chain: hardhat, transport: http(rpcUrl) }).writeContract({
    address: token.address,
    abi: token.abi,
    functionName: fn,
    args,
  });

const now = (await publicClient.getBlock()).timestamp;
await wait(await vaultWrite('delegate', [boss.address, Number(now) + 86400 * 30]));
await wait(await vaultWrite('setAuditor', [auditor.address]));
for (const w of [worker, workerB]) {
  await wait(await vaultWrite('setWorker', [w.address, true]));
  await wait(await vaultWrite('setWorkerCap', [w.address, ...(await encrypt(vault.address, owner.address, 10_000n))]));
}
await wait(await vaultWrite('setLimit', [0, ...(await encrypt(vault.address, owner.address, 10_000n))]));
await wait(await vaultWrite('setLimit', [1, ...(await encrypt(vault.address, owner.address, 120n))]));
await wait(await vaultWrite('setLimit', [2, ...(await encrypt(vault.address, owner.address, 10_000n))]));
await wait(await tokenWrite('mintClear', [owner.address, 5_000n]));
await wait(await tokenWrite('setOperator', [vault.address, 4102444800]));
await wait(await vaultWrite('deposit', await encrypt(vault.address, owner.address, 5_000n)));

const record = {
  chainId: 31337,
  rpc: rpcUrl,
  token: token.address,
  VeilAgentVaultV3: vault.address,
  owner: owner.address,
  boss: boss.address,
  workers: [worker.address, workerB.address],
  auditor: auditor.address,
  briefHint: 'Local wallet payment',
  deliveryHint: 'Synthetic local delivery',
  singleLimit: 120,
};
mkdirSync('web/public', { recursive: true });
writeFileSync('web/public/local-v3.json', JSON.stringify(record, null, 2) + '\n');
writeFileSync('deployed/local-v3.json', JSON.stringify(record, null, 2) + '\n');
console.log(JSON.stringify(record, null, 2));
