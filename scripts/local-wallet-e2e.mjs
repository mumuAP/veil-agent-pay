// Local-chain wallet payment: post, deliver, encrypt, pay, disclose, decrypt. Sends no public testnet tx.
import { readFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, keccak256, stringToHex } from 'viem';
import { mnemonicToAccount } from 'viem/accounts';
import { hardhat } from 'viem/chains';
import { setFhevmRuntimeConfig } from '@fhevm/sdk/viem';
import { createFhevmCleartextClient } from '@fhevm/sdk/viem/cleartext';

setFhevmRuntimeConfig({});
const record = JSON.parse(readFileSync('deployed/local-v3.json', 'utf8'));
const abi = JSON.parse(readFileSync('abi/VeilAgentVaultV3.json', 'utf8'));
const rpcUrl = record.rpc;
const mnemonic = 'test test test test test test test test test test test junk';
const boss = mnemonicToAccount(mnemonic, { addressIndex: 1 });
const worker = mnemonicToAccount(mnemonic, { addressIndex: 2 });
const auditor = mnemonicToAccount(mnemonic, { addressIndex: 4 });
const publicClient = createPublicClient({ chain: hardhat, transport: http(rpcUrl) });
const fhe = createFhevmCleartextClient({
  publicClient,
  chain: {
    id: 31337,
    fhevm: {
      contracts: {
        acl: { address: '0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D' },
        inputVerifier: { address: '0x36772142b74871f255CbD7A3e89B401d3e45825f' },
        kmsVerifier: { address: '0x901F8942346f7AB3a01F6D7613119Bca447Bb030' },
        protocolConfig: { address: '0x44aA028fd264C76BF4A8f8B4d8A5272f6AE25CAc' },
      },
      relayerUrl: rpcUrl,
      gateway: {
        id: 100733346448153,
        contracts: {
          decryption: { address: '0xEaaA2FC6BC259dF015Aa7Dc8e59e0B67df622721' },
          inputVerification: { address: '0x6189F6c0c3E40B4a3c72ec86262295D78d845297' },
        },
      },
    },
  },
});

const wallet = (account) => createWalletClient({ account, chain: hardhat, transport: http(rpcUrl) });
const wait = (hash) => publicClient.waitForTransactionReceipt({ hash });
const write = async (account, functionName, args) => {
  const hash = await wallet(account).writeContract({
    address: record.VeilAgentVaultV3,
    abi,
    functionName,
    args,
  });
  const receipt = await wait(hash);
  if (receipt.status !== 'success') throw Error(functionName + ' reverted');
  return { hash, gas: receipt.gasUsed };
};

if ((await publicClient.getChainId()) !== 31337) throw Error('Expected chain 31337');
const brief = 'Local wallet payment';
await write(boss, 'postTaskFor', [record.owner, worker.address, keccak256(stringToHex(brief)), brief]);
const id = await publicClient.readContract({ address: record.VeilAgentVaultV3, abi, functionName: 'taskCount' });
await write(worker, 'completeTask', [id, keccak256(stringToHex('Synthetic local delivery'))]);
const enc = await fhe.encryptValue({
  value: { type: 'euint64', value: 80n },
  contractAddress: record.VeilAgentVaultV3,
  userAddress: boss.address,
});
const paid = await write(boss, 'payTask', [id, enc.encryptedValue, enc.inputProof]);
const task = await publicClient.readContract({
  address: record.VeilAgentVaultV3,
  abi,
  functionName: 'getTask',
  args: [id],
});
if (task.state !== 2) throw Error('Task was not paid');
let replayed = false;
try {
  await write(boss, 'payTask', [id, enc.encryptedValue, enc.inputProof]);
  replayed = true;
} catch {
  replayed = false;
}
if (replayed) throw Error('Replay paid twice');
await write(boss, 'discloseTask', [id, auditor.address]);
const [handle] = await publicClient.readContract({
  address: record.VeilAgentVaultV3,
  abi,
  functionName: 'getReceipt',
  args: [id],
});

async function decrypt(account) {
  const transportKeyPair = await fhe.generateTransportKeyPair();
  const signedPermit = await fhe.signLegacyDecryptionPermit({
    contractAddresses: [record.VeilAgentVaultV3],
    startTimestamp: Math.floor(Date.now() / 1000) - 60,
    durationSeconds: 86400,
    signerAddress: account.address,
    signer: wallet(account),
    transportKeyPair,
  });
  const [value] = await fhe.decryptValues({
    encryptedValues: [handle],
    contractAddress: record.VeilAgentVaultV3,
    transportKeyPair,
    signedPermit,
  });
  return BigInt(value.value);
}

const auditorAmount = await decrypt(auditor);
if (auditorAmount !== 80n) throw Error('Auditor decrypted ' + auditorAmount);
let strangerDenied = false;
try {
  await decrypt(mnemonicToAccount(mnemonic, { addressIndex: 5 }));
} catch {
  strangerDenied = true;
}
if (!strangerDenied) throw Error('Unauthorized decrypt succeeded');
console.log(
  JSON.stringify(
    {
      taskId: String(id),
      payHash: paid.hash,
      payGas: String(paid.gas),
      auditorAmount: String(auditorAmount),
      replayBlocked: true,
      strangerDenied: true,
    },
    null,
    2,
  ),
);
