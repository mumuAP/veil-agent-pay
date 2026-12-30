# BSC testnet v3 run

The private CLI signers used [this owner-funded vault](https://testnet.bscscan.com/address/0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260) on chain 97 on 29 December 2026. [Sourcify](https://sourcify.dev/server/repo-ui/97/0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260) returned exact creation and runtime matches. Briefs and deliveries were synthetic. The [30 transactions](../deployed/v3-demo-runs.json) were real. No model generated the work. The [scripted MCP client](scripted-mcp.json) used a separate simulation.

The owner deposited 500 mock tokens and revoked the operator grant. The boss requested 100, 80 and 121 with a per-task limit of 120. The auditor decrypted the disclosed task 1 receipt (100, true) and a sealed period total of 180. Research decrypted task 3 (0, false). The owner withdrew 320 and read a final balance of zero and lifetime spend of 180. These are archived signed reads. Transaction success alone does not establish the amounts. The workspace remains paused with task 4 completed and unpaid. The attempted fourth payment was a read-only `eth_call` simulation returning `Paused()`. It has no transaction hash.

## Funding

Before includes deployment. After was measured at the end of the demonstration. The `pre` field in the demo JSON reflects the resume check after registration began. Each signer had at least the estimated cost plus 50% before broadcasting. Gas for the run totaled 10,772,483 (0.0010772483 tBNB), separate from deployment (2,817,382 gas, 0.0002817382 tBNB).

| Role            | Public address                             | Before (tBNB) | After (tBNB) |
| --------------- | ------------------------------------------ | ------------: | -----------: |
| deployer        | 0x7283827653b904fCee2B085a4bfcE1575D5780dd |  0.0072351505 | 0.0065149956 |
| boss            | 0xEB48dae729B548D3BA806a784d45526C28A0f1C8 |  0.0033529605 | 0.0027391044 |
| worker-research | 0xF426f964a2C3A11CdBBe7DbE3BEB859E3dF7A3ef |   0.000190802 | 0.0001720697 |
| worker-summary  | 0x152EA73CB66a5c14b9eE7D081534e6e8D7Ee5608 |   0.000190802 | 0.0001845588 |

## Transaction index

| Step         | Signer          |     Gas | BscScan                                                                                                            |
| ------------ | --------------- | ------: | ------------------------------------------------------------------------------------------------------------------ |
| deploy       | deployer        | 2817382 | [0x8dde0925ff…](https://testnet.bscscan.com/tx/0x8dde0925ff58509c0d2090348f34e2ef903fb473d84699f82dc444791cf806c8) |
| mint         | deployer        |   52575 | [0xd1f82d3825…](https://testnet.bscscan.com/tx/0xd1f82d382512eba142609d6153a4bef60a4068cb6dd1859efbe2bef86a34f0d7) |
| approve      | deployer        |   46892 | [0x0b25ca8815…](https://testnet.bscscan.com/tx/0x0b25ca8815041dee164da77962e001d391fe1ecc48fe0d07aecf62ce96bb32a8) |
| wrap         | deployer        |  374961 | [0x990c973047…](https://testnet.bscscan.com/tx/0x990c973047e2645d002087f9c03ba93979ec1f5bbc46d17cd0daf44a5f4fc1e2) |
| authorize    | deployer        |   51210 | [0xa289b6a96d…](https://testnet.bscscan.com/tx/0xa289b6a96d62031f6f1b2c206d1ebb33d8721c0724fd4cc1c5d1220252aa36b9) |
| deposit      | deployer        |  814796 | [0x11f5bac088…](https://testnet.bscscan.com/tx/0x11f5bac0886255e056fe1070e17bb54aa3bbf1721122aac917e761e0596f209e) |
| revoke       | deployer        |   29262 | [0x671c0f57a8…](https://testnet.bscscan.com/tx/0x671c0f57a8b7ea37a7c43f819ae98025dd5d525b3c811207b511d31a6505be4b) |
| delegate     | deployer        |   58472 | [0x217a9d648d…](https://testnet.bscscan.com/tx/0x217a9d648d548c1a29390eac31f5ab9d4b3cc7fc213ace9c3ae8acf9d3438cd6) |
| auditor      | deployer        |   57976 | [0x62655d22ac…](https://testnet.bscscan.com/tx/0x62655d22ac6dd769d8d2644ee9dbdf274dd8c407ab2b1909d87e9ef73c6028e0) |
| limit-0      | deployer        |  341994 | [0xd13d781db6…](https://testnet.bscscan.com/tx/0xd13d781db6ad8342d380eeabf19a8f71e57e410b8615a83c5dda695c48fb2d5c) |
| limit-1      | deployer        |  342047 | [0x5365d3099a…](https://testnet.bscscan.com/tx/0x5365d3099a785f14ae34348ba47929e83e039ca1ad0250d73c974285e2d48cfe) |
| limit-2      | deployer        |  342076 | [0xb48eff3ae8…](https://testnet.bscscan.com/tx/0xb48eff3ae8b6d530f912cec58ef2b6594825728c63076b63b7197c09b17967d4) |
| register-0   | deployer        |   58525 | [0xf636833e46…](https://testnet.bscscan.com/tx/0xf636833e468a099ad9d9576ddbc7b1c8239b08f7db871aa3985631d555405fc3) |
| worker-cap-0 | deployer        |  344453 | [0x6cb78d1c45…](https://testnet.bscscan.com/tx/0x6cb78d1c45ebd8093ad39d174466e299475febefa12e538910ee01ab0bf1b4f8) |
| register-1   | deployer        |   58525 | [0x054443d927…](https://testnet.bscscan.com/tx/0x054443d9279caa9ad44ef5a062f40479a6266bec4c32988559b54c95aee20349) |
| worker-cap-1 | deployer        |  344441 | [0x3a2bcc7de4…](https://testnet.bscscan.com/tx/0x3a2bcc7de45f76986f7da9a1e032a18d1d3f42aed822119142165513d362ef01) |
| post-0       | boss            |  169309 | [0xa22452cab5…](https://testnet.bscscan.com/tx/0xa22452cab595cfcffca80e3e309288f5e06a57769a709f50256a34d24b10b358) |
| complete-0   | worker-research |   62441 | [0x80f27bd29e…](https://testnet.bscscan.com/tx/0x80f27bd29e51af0a66ec22396b23ad059a7530aed7e8c42080b28d42f13e555a) |
| pay-0        | boss            | 1954026 | [0x2673add4e2…](https://testnet.bscscan.com/tx/0x2673add4e2e9c9432695ec09499f45d19474d839049e3d582470f5214dbb788a) |
| post-1       | boss            |  152209 | [0x671436c730…](https://testnet.bscscan.com/tx/0x671436c73048360fc5e9e089a8b5f5a945dfcb34d8c730fe431b9b78a1587eee) |
| complete-1   | worker-summary  |   62432 | [0x8c4d2bcba9…](https://testnet.bscscan.com/tx/0x8c4d2bcba98120530890b51a8189be052cb194dbe82fef2e9279d237e291e7a7) |
| pay-1        | boss            | 1749640 | [0x22b5c1e6ed…](https://testnet.bscscan.com/tx/0x22b5c1e6ed26d9cfb113f6b13f0c6bea535f35de1faaa77ed57d46c14a30c03d) |
| post-2       | boss            |  152209 | [0xcc73eb2c8a…](https://testnet.bscscan.com/tx/0xcc73eb2c8afa9ef828fb02e4116856e52d94844ffd5cbe0267ffcfbbc1bb4f40) |
| complete-2   | worker-research |   62441 | [0x6a71ccf409…](https://testnet.bscscan.com/tx/0x6a71ccf4096e77c93255e80187337c9f9bbfdc247b2c399c69480f3302f274a3) |
| pay-2        | boss            | 1686589 | [0x3647933b21…](https://testnet.bscscan.com/tx/0x3647933b218ace2eecd9e092736b05b0a7b29a241556bba05ed14ac4251dd861) |
| post-3       | boss            |  152209 | [0x9177ff5744…](https://testnet.bscscan.com/tx/0x9177ff574412e8f8f759440b494ef838dccd76f37f3939e1ad5acb5db66f50c8) |
| complete-3   | worker-research |   62441 | [0x33b3068a7b…](https://testnet.bscscan.com/tx/0x33b3068a7b7791c1497a500745871e6638c91739331f7de8e1a673101a3e00b7) |
| disclose     | boss            |  122370 | [0xf91d0813b2…](https://testnet.bscscan.com/tx/0xf91d0813b26fb1ce0f270ed20c4f6ba8cf6b56cb55a8c3dbbcf89e9eb778b86d) |
| seal         | deployer        |  303201 | [0xf5acc615c2…](https://testnet.bscscan.com/tx/0xf5acc615c29d484a93645e20d94485b28b7d0cfc7117f256a020983da6b472bf) |
| pause        | deployer        |   40464 | [0xd3769e5935…](https://testnet.bscscan.com/tx/0xd3769e5935f98de6ce278e2c61474647b950a377cccb7d33686ab7d64bc63334) |
| withdraw     | deployer        |  722297 | [0x978f9898f8…](https://testnet.bscscan.com/tx/0x978f9898f88c7a71edff1d5334a1ad8b5fd417c75717bd0e80e33df7d148b99f) |

## Recheck and recovery

Run `npm run verify:live` at the repository root after `npm ci`. It reads RPC logs and public Sourcify metadata without wallet files. The private v2 CLI workspace had zero payments, so the disclosure in this run is v3 only.

The one-time driver `node scripts/deploy-v3.mjs` and `npm run demo:v3 --prefix tools` require a locally provisioned test workspace. The deployment program exports the ABI on a fresh deployment and refuses duplicates. Both programs require an explicit `--send` argument for writes. Keep the ignored journal under `work/veil-v3-*.json`. Existing entries are reconciled by hash before continuing. If no receipt exists, compare the pending nonce and contract state on two RPCs. Never discard the journal or start a replacement operation to resolve an ambiguous result.

During registration an RPC timed out. Both nodes showed the nonce unused and the worker absent. The original transaction was reproduced, checked against the saved hash and delivered through the second node. The resumed run checked that same hash. No duplicate registration appears in the transaction list.
