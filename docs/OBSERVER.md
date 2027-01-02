# What a public observer sees in v3 payments

Checked on 1 January 2027 using public BSC testnet receipts only. No transaction was sent. The live page runs the same check in the browser: [judge quick path](https://mumuap.github.io/veil-agent-pay/#judge), button **Run observer check**.

## Recorded v3 payments

| Payment                                                                                                                | Archived outcome                          | Status  | Vault event                              | Token transfer event               | Logs |    Trivial encrypts |  Gas used |
| ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------- | ---------------------------------------- | ---------------------------------- | ---: | ------------------: | --------: |
| [Task 1 · Research](https://testnet.bscscan.com/tx/0x2673add4e2e9c9432695ec09499f45d19474d839049e3d582470f5214dbb788a) | Paid 100, within the 120 per-task limit   | success | `PaymentProcessed`, 4 topics, empty data | one event, handle only, empty data |   75 | 12, all plaintext 0 | 1,954,026 |
| [Task 2 · Summary](https://testnet.bscscan.com/tx/0x22b5c1e6ed26d9cfb113f6b13f0c6bea535f35de1faaa77ed57d46c14a30c03d)  | Paid 80, within the limit                 | success | same                                     | same                               |   68 |  5, all plaintext 0 | 1,749,640 |
| [Task 3 · Research](https://testnet.bscscan.com/tx/0x3647933b218ace2eecd9e092736b05b0a7b29a241556bba05ed14ac4251dd861) | Paid 0, requested 121 above the 120 limit | success | same                                     | same                               |   65 |  2, all plaintext 0 | 1,686,589 |

Outcomes come from the archived signed reads in [V3_RUN.md](V3_RUN.md). The receipts alone do not show them.

## Findings

1. **Events carry no amount.** Every payment, paid or zero, succeeded and emitted the same `PaymentProcessed(id, owner, worker)` event. The confidential token's transfer event carries a ciphertext handle, not a plaintext amount. The `TrivialEncrypt` events in these receipts all encrypt the plaintext 0, which the contract uses for constants such as `FHE.asEuint64(0)` and scalar operands.
2. **Log counts follow setup, not outcome.** The first payment in the vault (75 logs) and the first payment to a worker (68 logs) create encrypted counters and emit extra coprocessor events. Later payments emit fewer. In local Hardhat runs with the same worker, a later approved payment and later zero payments produced the same 63 logs with the same event sequence.
3. **Gas is lower for zero payments.** The zero payment used 1,686,589 gas, 63,051 less than the preceding paid payment (1,749,640). Those two payments differ in position and worker history, so the public sample alone is not conclusive. Local traces on 2 January 2027 used the same worker after warmup: later paid payments used about 3,640,456 gas and later zero payments used about 3,461,374 gas. Local HCU stayed 3,744,064 for both. The token-only path differed by about 39,806 gas and the vault-accounting path by about 59,697 gas. Both differences come from the cleartext mock storing plaintext, where writing zero is cheaper than writing a non-zero value. See [the gas sample notes](GAS_SAMPLE.md).

## What this means

An observer cannot read an amount from events. An observer may be able to tell that a payment moved zero from its gas, if the production coprocessor has the same storage-cost behaviour as the local mock. This project does not claim that gas hides whether a payment was zero. The transferred amount itself is not revealed by these observations.

A larger interleaved sample on BSC testnet, like the one published by AgentCap v2, would be needed to measure this on the production coprocessor. The [sampling plan](GAS_SAMPLE.md) describes 8–10 paid and 8–10 zero payments after a warmup, and the test-token budget. That sample would spend testnet gas and was not sent.

Reproduce the public part with `node scripts/observer-check.mjs` after `npm ci`. It reads the three receipts through the public RPC.
