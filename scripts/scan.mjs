import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 100 * 1024 * 1024 });
const keys = new Set();
function collect(path) {
  if (statSync(path).isDirectory()) {
    for (const f of readdirSync(path)) collect(join(path, f));
    return;
  }
  const text = readFileSync(path, 'utf8');
  // Discover candidate secrets only in local credential files. Compare exact values in git.
  if (path.includes('deployment-progress') || path.endsWith('addresses.json')) return;
  for (const m of text.matchAll(/(?:^|[^a-f0-9])(?:0x)?([a-f0-9]{64})(?![a-f0-9])/gi)) keys.add(m[1].toLowerCase());
}
for (const f of ['secrets/wallets.json', 'secrets/demo-wallets.json', '.env', '.env.local', 'wallet.key'])
  git('check-ignore', '-q', f);
collect('secrets');
for (const f of readdirSync('.').filter((x) => /^\.env($|\.)/.test(x))) collect(f);
if (keys.size < 7) throw Error('Expected seven local keys');
const check = (text) => {
  const lower = text.toLowerCase();
  for (const key of keys) if (lower.includes(key)) throw Error('Credential match. Stop publication.');
};
const files = [
  ...new Set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean)),
];
for (const f of files) {
  if (/(^|\/)(secrets|work|node_modules|\.env[^/]*)(\/|$)|\.key$/i.test(f)) throw Error('Sensitive path');
  check(f);
  if (existsSync(f)) check(readFileSync(f, 'utf8'));
}
for (const row of git('ls-files', '--stage').trim().split('\n').filter(Boolean))
  check(git('cat-file', 'blob', row.split(' ')[1]));
const objects = git('rev-list', '--objects', '--all').trim().split('\n').filter(Boolean);
for (const row of objects) {
  check(row);
  const id = row.split(' ')[0];
  check(git('cat-file', '-p', id));
}
console.log('PASS:', files.length, 'files, index and', objects.length, 'history objects. Local credentials excluded.');

// Scan the actual Vite assets, even though dist is excluded by Git.
let assets = 0;
function scanOutput(path) {
  for (const f of readdirSync(path, { withFileTypes: true })) {
    const p = join(path, f.name);
    if (f.isSymbolicLink()) throw Error('Unexpected symlink in build');
    if (f.isDirectory()) {
      scanOutput(p);
      continue;
    }
    if (/\.map$|wallets\.json$|\.env|\.key$/i.test(f.name)) throw Error('Unexpected file in build');
    check(readFileSync(p, 'utf8'));
    assets++;
  }
}
if (existsSync('web/dist')) {
  scanOutput('web/dist');
  if (!existsSync('web/dist/index.html') || !assets) throw Error('Incomplete frontend build');
  console.log('PASS:', assets, 'static assets scanned.');
} else if (process.argv.includes('--web')) throw Error('Build web before scanning');
