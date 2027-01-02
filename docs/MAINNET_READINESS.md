# Mainnet readiness

## V3 testnet measurements · 29 December 2026

The [deployment](../deployed/bscTestnet-v3.json) used 2,817,382 gas. Runtime code is 12,405 bytes. The [30-transaction run](V3_RUN.md) used 10,772,483 gas. The table uses gas from chain 97 receipts and HCU reconstructed from their executor events with the pinned Hardhat FHE plugin's price table. Depth is the largest weighted dependency path within that transaction. Neither HCU column measures latency. Recompute with `npm run verify:live`. The verifier depends on the plugin's internal receipt parser, so recheck it before upgrading.

| Operation               |     Gas |     HCU | HCU depth |
| ----------------------- | ------: | ------: | --------: |
| Deposit                 |  814796 | 1151192 |    772032 |
| First payment           | 1954026 | 3799384 |    971032 |
| Second payment          | 1749640 | 3799160 |    971000 |
| Over-limit zero payment | 1686589 | 3799064 |    971000 |
| Seal                    |  303201 |  133000 |    133000 |
| Withdraw                |  722297 |  986064 |    607000 |

A simple sum of the three single-payment HCU measurements is 11,397,608. Local measurements on 2 January 2027 recorded a 2-payment batch at 7,488,128 HCU and depth 1,917,000, and a 3-payment batch at 11,232,192 HCU and depth 2,863,000. Both sit under the 20,000,000 / 5,000,000 limits on the local cleartext stack. Testnet batches were not sent. `payTasks` accepts two or three completed tasks and reverts if any task is already paid. The client queue can still retry one payment at a time.

The 60-second minimum is for demonstration. Before production, review withdrawal solvency across the pool, enforce stronger cohort rules, separate keys, and formally test token compatibility and emergency procedures. The [self-review](SECURITY_REVIEW_V3.md) lists additional risks. There is no v3 mainnet deployment.

## Earlier readiness assessment

**Decision on 16 December 2026 — keep Veil Agent Pay on BSC testnet.** The public prototype uses mock tokens, shared signers and an unaudited contract. Its [constructor](../contracts/VeilAgentPay.sol) accepts only chain IDs 97 and 31337. Selecting chain 56 in a wallet cannot turn this build into a production deployment.

## Network status and addresses

