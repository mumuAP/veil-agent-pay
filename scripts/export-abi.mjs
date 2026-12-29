import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const artifact = read('artifacts/contracts/VeilAgentPay.sol/VeilAgentPay.json');
if (!artifact.abi.some((item) => item.name === 'getReceipt')) throw Error('Compile v2 first');
mkdirSync('abi', { recursive: true });
const out = JSON.stringify(artifact.abi, null, 2) + '\n';
writeFileSync('abi/VeilAgentPayV2.json', out);
if (process.argv.includes('--activate')) {
  const d = read('deployed/bscTestnet-v2.json');
  const evidence = JSON.parse(readFileSync('JUDGE_EVIDENCE.md', 'utf8').split('```json')[1].split('```')[0]).contracts
    .v2;
  if (
    d.chainId !== 97 ||
    evidence.address !== d.VeilAgentPay ||
    evidence.creation !== 'exact_match' ||
    evidence.runtime !== 'exact_match'
  )
    throw Error('Verify v2 first');
  writeFileSync('web/src/VeilAgentPay.json', out);
  writeFileSync('web/src/bscTestnet.json', JSON.stringify(d, null, 2) + '\n');
  console.log('Local web config now points to verified v2', d.VeilAgentPay);
}
console.log('V2 ABI exported. V1 preserved in abi/VeilAgentPay.json.');
