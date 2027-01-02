import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  getAddress,
  keccak256,
  stringToHex,
  type Address,
  type Hex,
  type EIP1193Provider,
} from 'viem';
import { bscTestnet, hardhat } from 'viem/chains';
import { ZamaSDK, MemoryStorage } from '@zama-fhe/sdk';
import { setFhevmRuntimeConfig } from '@fhevm/sdk/viem';
import { createFhevmCleartextClient } from '@fhevm/sdk/viem/cleartext';
import vaultAbi from '../../abi/VeilAgentVaultV3.json';
import testnet from '../../deployed/bscTestnet-v3.json';

export const vaultAbiJson = vaultAbi;
export const localFheChain = {
  id: 31337,
  fhevm: {
    contracts: {
      acl: { address: '0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D' as Address },
      inputVerifier: { address: '0x36772142b74871f255CbD7A3e89B401d3e45825f' as Address },
      kmsVerifier: { address: '0x901F8942346f7AB3a01F6D7613119Bca447Bb030' as Address },
      protocolConfig: { address: '0x44aA028fd264C76BF4A8f8B4d8A5272f6AE25CAc' as Address },
    },
    relayerUrl: 'http://127.0.0.1:8545',
    gateway: {
      id: 100733346448153,
      contracts: {
        decryption: { address: '0xEaaA2FC6BC259dF015Aa7Dc8e59e0B67df622721' as Address },
        inputVerification: { address: '0x6189F6c0c3E40B4a3c72ec86262295D78d845297' as Address },
      },
    },
  },
};

export type LocalRecord = {
  chainId: number;
  rpc: string;
  token: Address;
  VeilAgentVaultV3: Address;
  owner: Address;
  boss: Address;
  workers: Address[];
  auditor: Address;
};

export type WalletSession = {
  chainId: number;
  address: Address;
  vault: Address;
  owner: Address;
  rpc: string;
  local: boolean;
};

function provider(): EIP1193Provider {
  const eth = window.ethereum;
  if (!eth) throw Error('Install a browser wallet such as MetaMask to connect.');
  return eth;
}

export async function connectWallet(): Promise<WalletSession> {
  const eth = provider();
  const [account] = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
  if (!account) throw Error('No wallet account was selected.');
  const chainId = Number(await eth.request({ method: 'eth_chainId' }));
  if (chainId === 31337) {
    const local = await loadLocal();
    return {
      chainId,
      address: getAddress(account),
      vault: getAddress(local.VeilAgentVaultV3),
      owner: getAddress(local.owner),
      rpc: local.rpc,
      local: true,
    };
  }
  if (chainId !== 97) throw Error('Switch the wallet to local Hardhat (31337) or BSC testnet (97).');
  return {
    chainId,
    address: getAddress(account),
    vault: getAddress(testnet.VeilAgentVaultV3),
    owner: getAddress(testnet.deployer),
    rpc: 'https://bsc-testnet-rpc.publicnode.com',
    local: false,
  };
}

async function loadLocal(): Promise<LocalRecord> {
  const res = await fetch(new URL('local-v3.json', location.origin + import.meta.env.BASE_URL));
  if (!res.ok) throw Error('Local vault record missing. Run node scripts/local-v3-setup.mjs against Hardhat.');
  return (await res.json()) as LocalRecord;
}

function clients(session: WalletSession) {
  const chain = session.local ? hardhat : bscTestnet;
  const publicClient = createPublicClient({ chain, transport: http(session.rpc) });
  const walletClient = createWalletClient({
    account: session.address,
    chain,
    transport: custom(provider(), { retryCount: 0 }),
  });
  return { publicClient, walletClient };
}

async function encryptLocal(session: WalletSession, value: bigint) {
  setFhevmRuntimeConfig({});
  const { publicClient } = clients(session);
  const fhe = createFhevmCleartextClient({ publicClient, chain: localFheChain });
  const enc = await fhe.encryptValue({
    value: { type: 'euint64', value },
    contractAddress: session.vault,
    userAddress: session.address,
  });
  return [enc.encryptedValue, enc.inputProof] as const;
}

async function encryptTestnet(session: WalletSession, value: bigint) {
  const { publicClient, walletClient } = clients(session);
  const [{ createConfig }, { web }, { bscTestnet: fheChain }] = await Promise.all([
    import('@zama-fhe/sdk/viem'),
    import('@zama-fhe/sdk/web'),
    import('@zama-fhe/sdk/chains'),
  ]);
  const sdk = new ZamaSDK(
    createConfig({
      chains: [{ ...fheChain, network: session.rpc }],
      publicClient,
      walletClient,
      storage: new MemoryStorage(),
      relayers: { [fheChain.id]: web({ timeout: 300000 }) },
    }),
  );
  try {
    const enc = await sdk.encrypt(
      {
        values: [{ type: 'euint64', value }],
        contractAddress: session.vault,
        userAddress: session.address,
      },
      { timeout: 300000 },
    );
    return [enc.encryptedValues[0], enc.inputProof] as const;
  } finally {
    sdk.terminate();
  }
}

