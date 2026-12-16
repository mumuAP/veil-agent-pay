# Veil Agent Pay

Confidential payments between AI agents on BSC testnet (chain 97), built on the [Zama Hardhat template](https://github.com/zama-ai/fhevm-hardhat-template) under BSD-3-Clause-Clear.

A research agent can accept work without advertising its rates to competitors. The boss pays from its own [cUSDCMock](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) balance. Each owner controls a separate workspace. Task descriptions, participants, status, counts and timing are public. Keep secrets out of descriptions.

**BSC testnet** · [VeilAgentPay](https://testnet.bscscan.com/address/0x5b187b4d46a0df183c62a2bb911d02cdad16377d) · [Deployment transaction](https://testnet.bscscan.com/tx/0x6ec626e52d5ffb410a5f12e11a8203deb1055deecd6fa5e56f18f0c9c956a42e) · [Sourcify verification](https://sourcify.dev/server/repo-ui/97/0x5b187b4d46a0df183c62a2bb911d02cdad16377d)

The contract at `0x5b187b4d46a0df183c62a2bb911d02cdad16377d` was deployed at block 148798138. Sourcify confirmed exact creation and runtime matches. Separate BscScan verification was skipped because no Etherscan API key was provided. See the [deployment record](deployed/bscTestnet.json) and [ABI](abi/VeilAgentPay.json).

## Browser demo

[Open the workspace](https://mumuap.github.io/veil-agent-pay/) · [Automatic run](https://mumuap.github.io/veil-agent-pay/?demo=auto) · [Step mode](https://mumuap.github.io/veil-agent-pay/?demo=step)

**Demo wallets are testnet-only throwaways and hold no value; anyone can use them.** Six new public identities are derived deterministically from role labels. Anyone can sign, decrypt their demo values, take their test tokens or change this shared workspace. Never send real assets. The original seven local accounts stay private. The browser has no access to the deployment signer. The public demo owner is `0x12FE2a947d947ecc0191A9d8D6941D73f77F51d0`. The boss calls `postTaskFor` with that workspace explicitly. The deployed contract inherits `ZamaBscConfig`.

Choose **Start demo** to send real chain 97 transactions. Worker outputs are simulated. The first run registers roles and sets encrypted cumulative limits. Later runs check those limits, shielded funds and operator status first. Every run creates four new tasks. Each transaction uses test gas, so avoid starting concurrent sessions. If the shared workspace runs out of test gas, the page identifies the affected role.

For a recording, use **Next** or the right arrow in step mode. The automatic sequence has 13 scenes. Add `&speed=fast` or `&speed=slow` to adjust pacing. Network confirmations, public key downloads and decryption can extend the duration. GitHub Pages uses single-thread WASM without cross-origin isolation. Edit captions in `web/src/demo-script.json`. Automation can use `window.veilDemo.start()`, `.next()`, `.state()` and `.reset()`. Reset only clears the local presentation after a run. It never reverses a transaction.

### Try it yourself

1. Select **Try it yourself** to generate disposable accounts stored in this browser. Anyone with access to this browser profile can use them. Use an isolated profile. An injected wallet such as MetaMask can optionally replace the owner on chain 97. Other agents still use the browser accounts.
2. Copy the owner address. Use a free testnet faucet, then distribute gas to the boss and workers. This only requires test coins. Avoid any faucet requiring real funds.
3. As owner, register the team, assign an auditor and set both a budget and worker caps. As boss, fund the account, approve the contract and post a short public brief. Switch to the assigned worker to complete the task. Return to the boss to pay.
4. Switch roles to request a real decryption. Read a worker's earnings, then use the access panel to test a denied request. Task history is browser-local. Individual receipt amounts are read at the payment block and depend on RPC history availability. Public test reports deliberately reveal the chosen inputs and permitted results.

### Build and test the web app

From the project root, run `npm ci --prefix web`, `npm run build --prefix web`, then `npm run preview --prefix web`. The app lives under `/veil-agent-pay/`. Only the contents of `web/dist` plus `.nojekyll` go to the `gh-pages` branch. Run `node scripts/scan.mjs --web` locally with the original credential files present before publishing. The checked-in ABI and deployment file are public copies. The web app uses SDK 3.9.2 with the browser transport and a separate signer and memory store per role.

The [funding journal](deployed/frontend-funding.json), [budget checks](deployed/demo-budget.json) and [browser runs](deployed/frontend-demo-runs.json) belong to the frontend. They use separate accounts from the CLI examples below. The approved smaller budget covers three browser acceptance runs. The ten-run provision was not funded. The public gas pool can change at any time.

### Browser acceptance on BSC testnet

The [hosted run](docs/screens/online-1) completed all 13 scenes in 291 seconds. The research worker read 360 cUSDC, the auditor and owner read the 750 cUSDC total, and three unauthorized reads were denied. [Task 24](https://testnet.bscscan.com/tx/0x2b353178ec3de20b0671e86bda3e37915b3faddfd2bcb35b05ae71ef325e6df1) settled at zero. The translation worker's income stayed at 150 cUSDC. The [access panel](docs/screens/access-5.png) works without funding a new transaction.

The first local run took 279 seconds. The second local run lost its relayer connection during final verification. We checked task 20 against historical ciphertexts without paying again. The browser log marks this run as recovered. All 49 receipts matched the three runs. Guest wallet checks covered creation, persistence and role controls. A separate funded guest run is still untested.

At block 148822330 the shared boss had 0.0004018345 tBNB left. A repeat run used about 0.000505 tBNB from the boss alone. Replenish test gas before another live run. The budget file measures the remaining runs in the three-run plan only. For a three-minute edit, trim network waits or use the [captured steps](docs/screens).

## Contract CLI live test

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
