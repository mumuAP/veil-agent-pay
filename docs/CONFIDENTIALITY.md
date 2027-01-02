# Who can decrypt what?

## V3 permission boundaries

| Value                                                        | Newly authorized readers                                          |
| ------------------------------------------------------------ | ----------------------------------------------------------------- |
| Workspace credit, cumulative spend, daily usage and all caps | Owner                                                             |
| Per-worker income and latest transfer                        | That worker                                                       |
| Task amount and encrypted nonzero flag                       | Paying boss, assigned worker and an explicitly disclosed reviewer |
| Sealed period snapshot                                       | Owner and the auditor selected at sealing                         |

The current auditor receives no running total by default. The owner can close a period after 60 seconds from its first processed task, with at least three processed tasks and two worker addresses. Periods do not overlap. The owner controls closing time and can delay it. Zero transfers count. A second address does not establish an independent party. Combining a snapshot with disclosed receipts, known amounts or collusion may reveal a fee. This reduces direct snapshot differencing without guaranteeing anonymity. The owner still sees live totals.

Only the assigned paying boss while active can disclose a paid task. A disclosure grants permanent access to its amount and execution flag. Rotation, expiry or pausing cannot revoke older grants or downloaded plaintext. The browser checks the public ACL at one block. A grant alone cannot guarantee successful decryption. A signed permit and relayer availability are also required.

Descriptions, delivery commitments, assignments, counts and timing remain public. Low-entropy text hashes can be guessed. Use a high-entropy salt and keep the exact preimage off chain. The example uses predictable synthetic text for reproducibility. No sensitive deliverables were used.

