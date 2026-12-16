import { createPublicClient, http, parseAbi, getAddress } from 'viem';
import { bscTestnet } from 'viem/chains';
export const token = getAddress('0xbD875FBC6048461f703691793049Da082CeF9e78');
export const registry = getAddress('0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43');
export const underlying = getAddress('0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC');
export const urls = ['https://bsc-testnet-rpc.publicnode.com', 'https://bsc-testnet-dataseed.bnbchain.org'];
export async function connect() {
  for (const url of urls) {
    const client = createPublicClient({ chain: bscTestnet, transport: http(url, { timeout: 12000, retryCount: 0 }) });
    try {
      if ((await client.getChainId()) !== 97) throw Error('Unexpected chain');
      console.log('Chain 97', url);
      return { client, url };
    } catch (e) {
      console.warn(url, e.shortMessage ?? e.message, e.cause?.cause?.code ?? '');
    }
  }
  throw Error('No BSC testnet connection');
}
export async function verifyToken(client) {
  if (!(await client.getCode({ address: token }))) throw Error('Missing token code');
  const abi = parseAbi([
    'function decimals() view returns (uint8)',
    'function underlying() view returns (address)',
    'function rate() view returns (uint256)',
  ]);
  const read = (functionName, address = token) => client.readContract({ address, abi, functionName });
  const u = await read('underlying');
  console.log('underlying', u);
  if (
    getAddress(u) !== underlying ||
    (await read('decimals')) !== 6 ||
    (await read('decimals', u)) !== 6 ||
    (await read('rate')) !== 1n
  )
    throw Error('Unexpected token');
}
