import { existsSync } from 'node:fs';
import { getAddress, formatEther } from 'viem';
import { connect, token, underlying, registry } from './network.mjs';
import { pathFor, readJSON, saveJSON, budget, once, deployData, artifact, deployment, abiFile } from './v3-budget.mjs';
async function main() {
  const { client } = await connect();
  const { abi, deployedBytecode } = readJSON(artifact);
  if ((deployedBytecode.length - 2) / 2 > 24576) throw Error();
  if (!existsSync(pathFor(abiFile))) saveJSON(abiFile, abi);
  if (JSON.stringify(readJSON(abiFile)) !== JSON.stringify(abi)) throw Error();
  if (existsSync(pathFor(deployment))) {
    console.log('Already deployed', readJSON(deployment).VeilAgentVaultV3);
    return;
  }
  const funding = await budget(client, true);
  if (process.argv[2] !== '--send') return;
  const r = await once(client, 'deploy', 'deployer', async () => ({ data: deployData() }), funding.gasPrice);
  const address = r.contractAddress;
  if (
    !address ||
    !(await client.getCode({ address })) ||
    (await client.getTransaction({ hash: r.transactionHash })).input !== deployData() ||
    getAddress(await client.readContract({ address, abi, functionName: 'token' })) !== token
  )
    throw Error();
  const b = await client.getBlock({ blockNumber: r.blockNumber });
  const record = {
    chainId: 97,
    VeilAgentVaultV3: address,
    token,
    underlying,
    registry,
    deployer: getAddress(r.from),
    deploymentTx: r.transactionHash,
    blockNumber: Number(r.blockNumber),
    gasUsed: String(r.gasUsed),
    feeTBNB: formatEther(r.gasUsed * r.effectiveGasPrice),
    timestamp: new Date(Number(b.timestamp) * 1000).toISOString(),
    funding,
  };
  saveJSON(deployment, record);
  console.log(address, 'deployed', record.gasUsed);
}
main().catch((e) => {
  console.error('V3 deployment halted. Reconcile journal before continuing.', e.name);
  process.exitCode = 1;
});
