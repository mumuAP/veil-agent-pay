import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createPublicClient, createWalletClient, getAddress, http, type Hex, type Address, type Abi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet as chain } from 'viem/chains';
import { MemoryStorage, ZamaSDK } from '@zama-fhe/sdk';
import { bscTestnet } from '@zama-fhe/sdk/chains';
import { createConfig } from '@zama-fhe/sdk/viem';
import { node } from '@zama-fhe/sdk/node';
import { token, underlying, registry, connect, verifyToken } from '../../scripts/network.mjs';

export const root = (file: string) => fileURLToPath(new URL('../../' + file, import.meta.url));
function read<T>(path: string): T {
  return JSON.parse(readFileSync(root(path), 'utf8')) as T;
}
export const workers = ['worker-research', 'worker-summary', 'worker-translation'] as const;
export type Role = 'deployer' | 'auditor' | 'boss' | (typeof workers)[number];
type Wallet = { address: Address; privateKey: Hex };
export const wallets = () => read<Record<Role, Wallet>>('secrets/wallets.json');
export function deployment() {
  const d = read<{
    chainId: number;
    VeilAgentPay: Address;
    token: Address;
    underlying: Address;
    registry: Address;
    deployer: Address;
    deploymentTx: Hex;
  }>('deployed/bscTestnet.json');
  if (
    d.chainId !== 97 ||
    getAddress(d.token) !== token ||
    getAddress(d.underlying) !== underlying ||
    getAddress(d.registry) !== registry
  )
    throw Error('Deployment configuration mismatch');
  return d;
}
export const abi = read<Abi>('abi/VeilAgentPay.json');
export async function provider() {
  const { url } = await connect();
  const client = createPublicClient({
    chain,
    transport: http(url, { timeout: 25000, retryCount: 2 }),
    pollingInterval: 1500,
  });
  if ((await client.getChainId()) !== 97 || bscTestnet.id !== 97) throw Error('Expected chain 97');
  await verifyToken(client);
  return { url, client };
}
export function identity({ url, client }: Awaited<ReturnType<typeof provider>>, wallet: Wallet) {
  const account = privateKeyToAccount(wallet.privateKey);
  if (getAddress(wallet.address) !== account.address) throw Error('Signer mismatch');
  const walletClient = createWalletClient({ account, chain, transport: http(url, { retryCount: 0, timeout: 30000 }) });
  const sdk = new ZamaSDK(
    createConfig({
      chains: [{ ...bscTestnet, network: url }],
      publicClient: client,
      walletClient,
      storage: new MemoryStorage(),
      relayers: { [bscTestnet.id]: node() },
    }),
  );
  return { sdk, walletClient, address: account.address };
}
export const encrypt = ({ sdk, address }: ReturnType<typeof identity>, contractAddress: Address, values: bigint[]) =>
  sdk.encrypt(
    { values: values.map((value) => ({ type: 'euint64', value })), contractAddress, userAddress: address },
    { timeout: 120000 },
  );
export async function decrypt(sdk: ZamaSDK, contractAddress: Address, encryptedValue: Hex) {
  const result = await sdk.decryption.decryptValues([{ encryptedValue, contractAddress }], { timeout: 120000 });
  const value = result[encryptedValue];
  if (typeof value !== 'bigint' && typeof value !== 'number') throw Error('Missing euint64 decryption');
  return BigInt(value);
}
export function details(error: unknown) {
  const parts: string[] = [];
  for (let e: unknown = error; e instanceof Error && parts.length < 6; e = e.cause)
    parts.push(e.name + ' ' + e.message.slice(0, 350));
  return parts
    .join(' / ')
    .replace(/[a-f0-9]{64,}/gi, '[redacted]')
    .replace(/(https?:\/\/[^/?\s]+)[^\s]*/g, '$1');
}