[Zama's BNB Chain announcement](https://www.zama.org/post/zama-is-now-multichain-bringing-confidentiality-to-the-bnb-chain-ecosystem) describes a live testnet and plans mainnet for Q1 2027. The [developer program](https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain) directs builders to testnet. Zama also publishes [BSC core contract addresses](https://docs.zama.org/protocol/addresses/mainnet/core) for chain 56. A published address does not establish that the full production service is open.

The following chain 56 references come from that directory. The ACL, executor and KMS addresses also match the BSC configuration in the project's pinned `@fhevm/solidity` 0.14.9. They are protocol infrastructure. Veil Agent Pay has no mainnet deployment.

- ACL host — `0xf54F39596A0CADd7b6f3611053e710CC334f5bc9`
- FHEVM executor — `0x2bD8708Aab9DE5D65f52E351893878e4D6a0db25`
- HCU limit — `0x583C297C7A03F2Ed75fA66116CE4765CCe5A4A27`
- Input verifier — `0x0F2F81FCE830d920B83fF67BA0b3CB2F1eD05104`
- KMS verifier — `0x38956e8Cf7Fd93C1EC70740b14Ba81CB75cFa06F`
- Protocol configuration — `0xe66Ce856Eb5206237b3F5e6bC33B76aeEE05D839`

## What a payment costs

The [v1 testnet smoke run](../deployed/smoketest-report.json) measured 1,106,428–1,253,478 gas per `payTask`. At an illustrative 0.1 gwei that is 0.0001106428–0.0001253478 tBNB. Posting, completion, registration, cap setup, shielding and token approval are separate transactions. Signed reads spend no transaction gas.

V2 adds a per-task comparison, a daily overflow and cap check, encrypted daily accounting, two receipt handles and their access grants. The [v2 browser run](../deployed/v2-demo-runs.json) on 29 December 2026 used 10,333,985 gas in 24 transactions (0.00103541216 tBNB). The boss reused shielded tokens. Deployment and the separate owner top-up are excluded.

| Phase                                                          |       Gas |
| -------------------------------------------------------------- | --------: |
| Team and auditor                                               |   459,465 |
| Six encrypted limits, including 749,696 for the two new limits | 2,258,187 |
| Operator approval                                              |    51,210 |
| Four task posts                                                |   632,479 |
| Four completions                                               |   122,728 |
| Four payments                                                  | 6,809,916 |

The same four positions in the [first v1 browser run](../deployed/frontend-demo-runs.json) provide a closer comparison than the smoke test. The observed increase includes any storage and proof differences between deployments.

| Payment                |    v1 gas |    v2 gas | Change |
| ---------------------- | --------: | --------: | -----: |
| First Research         | 1,253,442 | 1,811,387 | +44.5% |
| Summary                | 1,191,883 | 1,686,980 | +41.5% |
| Translation            | 1,191,871 | 1,686,980 | +41.5% |
| Over-limit Translation | 1,106,428 | 1,624,569 | +46.8% |

The fee for a zero settlement still includes the encrypted computation and token call. Gas does not measure off-chain decryption latency or homomorphic complexity. Do not extrapolate these samples to mainnet pricing.

## Access after rotation

Changing a boss or clearing the aggregate auditor stops new grants to that role. It cannot retract old ciphertext permissions, downloaded plaintext or permanent task disclosures. A replacement boss can access current workspace state. Deactivating a worker prevents new assignments but leaves prior tasks and their receipt grants intact. For a narrow audit use a fresh reviewer address with no total access. Total readers can still infer a payment by comparing snapshots. On compromise stop signing, revoke token operator rights, reconcile pending tasks and move future work to a fresh workspace.

## If the relayer is down

The browser retries transient decryption failures up to three times after 2, 4 and 8 seconds. Access denials remain denials. Never resend a payment because a read timed out. Save its hash and task ID, check the public receipt and event, then retry a signed read of the task receipt after recovery. A successful transaction alone does not prove a positive transfer. If RPC reads stall or shared test gas runs low, use the explicitly labeled sandbox. It does not synchronize simulated state to the chain.

## Release gates

- [ ] **Confirm availability.** Check the current official launch status, SDK chain support, relayer coverage, fees and contract versions. Independently match addresses and bytecode before approving a new deployment. This review used documentation only for chain 56.
- [ ] **Choose an asset.** Select an audited ERC-7984 wrapper for the intended stablecoin once available. Verify issuer, underlying token, decimals, conversion rate, reserve and redemption behavior, operator expiry, transfer return value and ACL semantics. Test insufficient balance and issuer restrictions. The immutable token cannot be replaced in this instance.
- [ ] **Prepare a separate release.** Review the constructor allowlist, client network checks, explorer links, token configuration and deployment records together. Remove public signers and browser-stored test identities. Keep the test deployment isolated.
- [ ] **Protect the relayer key.** [Zama's authentication guide](https://docs.zama.org/protocol/sdk/guides/authentication) requires an API key for its hosted mainnet relayer. Confirm the BSC endpoint and onboarding separately. Use an authenticated backend proxy with endpoint allowlists, rate limits, key rotation and redacted logs. Static Pages cannot hide credentials. Keep signing and final decryption local.
- [ ] **Commission independent review.** Audit the application, wrapper integration, encrypted arithmetic, input binding, handle reuse, cross-workspace isolation and external calls. Test the effect of role changes with tasks in flight. Review whether several owners sharing one payer can exhaust its common balance.
- [ ] **Measure capacity.** Benchmark gas and [homomorphic complexity units](https://docs.zama.org/protocol/solidity-guides/fhe-computation-costs/hcu) independently. Test transaction, block and dependency-depth limits under load. Set queue limits before attempting batches.
- [ ] **Limit agent authority.** Use separate managed wallets or isolated signers and expiring session keys. Restrict chain, contract, methods, workspace, recipients, amounts and daily exposure outside the model. Require human approval for policy changes and exceptions. Treat task text as untrusted. Enforce idempotency and stop automated signing on ambiguous receipts.
- [ ] **Plan incident response.** There is no global application admin, upgrade proxy or emergency pause. That reduces privileged control but requires a new deployment and voluntary migration for fixes. Document how to stop signers, revoke token operator rights, reconcile pending tasks and rotate roles. [Old handle permissions persist](CONFIDENTIALITY.md).
- [ ] **Recover safely.** Journal task IDs and transaction hashes before continuing. Reconcile receipts and logs after an interruption. Retry reads with bounded backoff. Require explicit resolution of uncertain submissions before any new write. Alert on relayer latency and stale transaction state.
- [ ] **Review compliance.** Addresses, timing and relationships remain visible. Assess local payment, sanctions, data retention and reporting obligations with qualified advisers. Keep personally identifying information out of public descriptions. Agree who may view totals and what may be inferred from them.