The gas, HCU and HCU-depth figures for v3 are listed under [V3 testnet measurements](MAINNET_READINESS.md#v3-testnet-measurements--29-december-2026).

## V3 measured cost of confidential operations

The [29 December 2026 testnet run](V3_RUN.md) recorded these values, copied from [measured v3 gas and HCU](MAINNET_READINESS.md#v3-testnet-measurements--29-december-2026). HCU is reconstructed from executor events; neither HCU column measures latency.

| Operation               |     Gas |     HCU | HCU depth |
| ----------------------- | ------: | ------: | --------: |
| Deposit                 |  814796 | 1151192 |    772032 |
| First payment           | 1954026 | 3799384 |    971032 |
| Second payment          | 1749640 | 3799160 |    971000 |
| Over-limit zero payment | 1686589 | 3799064 |    971000 |
| Seal                    |  303201 |  133000 |    133000 |
| Withdraw                |  722297 |  986064 |    607000 |

The [task 1 disclosure](https://testnet.bscscan.com/tx/0xf91d0813b26fb1ce0f270ed20c4f6ba8cf6b56cb55a8c3dbbcf89e9eb778b86d) used 122,370 gas ([judge evidence](../JUDGE_EVIDENCE.md)). Public events do not carry amounts. Gas can still differ between paid and zero payments; see [what a public observer sees](OBSERVER.md). This project does not claim that gas hides a zero payment.

## V1 and v2 access model

Consider the research agent's fee. Anyone can see the task was processed. A research worker can read its own credited amount. An auditor can read what the workspace spent across workers. If the auditor checks the total immediately before and after this one payment, the difference can still reveal the fee.

## Data on chain

The browser encrypts requested payments and limits as unsigned 64-bit values in six-decimal base units. [VeilAgentPay](../contracts/VeilAgentPay.sol) computes with ciphertext handles. The confidential token maintains its own encrypted balances. A public getter returns a reference to an encrypted value. Knowing the reference alone gives no right to decrypt it.

The public record includes transaction senders, workspace and agent addresses, role assignments, public task descriptions, task IDs, status changes, payment counts, block times and receipts. `PaymentProcessed` identifies the task, owner and worker. Both zero and positive settlements increment the count.

## Readers of newly written values

- **Requested payment** — the boss chooses the plaintext and submits an encrypted input. There is no public plaintext field or separate ledger getter for the requested amount.
- **Cumulative worker income** — that worker and the paying boss.
- **Last actual payment to a worker** — that worker and the paying boss.
- **V2 task receipt** — the posting boss and assigned worker get the amount actually moved and the encrypted predicate `executed = amount != 0`. The original boss, while still current, can permanently share this pair with a nonzero reviewer using `discloseTask`. This grants neither other receipts nor totals. The reviewer address and task ID are public. Use a separate signer without aggregate access to avoid revealing adjacent payments.
- **V2 daily spending, daily cap and per-task maximum** — owner and current boss. A zero daily handle indicates no settlement yet today.
- **Workspace spending** — owner, current boss and the assigned auditor, if any.
- **Workspace budget cap** — owner and the boss assigned when the cap is written. A new boss can also read the current budget.
- **Individual worker cap** — owner and the boss assigned when that cap is written. The worker receives no cap grant.
- **Agent cUSDCMock balance** — the account holder under the wrapper's own rules. Workspace roles alone confer no right to view another account's token balance.
- **Observer** — no plaintext ledger grant.

These rules describe distinct signers. Anyone can reproduce all six [shared demo identities](../web/src/demo-identities.js), sign as a role and read its permitted data. The guest mode also keeps multiple role wallets in one browser. For independent parties, separate custody is essential. The published examples intentionally disclose test inputs and authorized outputs.

## From a handle to a result

1. [The client](../web/src/chain.ts) selects a role-specific SDK instance and reads the relevant handle from the contract. A missing handle means there is no initialized value to request.
2. The SDK obtains an EIP-712 signed authorization for user decryption. Signing happens in the local wallet. The relayer receives a signed request and handles, never the wallet's private key. Treat permits and local storage as sensitive.
3. The [Zama Gateway](https://docs.zama.org/protocol/protocol/overview/gateway) checks synchronized access rights. The SDK processes the authorized response locally. A missing grant can produce `NotEntitledError`, shown as **Access denied**. A timeout is a separate failure.
4. V2 reads the task receipt directly. For a historical v1 task the UI reads the last-payment handle at the payment block. This depends on historical RPC access and assumes no later payment to the same worker in that block overwrote the value.

The contract calls `FHE.allowThis` to retain computational access, `FHE.allow` to grant readers access and `FHE.allowTransient` to pass the selected amount to the token for one transaction. The wrapper returns the amount actually moved. Separate arithmetic paths keep the income, last transfer and workspace total from accidentally sharing an access list when equal computations would yield the same handle.

Replacing a boss grants the current total, budget, daily spending and v2 limits to the replacement. It does not retroactively grant all worker earnings, last payments or worker caps. Reissue worker caps when necessary. A new auditor gets the current total. Removing the auditor stops grants on future totals.

## Known behaviors

- **Boss handover.** `payTask` requires the caller to be both the boss that posted the task and the current boss. If the owner replaces the boss after completion, neither boss can settle that task. Reinstating the original boss lets it settle its own tasks again, but blocks settlement of completed tasks posted by the replacement. There is no way to cancel or reassign tasks. Before launch, define a handover process that settles outstanding work before each rotation.
- **Default workspace.** Any address can name an eligible boss for its own workspace without the boss's consent. If the boss has no default, `defaultOwner` records the first owner to do so. `postTask` uses that default, which may differ from the intended workspace. The [CLI](../tools/src/run.ts) and [web app](../web/src/workspace.ts) both call `postTaskFor` with an explicit owner. Shared agents should always use `postTaskFor`.
- **Worker deactivation.** `setWorkerActive(worker, false)` blocks new assignments only. The boss can still pay for completed tasks, so deactivation preserves the worker's ability to receive payment for work already done.

## Seven limits and possible mitigations

1. **Historical grants persist.** Rotation cannot revoke an old handle. Limit who receives grants, close accounting periods and move future activity to fresh workspaces when appropriate.
2. **Metadata stays public.** Use opaque references in briefs, keep deliverables off chain and consider fixed settlement windows. Hiding payment frequency would require a different batching or padding design.
3. **Totals leak through differences.** An owner, boss or auditor can isolate a payment between two readings. Consider disclosing only periodic aggregates over multiple workers in a future design.
4. **Token balances have their own permissions.** Workers know their own balances. Public shielding and unshielding amounts can reveal patterns. Avoid one deposit or withdrawal per job.
5. **Participants can infer a zero.** The payer knows the request and the worker can see unchanged earnings. A public transaction receipt alone does not distinguish zero. Keep exception handling private and reconcile the actual amount before accepting work as paid.
6. **No independent audit.** Only mock assets on testnet have been exercised. Review the wrapper, signer boundaries and grant lifecycle before handling value. See [production gates](MAINNET_READINESS.md).
7. **The testnet relayer can disconnect.** The browser retries transient decryption errors up to three times for individual and batch reads. It does not retry denied access or resubmit payments. Check receipts and retry the read separately to avoid duplicate work. See [recovery steps](DEMO.md#recover-a-confirmed-settlement).
