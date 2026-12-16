import fhevmPlugin from '@fhevm/hardhat-plugin-v3';
import hardhatToolboxViemPlugin from '@nomicfoundation/hardhat-toolbox-viem';
import { configVariable, defineConfig } from 'hardhat/config';
import { readFileSync } from 'node:fs';
const accounts =
  process.argv.includes('bscTestnet') && process.argv.includes('run')
    ? [
        (JSON.parse(readFileSync('secrets/wallets.json', 'utf8')) as { deployer: { privateKey: string } }).deployer
          .privateKey,
      ]
    : [];
const profile = { version: '0.8.27', settings: { optimizer: { enabled: true, runs: 200 } } };
export default defineConfig({
  plugins: [hardhatToolboxViemPlugin, fhevmPlugin],
  solidity: { profiles: { default: profile, production: profile } },
  networks: { bscTestnet: { type: 'http', chainId: 97, url: 'https://bsc-testnet-rpc.publicnode.com', accounts } },
  verify: { etherscan: { apiKey: configVariable('ETHERSCAN_API_KEY') }, sourcify: { enabled: true } },
});
