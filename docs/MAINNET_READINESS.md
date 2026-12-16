# Mainnet readiness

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
