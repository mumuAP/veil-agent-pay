import { provider, identity, encrypt, wallets, details } from './lib.js';
import { token, underlying } from '../../scripts/network.mjs';
async function main() {
  const net = await provider();
  const user = identity(net, wallets().boss);
  try {
    const entry = await user.sdk.registry.getConfidentialToken(underlying);
    if (!entry?.isValid || entry.confidentialTokenAddress.toLowerCase() !== token.toLowerCase())
      throw Error('Unregistered wrapper');
    console.log('Valid wrapper on chain 97');
    const r = await encrypt(user, token, [0n]);
    if (r.encryptedValues.length !== 1 || r.inputProof === '0x') throw Error('Missing proof');
    console.log('Relayer issued an encrypted zero and input proof. No transaction sent.');
  } finally {
    await user.sdk.terminate();
  }
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(details(e));
    process.exit(1);
  });