export async function encryptAmount(session: WalletSession, value: bigint) {
  return session.local ? encryptLocal(session, value) : encryptTestnet(session, value);
}

export async function decryptHandle(session: WalletSession, handle: Hex) {
  const { publicClient, walletClient } = clients(session);
  if (session.local) {
    setFhevmRuntimeConfig({});
    const fhe = createFhevmCleartextClient({ publicClient, chain: localFheChain });
    const transportKeyPair = await fhe.generateTransportKeyPair();
    const signedPermit = await fhe.signLegacyDecryptionPermit({
      contractAddresses: [session.vault],
      startTimestamp: Math.floor(Date.now() / 1000) - 60,
      durationSeconds: 86400,
      signerAddress: session.address,
      signer: walletClient,
      transportKeyPair,
    });
    const [value] = await fhe.decryptValues({
      encryptedValues: [handle],
      contractAddress: session.vault,
      transportKeyPair,
      signedPermit,
    });
    return BigInt(value.value as bigint | number | string);
  }
  const [{ createConfig }, { web }, { bscTestnet: fheChain }] = await Promise.all([
    import('@zama-fhe/sdk/viem'),
    import('@zama-fhe/sdk/web'),
    import('@zama-fhe/sdk/chains'),
  ]);
  const sdk = new ZamaSDK(
    createConfig({
      chains: [{ ...fheChain, network: session.rpc }],
      publicClient,
      walletClient,
      storage: new MemoryStorage(),
      relayers: { [fheChain.id]: web({ timeout: 300000 }) },
    }),
  );
  try {
    const result = await sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: session.vault }], {
      timeout: 150000,
    });
    const v = result[handle];
    if (typeof v !== 'bigint' && typeof v !== 'number') throw Error('Missing decryption result.');
    return BigInt(v);
  } finally {
    sdk.terminate();
  }
}

export async function readTask(session: WalletSession, id: bigint) {
  const { publicClient } = clients(session);
  return publicClient.readContract({
    address: session.vault,
    abi: vaultAbi,
    functionName: 'getTask',
    args: [id],
  }) as Promise<{ owner: Address; boss: Address; worker: Address; state: number; delivery: Hex; label: string }>;
}

export async function readWorkspace(session: WalletSession) {
  const { publicClient } = clients(session);
  return publicClient.readContract({
    address: session.vault,
    abi: vaultAbi,
    functionName: 'workspace',
    args: [session.owner],
  }) as Promise<[Address, number, boolean, Address, bigint, bigint]>;
}

async function write(session: WalletSession, functionName: string, args: unknown[]) {
  const { publicClient, walletClient } = clients(session);
  const hash = await walletClient.writeContract({
    address: session.vault,
    abi: vaultAbi,
    functionName,
    args,
    chain: session.local ? hardhat : bscTestnet,
    account: session.address,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw Error('Transaction reverted.');
  return hash;
}

export async function postTask(session: WalletSession, worker: Address, brief: string) {
  return write(session, 'postTaskFor', [session.owner, worker, keccak256(stringToHex(brief)), brief.slice(0, 48)]);
}

export async function completeTask(session: WalletSession, id: bigint, delivery: string) {
  return write(session, 'completeTask', [id, keccak256(stringToHex(delivery))]);
}

export async function payTask(session: WalletSession, id: bigint, amount: bigint) {
  const task = await readTask(session, id);
  if (task.state === 2) throw Error('Already paid. No second payment was sent.');
  if (task.state !== 1) throw Error('Task is not completed.');
  const enc = await encryptAmount(session, amount);
  return write(session, 'payTask', [id, enc[0], enc[1]]);
}

export async function discloseTask(session: WalletSession, id: bigint, reviewer: Address) {
  return write(session, 'discloseTask', [id, reviewer]);
}

export async function receiptHandles(session: WalletSession, id: bigint) {
  const { publicClient } = clients(session);
  return publicClient.readContract({
    address: session.vault,
    abi: vaultAbi,
    functionName: 'getReceipt',
    args: [id],
  }) as Promise<[Hex, Hex]>;
}

export async function taskCount(session: WalletSession) {
  const { publicClient } = clients(session);
  return publicClient.readContract({
    address: session.vault,
    abi: vaultAbi,
    functionName: 'taskCount',
  }) as Promise<bigint>;
}
