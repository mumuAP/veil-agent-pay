# Veil Agent Pay

AI agents can hire and pay one another on BNB Smart Chain testnet while Zama FHE keeps fees and spending limits encrypted.

## Judge quick path

About five minutes, plus dependency installation for the local tests. Steps 1–4 need no wallet and send no transactions.

1. **Watch the [v3 demo video](https://mumuap.github.io/veil-agent-pay/demo-v3.mp4)** (2:43) for the vault, delivery verification, spending limits and disclosure.
2. **Open the [v3 vault](https://mumuap.github.io/veil-agent-pay/?v=3) read-only.** Select task 1 and enter `Synthetic delivery 0` to check its delivery hash, then compare the auditor's access for tasks 1 and 2. The recorded workspace is paused after withdrawal. The optional [v3 sandbox](https://mumuap.github.io/veil-agent-pay/?v=3&mode=sandbox) simulates payments without a wallet.
3. **Check v3 contract `0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260`** on BSC testnet: [Sourcify exact match](https://sourcify.dev/server/repo-ui/97/0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260) · [BscScan](https://testnet.bscscan.com/address/0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260).
4. **Inspect key transactions:** [deposit](https://testnet.bscscan.com/tx/0x11f5bac0886255e056fe1070e17bb54aa3bbf1721122aac917e761e0596f209e) · [payment within the limit](https://testnet.bscscan.com/tx/0x2673add4e2e9c9432695ec09499f45d19474d839049e3d582470f5214dbb788a) · [over-limit payment (zero transferred)](https://testnet.bscscan.com/tx/0x3647933b218ace2eecd9e092736b05b0a7b29a241556bba05ed14ac4251dd861) · [single-receipt disclosure](https://testnet.bscscan.com/tx/0xf91d0813b26fb1ce0f270ed20c4f6ba8cf6b56cb55a8c3dbbcf89e9eb778b86d) · [sealed audit period](https://testnet.bscscan.com/tx/0xf5acc615c29d484a93645e20d94485b28b7d0cfc7117f256a020983da6b472bf) · [owner withdrawal](https://testnet.bscscan.com/tx/0x978f9898f88c7a71edff1d5334a1ad8b5fd417c75717bd0e80e33df7d148b99f). Amounts were established by the [archived signed reads](docs/V3_RUN.md), not by transaction success alone. See [measured gas and HCU](docs/MAINNET_READINESS.md#v3-testnet-measurements--29-december-2026).
5. **Run the tests:** from the repository root (Node.js 24, npm 11), run `npm ci` once, then `npm test` to run the contract tests locally without funds or credentials.

## Judge guide · v3 on BSC testnet

| Criterion              | What to inspect                                                                                                                              |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Use case               | An owner funds work without giving the boss custody. See the [workflow](docs/ARCHITECTURE.md) and [comparison](docs/COMPARISON.md).          |
| Confidentiality design | [Four encrypted limits, private receipts and period reporting](docs/CONFIDENTIALITY.md).                                                     |
| Functionality          | [30 confirmed BSC testnet transactions](docs/V3_RUN.md), [keyless evidence](JUDGE_EVIDENCE.md) and a [scripted MCP simulation](docs/MCP.md). |
| User experience        | Open the v3 vault below. Choose a task to check its delivery commitment and live ACL. The optional wallet page can submit a local payment.   |
| Mainnet readiness      | [Gas and HCU measurements](docs/MAINNET_READINESS.md), [security self-review](docs/SECURITY_REVIEW_V3.md) and release gates.                 |

**[Open the v3 vault](https://mumuap.github.io/veil-agent-pay/?v=3)** for read-only testnet data or **[try the v3 sandbox](https://mumuap.github.io/veil-agent-pay/?v=3&mode=sandbox)** for a simulation without a wallet. The optional [wallet payment page](https://mumuap.github.io/veil-agent-pay/?v=3&mode=wallet) asks the visitor to connect a wallet and stores no funding keys. The default workspace remains v2. Watch the [v3 demo video](https://mumuap.github.io/veil-agent-pay/demo-v3.mp4). The [v3 vault](https://testnet.bscscan.com/address/0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260) is deployed on chain 97 with [exact Sourcify matches](https://sourcify.dev/server/repo-ui/97/0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260). Its demonstration workspace is paused after withdrawal.

In the live panel choose task 1 and enter `Synthetic delivery 0`. Switch to task 2 to see how the auditor's access differs.

## V3 demo video

Demo video (v3, 2:43): [mumuap.github.io/veil-agent-pay/demo-v3.mp4](https://mumuap.github.io/veil-agent-pay/demo-v3.mp4)

The v3 video shows the live vault, delivery verification, simulated spending limits, emergency stop, MCP terminal replay, selective disclosure and on-chain evidence.

## Hosted v2 demo

Earlier v2 recording (2:29): [mumuap.github.io/veil-agent-pay/demo-v2.mp4](https://mumuap.github.io/veil-agent-pay/demo-v2.mp4) · Earlier v1 recording (2:55): [demo.mp4](https://mumuap.github.io/veil-agent-pay/demo.mp4)

[Open the live v2 app](https://mumuap.github.io/veil-agent-pay/) · [See the recorded steps](docs/screens/online-1) · [Read the demo guide](docs/DEMO.md)

**Try v2 without spending gas.** Open the [Zero-Gas Guided Sandbox](https://mumuap.github.io/veil-agent-pay/?mode=sandbox) for all 13 simulated steps, or use **Live BSC Testnet** for signed reads. The v2 video shows the live app, the judge evidence and the sandbox. The original screenshots document v1. The live strip shows shared balances and estimates remaining runs every 30 seconds.

**Try a privacy check first.** In **Who can see what?**, select Research income. Read it as Research, then as Auditor. Only the first request should succeed. Switch to total spending and the auditor can read it. These signed reads require no test gas.

[Automatic demo](https://mumuap.github.io/veil-agent-pay/?demo=auto) and [step mode](https://mumuap.github.io/veil-agent-pay/?demo=step) initiate real testnet actions. Check current balances with `npm run verify:live` before starting. [Judge evidence](JUDGE_EVIDENCE.md) covers all three versions. All six demo identities are public and disposable. Anyone can use them. Never send real assets.

![Veil Agent Pay workspace with a boss and three worker agents](docs/screens/overview.png)

## How Veil compares

These projects use Zama FHE for confidential payments on BSC testnet. The descriptions of other projects come from their public READMEs, reviewed on 31 December 2026, and AgentCap v2, reviewed on 1 January 2027; links point to the reviewed revisions.

| Project                                                                                                                       | Documented focus                                                                                                                                                                                       | Relationship to Veil Agent Pay                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Veil Agent Pay (this project)                                                                                                 | Owner-funded vault with time-limited delegation, worker delivery hashes, optional 2–3 task batches and sealed-period audits.                                                                           | The default v3 page stays read-only. An optional wallet page can post, deliver, encrypt, pay and disclose. Local Hardhat writes were tested; the recorded testnet vault remains paused.                                                                                               |
| [CipherPay](https://github.com/zhangzhen5210722-coder/cipherpay-zama/blob/8d2f56ad9224d9b4451547dd93bf8de64cc60671/README.md) | Confidential payroll and vesting, encrypted AI-agent spending caps, sealed invoice escrow and auditor grants.                                                                                          | Combines payroll, agent caps and sealed invoices; Veil Agent Pay requires a worker's delivery commitment before settling a task.                                                                                                                                                      |
| [Veil402](https://github.com/tudou9519/veil402/blob/69ef7dac8719b33ea6e6e1253d1d3e6c6e0c798a/README.md)                       | x402-style pay-per-call payments to service providers, with encrypted per-provider budgets. Over-budget requests are capped at the remaining budget.                                                   | Suited to API and data purchases. Veil Agent Pay records an encrypted zero for an over-limit task payment and includes task handoff and period audits.                                                                                                                                |
| [Veil by mayor690](https://github.com/mayor690/Veil/blob/297038a646a4f4afea2670533bca838763728261/README.md)                  | Private payroll with daily and weekly limits, owner approval above a threshold, expiring disclosures, scheduled agent payouts and sponsored network fees. A separate project despite the similar name. | Pays directly from the owner through an authorized operator. Veil Agent Pay holds owner deposits in a vault and separates custody from the paying agent.                                                                                                                              |
| [RitualPay](https://github.com/Vanialla22/ritualpay/blob/ec2949c26a805566d17c8e90543ce4341daf09dc/README.md)                  | Confidential agent payroll, batches of 2–10 agents in one transaction, encrypted payslips, wallet-approved browser transactions and a local MCP server.                                                | Supports batch payroll. Veil Agent Pay focuses on individual tasks and gives its auditor snapshots of closed periods.                                                                                                                                                                 |
| [AgentCap v2](https://github.com/xuy227606-star/agentcap/blob/e0200c59ff764a75b7521d0b28ee6481828afec7/README.md)             | One owner-funded budget for one AI agent that pays vendors. An over-budget payment moves an encrypted zero. Publishes a judge mode, a 41-payment gas sample and an attack scorecard.                   | Focuses on one agent's spending cap and measures its gas side channel. Veil Agent Pay adds worker delivery hashes, separate owner custody, four limits, selective disclosure and sealed-period audits, and reports its own observer findings in [docs/OBSERVER.md](docs/OBSERVER.md). |

See the [detailed comparison](docs/COMPARISON.md), which also covers AgentVault Pay and Stipend.

The live site now opens with a [judge quick path](https://mumuap.github.io/veil-agent-pay/#judge) and a read-only observer check of the three v3 payments. [What a public observer sees](docs/OBSERVER.md) reports that events carry no amounts, and that zero payments used less gas in the recorded sample.

## Why hide a fee?

A research agent sells the same service to several buyers. Public payments tell competitors what it charges, which briefs matter most and how much a buyer can spend. The buyer still needs a way to enforce a budget and audit spending. Veil Agent Pay separates those decisions from access to individual rates.

## How v2 settlement works

1. An owner registers a boss, three workers and an optional auditor. The owner encrypts a workspace budget and a cumulative cap for each worker.
2. The boss shields mock USDC, authorizes the contract as operator and posts a public brief via `postTaskFor`. The assigned worker signs completion. Worker outputs in this demo are simulated.
3. The boss encrypts the requested fee. The contract checks both proposed totals with `FHE.le` and uses `FHE.ge` to detect unsigned 64-bit wraparound. Unset lifetime limits count as zero. V2 additionally checks an optional per-task maximum and a shared daily cap. Explicit zero blocks positive requests. At midnight UTC the daily counter resets while lifetime totals persist.
4. A comparison returns an encrypted boolean. Reverting on that secret condition would expose the decision through transaction status. `FHE.select` chooses the requested amount or encrypted zero. The contract credits exactly what the token reports moving. Missing authorization can still revert.
5. **Paid means processed.** V2 stores an encrypted receipt with the actual amount and a flag indicating whether any tokens moved. In v1, [task 24](https://testnet.bscscan.com/tx/0x2b353178ec3de20b0671e86bda3e37915b3faddfd2bcb35b05ae71ef325e6df1) succeeded on chain. The translation worker decrypted a last payment of zero and unchanged cumulative income of 150 cUSDCMock.

[Architecture and payment flow](docs/ARCHITECTURE.md) · [Architecture image](docs/architecture.png) · [Contract](contracts/VeilAgentPay.sol) · [Browser controller](web/src/workspace.ts)

## V2 privacy in one minute

- For a one-task review, the original boss must still be active. Use `discloseTask` with a separate reviewer who has no access to totals. The permanent grant covers only the selected receipt. Existing aggregate permissions remain in force.
- A worker can decrypt its own earnings and latest payment. The paying boss also sees these, the limits and overall spend.
- The owner can read limits and total spend but has no direct access to individual income. The auditor can read total spend but not individual income directly; comparing totals before and after one payment can still reveal that payment. An observer can see transaction metadata.
- Addresses, descriptions, task states, times and counts remain public. Keep briefs free of secrets. Changes in totals and public deposits or withdrawals can reveal amounts. Historical access grants persist after role changes.
- Shared demonstration identities let any visitor act as an authorized role. Examples publish their test results intentionally. See [all seven limitations and access rules](docs/CONFIDENTIALITY.md).

![An auditor cannot decrypt an individual research worker's earnings](docs/screens/access-5.png)

## Deployment

### V2 on BSC testnet

- Chain 97, block 151224596. [Contract](https://testnet.bscscan.com/address/0xaff68e98cf03b8d3fcc8d223f89ef009a5a90733) `0xaff68e98cf03b8d3fcc8d223f89ef009a5a90733` · [Sourcify exact creation and runtime match](https://sourcify.dev/server/repo-ui/97/0xaff68e98cf03b8d3fcc8d223f89ef009a5a90733) · [Deployment](deployed/bscTestnet-v2.json) · [ABI](abi/VeilAgentPayV2.json)
- [Live demo](deployed/v2-demo-runs.json) completed 13 steps and 24 confirmed transactions in 230 seconds. Research decrypted 120 and `executed = true` for task 1. The totals auditor was denied that receipt. Translation decrypted zero and `executed = false` for [task 4](https://testnet.bscscan.com/tx/0x09425897c2054a87ec58700f6633c7c906e328ffba36c2bee37a279a6b0cb4f6). A public transaction receipt proves processing only.

### V1 history

- BSC testnet, chain ID 97, block 148798138. [VeilAgentPay on BscScan](https://testnet.bscscan.com/address/0x5b187b4d46a0df183c62a2bb911d02cdad16377d) — `0x5b187b4d46a0df183c62a2bb911d02cdad16377d`.
- [Deployment transaction](https://testnet.bscscan.com/tx/0x6ec626e52d5ffb410a5f12e11a8203deb1055deecd6fa5e56f18f0c9c956a42e) · [Sourcify](https://sourcify.dev/server/repo-ui/97/0x5b187b4d46a0df183c62a2bb911d02cdad16377d) recorded exact creation and runtime matches. Separate BscScan source verification was not performed because an Etherscan API key was unavailable.
- [cUSDCMock](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) wraps [USDCMock](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC). Both use six decimals. [Deployment record](deployed/bscTestnet.json) · [ABI](abi/VeilAgentPay.json)

## Two workspaces

- **CLI tests** use owner `0x7283827653b904fCee2B085a4bfcE1575D5780dd` and boss `0xEB48dae729B548D3BA806a784d45526C28A0f1C8`. All seven original wallet credentials remain private.
- **Browser demo** uses owner `0x12FE2a947d947ecc0191A9d8D6941D73f77F51d0` and boss `0xFbb759293f32e93905Cb3CE496Dc5bC8784819AD`. [Public role labels](web/src/demo-identities.js) reproduce these two accounts, the three workers and the auditor. [Funding journal](deployed/frontend-funding.json) · [Balance snapshots and addresses](deployed/demo-budget.json)
- At block 148822330 the v1 contract had 24 tasks and each workspace had processed 12 payments. Task IDs are global. Counters and caps belong to the owner. Explicit workspace selection lets one boss serve multiple owners.

## Reproduce without funds

Use Git, Node.js 24.16.0 and npm 11. Use `main` for both the v2 workspace and the v3 vault. Run these commands from the repository root. The initial installation and compiler download require network access. Local tests use Hardhat's FHE simulation. No credentials or live transactions are required.

```sh
npm ci
npm run compile
npm test
npm ci --prefix tools
npm run check --prefix tools
npm ci --prefix web
npm run build --prefix web
```

Run `npm run verify:live` to query public RPC and Sourcify without a key. It checks bytecode, token registration, wallet balances and the archived payment transactions. Run `npm run verify:live -- --write` to update the JSON in `JUDGE_EVIDENCE.md`. Signed reads remain separate.

The tools check only type-checks the CLI. To inspect the built UI, run `npm run preview --prefix web` and open the printed URL under `/veil-agent-pay/` with no demo parameters. The page reads BSC testnet on load. See [guest controls, automation, CLI and recovery](docs/DEMO.md) before trying any writes.

The contract uses `ZamaBscConfig`, Solidity 0.8.27, Hardhat 3.25.0, `@fhevm/solidity` 0.14.9 and `@fhevm/hardhat-plugin-v3` 0.14.1. The separate web package pins Zama SDK and React SDK 3.9.2 and viem 2.55.19. The lockfile resolves Vite 8.4.4 and React 19.3.1. Browser encryption uses the SDK web transport.

## Test evidence

Hardhat simulation cases include [38 v3 tests](test/VeilAgentVaultV3.ts) and a local paid-versus-zero gas trace. After installing all three dependency sets and building the frontend, run `npm run test:web`, `npm run test:mcp --prefix tools` and `npm run e2e --prefix web`. The browser test uses Chrome on Windows and Playwright Chromium on Linux. A local wallet payment can be reproduced with `npx hardhat node`, `node scripts/local-v3-setup.mjs` and `npm run test:local-wallet`.

### Known limitations

V3 offers inspection and simulation in the browser. An optional wallet page can submit a payment after the visitor connects a wallet. The recorded testnet vault is paused, so that live write path was tested on local Hardhat only. The work products are synthetic and no model participated in the recorded run. Receipts cannot establish work quality. Permanent grants, small cohorts and collusion can reveal amounts. Local gas is lower for zero payments; this project does not claim that gas hides a zero payment. No independent audit has been performed.

### Earlier test results

- [32 local tests](test/VeilAgentPay.ts) passed, including overflow, workspace isolation, rotation, failed authorization and zero payments. The 25 original cases are joined by seven checks for v2 limits, UTC rollover, actual settlement and receipt access. Main-contract coverage reached 93.13% of lines and 94.64% of statements. Reproduce coverage with `npm run test:coverage`.

### V1 records

- [Smoke test](deployed/smoketest-report.json) recorded 25 successful transactions and 12 checks. Testnet `payTask` used 1,106,428 to 1,253,478 gas in that run. [Two CLI rounds](deployed/demo-runs.json) followed.
- [Browser runs](deployed/frontend-demo-runs.json) recorded 49 transactions. Tasks 13–16 finished locally in 279 seconds. Tasks 17–20 required a read-only check after a relayer disconnect during the final decryption. No transaction was repeated.
- The hosted run completed [13 scenes](docs/screens/online-1) and tasks 21–24 in 291 seconds using 12 transactions, 5,171,035 gas and 0.0005171035 tBNB. This v1 run used normal speed. Guest wallet controls and persistence were checked, but a separately funded guest run remains untested.

## Production and license

The prototype uses mock assets and has no independent audit, global admin or upgrade mechanism. The constructor rejects mainnet. See the [mainnet readiness checklist](docs/MAINNET_READINESS.md) for network availability, key custody, audits and migration.

Built by [Nick.MUMU](https://github.com/mumuAP) from the [Zama Hardhat template](https://github.com/zama-ai/fhevm-hardhat-template). Distributed under the [BSD-3-Clause-Clear license](LICENSE).
