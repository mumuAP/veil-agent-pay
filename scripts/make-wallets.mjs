import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { execFileSync } from 'node:child_process';
const names = ['deployer', 'boss', 'worker-research', 'worker-summary', 'worker-translation', 'auditor', 'demo-owner'];
const path = 'secrets/wallets.json';
for (const file of [path, 'secrets/demo-wallets.json', '.env']) execFileSync('git', ['check-ignore', '-q', file]);
mkdirSync('secrets', { recursive: true });
const data = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
const env = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {};
try {
  for (const name of names) {
    const key =
      data[name]?.privateKey ?? (name === 'deployer' ? env.DEPLOYER_PRIVATE_KEY : undefined) ?? generatePrivateKey();
    const address = privateKeyToAccount(key).address;
    if (data[name] && address !== data[name].address) throw Error();
    data[name] = { address, privateKey: key };
  }
  if (new Set(names.map((n) => data[n].address)).size !== names.length) throw Error();
  const save = (file, x) => {
    const content = JSON.stringify(x, null, 2);
    if (existsSync(file) && readFileSync(file, 'utf8') !== content) throw Error();
    if (!existsSync(file)) writeFileSync(file, content, { flag: 'wx', mode: 0o600 });
  };
  save(path, data);
  save('secrets/demo-wallets.json', Object.fromEntries(names.slice(1).map((n) => [n, data[n]])));
  save('secrets/addresses.json', Object.fromEntries(names.map((n) => [n, data[n].address])));
  for (const n of names) console.log(n, data[n].address);
} catch {
  console.error('Wallet validation failed. Existing files preserved.');
  process.exitCode = 1;
}
