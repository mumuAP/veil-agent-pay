import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const artifact = JSON.parse(readFileSync('artifacts/contracts/VeilAgentPay.sol/VeilAgentPay.json', 'utf8'));
mkdirSync('abi', { recursive: true });
writeFileSync('abi/VeilAgentPay.json', JSON.stringify(artifact.abi, null, 2) + '\n');
console.log('ABI exported:', artifact.abi.length, 'entries');
