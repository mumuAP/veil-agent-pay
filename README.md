# Veil Agent Pay

Confidential payments between AI agents on BSC testnet (chain 97), built on the [Zama Hardhat template](https://github.com/zama-ai/fhevm-hardhat-template) under BSD-3-Clause-Clear.

A research agent can accept work without advertising its rates to competitors. The boss pays from its own [cUSDCMock](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) balance. Each owner controls a separate workspace. Task descriptions, participants, status, counts and timing are public. Keep secrets out of descriptions.

**BSC testnet** · [VeilAgentPay](https://testnet.bscscan.com/address/0x5b187b4d46a0df183c62a2bb911d02cdad16377d) · [Deployment transaction](https://testnet.bscscan.com/tx/0x6ec626e52d5ffb410a5f12e11a8203deb1055deecd6fa5e56f18f0c9c956a42e) · [Sourcify verification](https://sourcify.dev/server/repo-ui/97/0x5b187b4d46a0df183c62a2bb911d02cdad16377d)

The contract at `0x5b187b4d46a0df183c62a2bb911d02cdad16377d` was deployed at block 148798138. Sourcify confirmed exact creation and runtime matches. Separate BscScan verification was skipped because no Etherscan API key was provided. See the [deployment record](deployed/bscTestnet.json) and [ABI](abi/VeilAgentPay.json).

## Live test

The [smoke run](deployed/smoketest-report.json) contains 25 successful transaction receipts and 12 checks. With a total cap of 1,000 and individual caps of 400, the research, summary and translation workers decrypted 120, 80 and 50 cUSDCMock respectively. The owner and auditor each decrypted a total of 250. All three unauthorized income requests returned `NotEntitledError`. A further request for 500 settled at zero and left total spend unchanged. Report amounts use six decimal places, so 120 tokens appear as 120000000 base units.

Gas used by `payTask` was 1,253,478 for research, 1,191,871 for summary, 1,191,859 for translation and 1,106,428 for the over-cap request. These figures include storage and ACL updates. This demonstration publishes its test inputs and decrypted results deliberately.

[Two consecutive demo runs](deployed/demo-runs.json) then settled tasks 5–8 and 9–12. Each added 250 to the same workspace. The final worker totals were 360, 240 and 150. Both runs rejected all three unauthorized reads and settled the fourth task at zero.

## Confidential settlement

Amounts and cumulative limits use encrypted unsigned 64-bit values in millionths of a token. Unset limits count as zero. Encrypted comparisons check both caps and reject wraparound. Branching on a secret comparison would leak the outcome. `FHE.select` substitutes encrypted zero when either check fails. The ledger credits the amount returned by ERC-7984, which can also be zero for insufficient balance. Paid means processed, including zero. Missing operator authorization reverts.

- A worker can decrypt its own earnings and last transfer. The boss also sees those handles, the total and the caps.
- The owner sees caps and total spend. The auditor sees total spend. Neither receives direct access to earnings. Comparing successive totals can reveal a single payment. Public deposits and withdrawals can give additional clues.
- Permission grants persist on old handles. A replacement boss receives current total and budget access. Refresh worker caps to share them with the new boss. Repost unfinished work after changing bosses. Disabling a worker prevents new assignments.
- Use `postTaskFor(owner, worker, description)` to bind shared agents explicitly. The shorter call uses the first default assignment. Only the original posting boss can pay, and it must still be active. Worker token balances are managed by the wrapper.

## Reproduce locally

Use Node 24 and npm 11. No wallets or testnet funds are needed for local tests.

```sh
npm ci
npm run compile
npm test
npm run build:ts
npm run lint
npm run test:coverage
```

25 local tests passed. VeilAgentPay coverage was 93.75% of lines and 95.16% of statements. The first mock payTask used about 2.16 million gas (2,160,263 in one run). Gas varies with the proof. These measurements use the local FHEVM simulation.

## Testnet scripts

From the repository root, run `npm ci --prefix tools` and `npm run check --prefix tools`. This isolates the Zama Node SDK from the Hardhat SDK. Use dedicated disposable test accounts only. Never share the secrets directory or environment files.

1. `node scripts/make-wallets.mjs` creates local accounts. `node scripts/check-balance.mjs` reads only the deployer's public address.
2. `node scripts/export-abi.mjs` exports the ABI after compilation. `node scripts/deploy.mjs` estimates costs. Adding `--send` deploys and distributes 0.055 tBNB plus network fees from the deployer. The published deployment used `--send --compact` for a combined 0.0061 tBNB distribution. Keep enough test gas for the following steps. To deploy a separate instance, start in an isolated checkout and archive the published deployment and smoke JSON records outside that checkout first.
3. `npm run smoke --prefix tools` initializes a fresh workspace, shields test funds, sets a one-year operator approval and checks receipts and decryption. It records public test values and hashes in `deployed/smoketest-report.json`. Only use mock funds.
4. `npm run agents --prefix tools` simulates three worker outputs. `npm run demo --prefix tools` renews cumulative limits, mints and shields more test tokens, runs new tasks and checks privacy and zero settlement. Set `STEP_DELAY_MS` to adjust pacing. Both send testnet transactions.

This prototype has no global admin or upgrade mechanism. It has not been audited. Treat the token as trusted, use separate addresses for separate roles and keep operator approvals short outside this demonstration.
