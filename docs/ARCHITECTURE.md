# Architecture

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
