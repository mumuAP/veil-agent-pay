import {
  createPublicClient,
  createWalletClient,
  custom,
  fallback,
  formatUnits,
  getAddress,
  http,
  parseUnits,
  zeroHash,
  type Abi,
  type Address,
  type Hex,
  type EIP1193Provider,
} from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { bscTestnet as chain } from 'viem/chains';
import { publicActor, demoRoles } from './demo-identities.js';
import meta from './bscTestnet.json';
import json from './VeilAgentPay.json';
import { ZamaSDK, MemoryStorage } from '@zama-fhe/sdk';
export const contract = getAddress(meta.VeilAgentPay),
  token = getAddress(meta.token),
  underlying = getAddress(meta.underlying),
  abi = json as Abi;
export const v2 = json.some((item) => 'name' in item && item.name === 'getReceipt');
export const urls = ['https://bsc-testnet-rpc.publicnode.com', 'https://bsc-testnet-dataseed.bnbchain.org'];
export const rpc = createPublicClient({
  chain,
  transport: fallback(
    urls.map((url) => http(url, { timeout: 14000, retryCount: 0 })),
    { retryCount: 1 },
  ),
  pollingInterval: 1100,
});
export const roles = ['Owner', 'Boss agent', 'Research', 'Summary', 'Translation', 'Auditor', 'Observer'];
export const workers = [2, 3, 4];
export const short = (a: string) => a.slice(0, 6) + '…' + a.slice(-4);
export const display = (v: bigint) => formatUnits(v, 6);
export function units(input: string) {
  if (!/^\d{1,14}(\.\d{1,6})?$/.test(input.trim())) throw Error('Enter a positive amount with up to six decimals.');
  const n = parseUnits(input.trim(), 6);
  if (n <= 0n || n >= 2n ** 64n) throw Error('Amount outside the supported range.');
  return n;
}
export const read = (functionName: string, args: unknown[] = [], blockNumber?: bigint) =>
  rpc.readContract({ address: contract, abi, functionName, args, blockNumber });
