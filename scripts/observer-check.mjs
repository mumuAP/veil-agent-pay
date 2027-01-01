// Reads the three recorded v3 payment receipts from the public BSC testnet RPC. Read-only.
import { createPublicClient, fallback, http } from 'viem';

const rpc = createPublicClient({
  transport: fallback([
    http('https://bsc-testnet-rpc.publicnode.com'),
    http('https://bsc-testnet-dataseed.bnbchain.org'),
  ]),
});
const vault = '0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260';
const token = '0xbd875fbc6048461f703691793049da082cef9e78';
const paymentProcessed = '0x719b031e64235876e478ff718aca76605499557fbc52ef88ed23c129ee34c942';
const confidentialTransfer = '0x67500e8d0ed826d2194f514dd0d8124f35648ab6e3fb5e6ed867134cffe661e9';
const trivialEncrypt = '0x063ccd1bba45151d91f6a418065047a3d048d058a922535747bb2b575a01d236';
const payments = [
  ['task 1 paid 100', '0x2673add4e2e9c9432695ec09499f45d19474d839049e3d582470f5214dbb788a'],
  ['task 2 paid 80', '0x22b5c1e6ed26d9cfb113f6b13f0c6bea535f35de1faaa77ed57d46c14a30c03d'],
  ['task 3 paid 0', '0x3647933b218ace2eecd9e092736b05b0a7b29a241556bba05ed14ac4251dd861'],
];

if ((await rpc.getChainId()) !== 97) throw new Error('RPC is not BSC testnet');
for (const [label, hash] of payments) {
  const receipt = await rpc.getTransactionReceipt({ hash });
  const logs = receipt.logs;
  const vaultLogs = logs.filter((l) => l.address.toLowerCase() === vault && l.topics[0] === paymentProcessed);
  const tokenLogs = logs.filter((l) => l.address.toLowerCase() === token && l.topics[0] === confidentialTransfer);
  const trivials = logs.filter((l) => l.topics[0] === trivialEncrypt);
  const plaintexts = [...new Set(trivials.map((l) => BigInt('0x' + l.data.slice(2, 66)).toString()))];
  console.log(
    [
      label.padEnd(16),
      receipt.status,
      'gas ' + receipt.gasUsed,
      'logs ' + logs.length,
      'vault events ' + vaultLogs.length + (vaultLogs.every((l) => l.data === '0x') ? ' (empty data)' : ''),
      'token events ' + tokenLogs.length + (tokenLogs.every((l) => l.data === '0x') ? ' (empty data)' : ''),
      'trivial encrypts ' + trivials.length + ' plaintext ' + plaintexts.join(','),
    ].join(' | '),
  );
}
