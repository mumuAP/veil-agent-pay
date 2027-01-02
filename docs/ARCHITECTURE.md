# Architecture

## V3 owner-funded workspace

A deposit pulls ERC-7984 tokens from the calling owner into a single contract pool. Only the returned amount increases that owner's encrypted credit. There is no receiver entry point. The owner authorizes the vault temporarily and can revoke that operator grant immediately after deposit. Only an owner can withdraw their credit to their own address. Both credits and debits use the actual token result.

The owner sets the budget, worker limit, per-task maximum and daily cap. Missing limits block positive spending. A delegation has a public expiry. The current boss posts a brief hash with an explicit workspace and optional public label. A worker commits a delivery hash. The owner can cancel unpaid tasks or reassign completed tasks after rotation. A pause blocks settlement but preserves withdrawal.

Settlement checks the assigned boss, worker and public task state, computes all encrypted comparisons and uses a temporary token grant. It debits that workspace and increments daily, lifetime, worker and audit-period counters. A receipt records the amount moved and its encrypted nonzero flag. See [privacy boundaries](CONFIDENTIALITY.md) and [transaction order](V3_RUN.md).

For the cost of these confidential operations, see the [measured v3 gas, HCU and HCU depth](MAINNET_READINESS.md#v3-testnet-measurements--29-december-2026).

The [CLI](../tools/src/demo-v3.ts) ran the live workflow. The [MCP adapter](MCP.md) exposes a smaller role-specific surface. The default v3 browser page reads the recorded workspace, commitments and ACL at a single block per refresh. An optional wallet page connects a visitor wallet, encrypts the fee, and can post, deliver, pay and disclose. It stores no funding keys. A pure [simulation](../web/src/vault-model.ts) replays the same [fixture](../web/src/v3-scenario.json) as the Solidity tests, without chain calls.

## V3 measured gas and HCU

Measured on BSC testnet on 29 December 2026. [Deployment](../deployed/bscTestnet-v3.json) used 2,817,382 gas, and the [30-transaction run](V3_RUN.md) used 10,772,483 gas. Gas comes from chain 97 receipts; HCU is reconstructed from executor events with the pinned Hardhat FHE plugin's price table. Depth is the largest weighted dependency path within that transaction. Neither HCU column measures latency. See the [full measurement report](MAINNET_READINESS.md#v3-testnet-measurements--29-december-2026) and [judge evidence](../JUDGE_EVIDENCE.md).

| Operation               |     Gas |     HCU | HCU depth |
| ----------------------- | ------: | ------: | --------: |
| Deposit                 |  814796 | 1151192 |    772032 |
| First payment           | 1954026 | 3799384 |    971032 |
| Second payment          | 1749640 | 3799160 |    971000 |
| Over-limit zero payment | 1686589 | 3799064 |    971000 |
| Seal                    |  303201 |  133000 |    133000 |
| Withdraw                |  722297 |  986064 |    607000 |

Local measurements found 2-payment and 3-payment batches inside the documented HCU limits. Testnet batches were not sent. A client queue can retry one payment at a time and skips a task that is already paid.

## V2 browser architecture

The browser holds the role signers. A wallet signs each write and the browser submits it to BSC testnet through viem. The Zama SDK uses its web transport for encryption and permitted decryption. The relayer does not pay workers. The boss's own wrapped-token balance funds each transfer.

The mode switch isolates the guided sandbox from the live workspace. In simulated mode React renders a local calculation with adjustable limits. It does not initialize the live workspace, install transaction automation, query balances or request signatures.

## Components

```mermaid
flowchart TB
  O["Owner"] -->|Policy| UI
  B["Boss"] -->|Tasks and payments| UI
  W["Workers"] -->|Completion| UI
  A["Auditor"] -->|Read total| UI
  UI["Browser · React, viem and Zama SDK web"]
  UI <-->|Proofs and signed reads| R["Zama testnet relayer"]
  R <--> G["Zama Gateway and key management"]
  subgraph Chain["BSC testnet · 97"]
    V["VeilAgentPay"]
    T["cUSDCMock · ERC-7984"]
    C["Zama access control list"]
    V -->|Transfer as operator| T
    V -->|Grant handle access| C
    T -->|Balance permissions| C
  end
  UI -->|Contract calls| V
  UI -->|Shield and authorize| T
  C -.->|Permissions synchronized| G
```

[Open the architecture as a PNG](architecture.png). The diagram omits RPC fallback and off-chain computation nodes for clarity. See [Zama Gateway](https://docs.zama.org/protocol/protocol/overview/gateway) for permission synchronization.

## One completed task

```mermaid
flowchart TD
  P["Boss calls postTaskFor with owner and worker"] --> C["Assigned worker calls completeTask"]
  C --> Y["Posting boss calls payTask with encrypted input and proof"]
  Y --> V{"Posting boss still active, task complete and proof valid?"}
  V -->|No| X["Revert on a public precondition or invalid proof"]
  V -->|Yes| U["Compute workspace, worker and UTC day totals"]
  U --> L["Check lifetime and enabled per-task and daily limits with overflow guards"]
  L --> S["FHE.select chooses the request or encrypted zero"]
  S --> T["Grant temporary access and call confidentialTransferFrom"]
  T -->|Missing operator approval| X
  T -->|Returned amount| M["Record actual transfer, encrypted execution flag, income and daily and lifetime spend"]
  M --> A["Grant ACL permissions on each new handle"]
  A --> E["Increment paymentCount and emit PaymentProcessed"]
```

[Open the original v1 payment flow as a PNG](payment-flow.png). No public branch tests whether any monetary limit passed. The two visible branches concern public validation and token authorization.

## State and boundaries

- [VeilAgentPay.sol](../contracts/VeilAgentPay.sol) indexes workspaces by owner and tasks by a global ID. A shared boss selects a workspace with `postTaskFor`. The shorter `postTask` relies on `defaultOwner`. The UI uses the explicit form.
- The task stores its original boss. Payment requires both that address and the current boss to match the caller. Rotation can strand pending work. Deactivating a worker stops new assignments but does not cancel existing work.
- The contract sets the reentrancy guard and marks the task `Paid` before the external transfer. A revert rolls both changes back. A returned zero finalizes the task. The immutable wrapper is a trust boundary.
- The owner sets cumulative limits in six-decimal base units. Unset lifetime caps count as zero. Optional v2 per-task and daily caps apply once configured, including a configured zero. The contract counts actual daily payments even before a daily cap is set. The day index is the block timestamp divided by 86,400. A new day starts with an empty daily value and carries over lifetime totals. For each accumulator, the candidate sum must be at least the old value and at most its cap. Equality is allowed.
- V2 stores the actual amount and an encrypted nonzero flag per task. A matching original and current boss can grant a reviewer access to that pair with `discloseTask`. Reading a receipt does not require a historical block query.
- [Browser code](../web/src/chain.ts) creates a separate SDK instance and memory store per role. [Workspace logic](../web/src/workspace.ts) checks the chain, validates task state and tracks a browser-local task list. It is not an index of the entire contract.
- [Access rules](CONFIDENTIALITY.md) distinguish temporary token access from persistent reader grants. [Demo instructions](DEMO.md) explain which steps send transactions.