export function message(e: unknown) {
  const info: string[] = [];
  for (let x: unknown = e; x instanceof Error && info.length < 8; x = x.cause) info.push(x.name + ' ' + x.message);
  const t = info.join(' ');
  if (/NotEntitledError|not authorized to decrypt|not allowed to decrypt|user .*not allowed.*handle/i.test(t))
    return 'Access denied: you are not allowed to decrypt this value';
  if (/insufficient funds|not enough funds/i.test(t))
    return 'Insufficient test gas. Check the active wallet and top up only on BSC testnet.';
  if (/user rejected|denied transaction/i.test(t)) return 'Signature cancelled.';
  if (
    /timeout|failed to fetch|network error|connection closed|connection reset|fetch failed|temporarily unavailable|unavailable ciphertext|not yet ready|too many requests|\b(429|502|503|504)\b|HTTP request|timed out/i.test(
      t,
    )
  )
    return 'Network unavailable. Check the RPC and Zama relayer, then retry.';
  if (e instanceof Error && e.constructor === Error && e.message.length < 145 && !e.message.includes('0x'))
    return e.message;
  return 'Request failed. Check the signer, task status and network before trying again.';
}
declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}
type Mode = 'demo' | 'guest' | 'injected';
const random = () => privateKeyToAccount(generatePrivateKey());
function guestActors() {
  const id = 'veil:testnet:97:guest:v1';
  const saved = localStorage.getItem(id);
  const values: Hex[] = saved ? JSON.parse(saved) : demoRoles.map(() => generatePrivateKey());
  if (values.length !== 6) throw Error('Guest wallet storage is incomplete.');
  if (!saved) localStorage.setItem(id, JSON.stringify(values));
  return values.map((k) => privateKeyToAccount(k));
}
export class Identity {
  actors: ReturnType<typeof random>[];
  addresses: Address[];
  sdkMap = new Map<number, Promise<ZamaSDK>>();
  url = urls[0];
  constructor(
    readonly mode: Mode = 'demo',
    owner?: Address,
  ) {
    this.actors = [...(mode === 'demo' ? demoRoles.map((n) => publicActor(n)) : guestActors()), random()];
    this.addresses = this.actors.map((a) => a.address);
    if (owner) this.addresses[0] = owner;
  }
  async check() {
    for (const url of urls)
      try {
        const publicRpc = createPublicClient({ chain, transport: http(url, { timeout: 11000, retryCount: 0 }) });
        if ((await publicRpc.getChainId()) === 97 && getAddress((await read('token')) as Address) === token) {
          this.url = url;
          return;
        }
      } catch {
        continue;
      }
    throw Error('Cannot verify BSC testnet and the deployed token.');
  }
  async signer(i: number) {
    if (i === 0 && this.mode === 'injected') {
      const provider = window.ethereum;
      if (!provider || Number(await provider.request({ method: 'eth_chainId' })) !== 97)
        throw Error('Switch your wallet to BNB Smart Chain Testnet (97).');
      const [active] = await provider.request({ method: 'eth_accounts' });
      if (!active || getAddress(active) !== this.addresses[0])
        throw Error('Wallet changed. Reconnect before continuing.');
      return createWalletClient({ account: this.addresses[0], chain, transport: custom(provider, { retryCount: 0 }) });
    }
    return createWalletClient({
      account: this.actors[i],
      chain,
      transport: http(this.url, { retryCount: 0, timeout: 30000 }),
    });
  }
  async initSdk(i: number) {
    return new ZamaSDK(await this.config(i));
  }
  async config(i: number) {
    const [{ createConfig }, { web }, { bscTestnet }] = await Promise.all([
      import('@zama-fhe/sdk/viem'),
      import('@zama-fhe/sdk/web'),
      import('@zama-fhe/sdk/chains'),
    ]);
    const walletClient = await this.signer(i);
    return createConfig({
      chains: [{ ...bscTestnet, network: this.url }],
      publicClient: rpc,
      walletClient,
      storage: new MemoryStorage(),
      relayers: { [bscTestnet.id]: web({ timeout: 300000 }) },
    });
  }
  sdk(i: number) {
    if (!this.sdkMap.has(i)) this.sdkMap.set(i, this.initSdk(i));
    return this.sdkMap.get(i)!;
  }
  async encrypt(i: number, values: bigint[]) {
    const sdk = await this.sdk(i);
    return sdk.encrypt(
      {
        values: values.map((value) => ({ type: 'euint64', value })),
        contractAddress: contract,
        userAddress: this.addresses[i],
      },
      { timeout: 300000 },
    );
  }
  onRetry: (message: string) => void = () => {};
  async retryRead<T>(operation: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await operation();
      } catch (e) {
        if (attempt >= 3 || !message(e).startsWith('Network unavailable')) throw e;
        const seconds = 2 ** (attempt + 1);
        this.onRetry('Decryption delayed · Retry ' + (attempt + 1) + ' of 3 in ' + seconds + 's · No new payment');
        await new Promise((r) => setTimeout(r, seconds * 1000));
      }
    }
  }
  open(i: number, h: Hex) {
    return this.retryRead(() => this.decryptOnce(i, h));
  }
  private async decryptOnce(i: number, h: Hex) {
    if (h === zeroHash) throw Error('No encrypted value yet. Process a payment or set a limit first.');
    const r = await (
      await this.sdk(i)
    ).decryption.decryptValues([{ encryptedValue: h, contractAddress: contract }], { timeout: 150000 });
    const v = r[h];
    if (typeof v !== 'bigint' && typeof v !== 'number') throw Error('Missing decryption result.');
    return BigInt(v);
  }
  dispose() {
    for (const item of this.sdkMap.values()) void item.then((s) => s.terminate()).catch(() => {});
    this.sdkMap.clear();
  }
}
export async function injected() {
  const p = window.ethereum;
  if (!p) throw Error('Install a browser wallet such as MetaMask to connect.');
  if (Number(await p.request({ method: 'eth_chainId' })) !== 97)
    await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x61' }] });
  if (Number(await p.request({ method: 'eth_chainId' })) !== 97) throw Error('Switch to BSC testnet (97).');
  const [address] = await p.request({ method: 'eth_requestAccounts' });
  return new Identity('injected', getAddress(address));
}
