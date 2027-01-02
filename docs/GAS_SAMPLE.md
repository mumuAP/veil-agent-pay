# Paid versus zero payment gas

Checked on 2 January 2027. Local Hardhat measurements only. No public testnet transaction was sent.

## What was traced

The recorded BSC testnet sample compared a first payment to Summary (1,749,640 gas, paid 80) with a later payment to Research (1,686,589 gas, paid 0). Those two receipts also differ in worker history and log count, so that pair alone cannot isolate outcome from setup.

Local traces used the same worker after one warmup payment:

| Path                                  | Later paid gas | Later zero gas |   Delta |            HCU |
| ------------------------------------- | -------------: | -------------: | ------: | -------------: |
| Full `payTask`                        | 3,640,456 mean | 3,461,374 mean | 179,082 | 3,744,064 both |
| Token `confidentialTransferFrom` only |        949,982 |        910,176 |  39,806 |   531,032 both |
| Vault accounting only, no token call  |      1,428,695 |      1,368,998 |  59,697 | 1,296,000 both |

Later paid and later zero payments emitted the same 63 logs. Non-zero amounts 20, 30 and 40 used nearly the same gas. Zero is the local outlier.

## Where the local difference comes from

Veil `payTask` has no plaintext branch on the paid amount. The production ERC-7984 wrapper stores ciphertext handles, and those handles are 32-byte values whether the plaintext is 0 or 80.

The local Hardhat stack is a cleartext mock. `CleartextDB.set` writes the plaintext into `mapping(bytes32 => uint256)`. Storing 0 in an empty slot is cheaper than storing a non-zero value. Both the token transfer and the vault accounting create zero plaintexts on a rejected payment, so both paths contribute. HCU stays the same because the same FHE operations run.

A Veil or mock-token change cannot make those local plaintext stores cost the same without changing the payment result. No such change was shipped. Production coprocessors do not keep this host-chain plaintext map. That does not prove that BSC testnet gas is independent of the outcome.

This project still does not claim that gas hides whether a payment was zero.

## Alternating testnet sampling plan

Do not run this plan until the owner agrees to spend testnet gas.

1. Use a fresh unpaused workspace. Do not reuse the paused 29 December vault.
2. Initialize limits, workers, deposit and operator grant. Then send one warmup payment to worker A so counters and the worker token balance already exist.
3. After that stable state, alternate paid and zero payments on worker A: paid, zero, paid, zero. Collect 8 paid and 8 zero receipts. A 10-and-10 sample is better if the budget allows.
4. Keep the same worker, the same boss, similar calldata length, and a constant gas limit. Record gas, logs, trivial-encrypt count and HCU.
5. Do not mix the first payment to a worker with later payments. First-time handle writes are a separate public cost.
6. Compare means and a gas-only classifier. Publish the raw receipts. Do not claim the side channel is closed unless the sample supports that.

### Test-token and gas budget

Each later v3 payment on the 29 December run used about 1.69–1.75 million gas. Eighteen later payments (1 warmup + 8 paid + 8 zero, plus one spare) are about 32 million gas. At the recorded 0.1 gwei that is about 0.0032 tBNB, plus setup. Twenty-two later payments for a 10-and-10 sample are about 0.0039 tBNB. Mock-token amounts stay inside the local fixture and have no market value.

The boss, workers and owner also need enough tBNB for post and complete transactions. Recheck the live gas price before any send.

## Batch measurements

Local `payTasks` results after the same warmup:

| Batch                                     |        Gas |        HCU | HCU depth | Limit                            |
| ----------------------------------------- | ---------: | ---------: | --------: | -------------------------------- |
| 2 payments                                |  7,034,613 |  7,488,128 | 1,917,000 | 20,000,000 HCU / 5,000,000 depth |
| 3 payments, last amount over the task cap | 10,247,779 | 11,232,192 | 2,863,000 | same                             |

Both batches stayed inside the documented transaction and depth limits on the local cleartext stack. Testnet batches were not sent. The client queue still retries one payment at a time and skips a task that is already paid.
