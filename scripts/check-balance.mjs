import { readFileSync } from 'node:fs';
import { formatEther } from 'viem';
import { connect } from './network.mjs';
const address = JSON.parse(readFileSync(new URL('../secrets/addresses.json', import.meta.url))).deployer;
const { client } = await connect();
console.log(address, formatEther(await client.getBalance({ address })), 'tBNB');
