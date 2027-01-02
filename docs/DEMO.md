# Demo guide

[Demo video (v3, 2:43)](https://mumuap.github.io/veil-agent-pay/demo-v3.mp4) · [Earlier v2 recording (2:29)](https://mumuap.github.io/veil-agent-pay/demo-v2.mp4) · Earlier v1 recording (2:55): [mumuap.github.io/veil-agent-pay/demo.mp4](https://mumuap.github.io/veil-agent-pay/demo.mp4)

## Pick a mode

Open the [v3 vault](https://mumuap.github.io/veil-agent-pay/?v=3) to inspect the paused workspace and check receipt access without a signature. Select task 1 and enter **Synthetic delivery 0** to verify its delivery hash. Compare the auditor's permissions for tasks 1 and 2. The [v3 sandbox](https://mumuap.github.io/veil-agent-pay/?v=3&mode=sandbox) lets you simulate payments and adjust limits without a wallet. The optional [wallet page](https://mumuap.github.io/veil-agent-pay/?v=3&mode=wallet) connects a visitor wallet and stores no funding keys. The recorded testnet vault is paused, so a complete payment was tested on local Hardhat. See the [testnet transaction list](V3_RUN.md) for the recorded run.

The [default workspace](https://mumuap.github.io/veil-agent-pay/) runs v2. [Open the sandbox](https://mumuap.github.io/veil-agent-pay/?mode=sandbox) to start without a wallet. The 2:29 video shows v2. The original screenshots show v1. Run v2 locally with `npm --prefix web run build` and `npm --prefix web run preview`. Append `?mode=sandbox` to the printed app URL for **Zero-Gas Guided Sandbox**. The page always displays **SIMULATED SANDBOX (NO ON-CHAIN TX)**. Choose **Auto play** or **Next**. Set the daily cap to 200 to see the third payment go to zero. The last two scenes show a per-task violation, daily exhaustion and recovery after midnight UTC. Sandbox values never become live evidence.

Choose **Live BSC Testnet** to return to chain 97 without starting transactions. Check the contract address and shared balances at the top. To inspect the public chain without signing anything, run `npm run verify:live` from the root. Add `-- --write` to refresh [the JSON snapshot](../JUDGE_EVIDENCE.md). This cannot reveal private amounts.

## Inspect the result without spending gas

Open the [workspace](https://mumuap.github.io/veil-agent-pay/) without a query string. Leave **Start demo** untouched. Check the chain badge and contract link. For a review that requires no wallet or signature, see [v2 transactions and signed receipt reads](../deployed/v2-demo-runs.json). For v1, open the [13 captured scenes](screens/online-1), [test records](../deployed/frontend-demo-runs.json) and [task 24 receipt](https://testnet.bscscan.com/tx/0x2b353178ec3de20b0671e86bda3e37915b3faddfd2bcb35b05ae71ef325e6df1).

To test a real signed read, find **Who can see what?** in Demo mode. These requests use the public role signers and do not submit payment transactions.

1. Choose **Income** and **Research**. Click **Research** to see its [own income](screens/access-2.png). Choose **Summary** as the subject and click **Research** again. Expect **Access denied**.
2. Choose **Total spent** and try **Auditor**, then **Owner**. Both can read the total. Choose **Income** and **Research** again. [Auditor access](screens/access-5.png) and owner access should be denied.
3. Try **Boss agent** for income, last payment, limits and spending. Try **Observer** for a ledger amount. The observer has no grant. A new browser may have no task rows because the UI stores its task list locally.

## Run new transactions

**Opening either demo link starts the script.** These are shared, publicly reproducible test identities. Anyone can spend their test funds or change their state. Never send real assets. Avoid concurrent runs.

- [Automatic](https://mumuap.github.io/veil-agent-pay/?demo=auto) runs all 13 scenes. Add `&speed=fast`, `&speed=normal` or `&speed=slow` to change pauses. Network and proof generation times remain variable.
- [Step mode](https://mumuap.github.io/veil-agent-pay/?demo=step) pauses after each completed scene except the last. Use **Next** or the right arrow. A scene can include multiple writes.
- **Start demo** switches to the shared demo workspace, even if you were viewing guest accounts. Use the individual action buttons to operate a guest workspace.

On v2 at 0.1 gwei the shared boss needs an estimated 0.00088 tBNB per repeat run. First use requires 0.00097 for the boss and 0.00032 for the owner. Worker thresholds are 0.000004 each for Research and Summary and 0.000008 for Translation. The strip refreshes every 30 seconds. Estimates assume the existing team can reuse its limits, operator approval and shielded funds. The price, public balances and setup can change. Switch to the sandbox if live services stall or balances are low.

The script checks registrations, auditor, remaining cap headroom, confidential balance and operator approval. It reuses valid setup. The boss posts three briefs, workers attest completion, then the boss submits three encrypted payments. The requests use 120, 80 and 50 demo tokens respectively. Roles test decryption. A fourth task requests one token above the translation cap. Compare the last payment and income on both sides of settlement. **Paid** means processed and can include zero.

## Try it yourself

**Try it yourself** creates separate test accounts for each visitor's browser profile. The shared demo accounts are public, and anyone can change their state.

1. Choose **Try it yourself** in an isolated browser profile. Disposable accounts persist in local storage. Anyone with access to the profile can use them. **Connect MetaMask** optionally replaces the owner only. Check chain 97 and the selected address.
2. Copy the owner address, use a [free testnet faucet](https://ghostchain.io/faucet/bnb-testnet/) and keep enough tBNB for registration, caps and gas distribution. **Distribute up to 0.00112 tBNB** sends test funds to the guest boss and workers. Never transfer real BNB.
3. As **Owner**, select **Register boss & workers**, then **Set auditor**. Enter a workspace budget such as 1,000 (type `1000`), click **Set budget cap**, then set a worker cap of `400` for each worker. These limits are cumulative. V2 also lets you set a per-task maximum and a daily cap. Both are optional on chain. The automatic demo prepares a maximum of 150 and daily room of 1,500 when the starting limits are missing. Automatic runs can raise tight caps, so use manual controls for custom policy tests.
4. As **Boss agent**, select **Fund boss**, then **Approve contract**. Post a short public task for Research. Switch to **Research** and complete the assigned task. Return to the boss and pay the completed task, for example `120`.
5. Decrypt as the worker. Test another worker's permissions. For the optional over-cap action, ensure Translation already has an income handle and a positive finite cap. The action posts a new task, completes it and requests a payment.

Guest account creation, persistence and role controls were checked. A separately funded guest run has not been verified end to end.

## Inspect a v2 receipt

In **Task history** enter a processed task ID. Choose the assigned worker or paying boss and press **Read receipt**. A signed read returns the actual amount and whether any tokens moved. A totals auditor has no default receipt access. To grant one receipt, the original boss must still be the current boss. Enter a separate reviewer address and choose **Grant permanent access**. Confirm only if you intend this irreversible testnet write. The grant covers both encrypted fields for this task only. It cannot remove existing access to other data.

## Automation and timing

[Scene titles and captions](../web/src/demo-script.json) follow [the workspace controller](../web/src/workspace.ts). The hosted run took 291 seconds. Normal mode waits the greater of 1.8 seconds and 4 seconds minus scene work time. Fast mode uses 0.75 and 0.85 seconds respectively. Slow mode uses 3.5 and 6.5 seconds. Scenes 9 and 10 also pause 1.6 seconds each between reads. These timings refer to v1. Network delays dominate the live run.

- `window.veilDemo.state()` returns progress, receipts, task IDs and results. Check `error` and `done` after a run.
- `window.veilDemo.start()` starts a live run using the URL's step setting. Avoid starting twice.
- `window.veilDemo.next()` advances a paused scene.
- `window.veilDemo.reset()` clears the idle presentation. It does not reverse transactions or erase chain history.
- The browser emits `veil:step` after each scene's work and logs `[demo] step N`, `[demo] done` or `[demo] error`.

## Recover a confirmed settlement

Save the transaction hash. Check the receipt and task state before considering another write. The first WASM or public key load can take time. A relayer disconnect after confirmation does not undo payment.

For the final zero-settlement check only, open the base page in Demo mode. On an idle page call `window.veilDemo.verify(hash)` with the confirmed translation payment hash. It verifies sender, contract, workspace and worker, then reads historical values at the payment block and preceding block. This uses signed reads, no new payments. An RPC without history or other same-block payments can prevent reliable reconstruction. Keep the failure visible if verification is inconclusive.

## Command-line demonstration (v1)

For a fresh clone, use `npm ci --prefix tools` and `npm run check --prefix tools` from the repository root. The latter is a TypeScript check and sends nothing. Read the [smoke report](../deployed/smoketest-report.json) and [two CLI runs](../deployed/demo-runs.json) without keys.

The following commands are **live, optional and state-changing**. They require a separately provisioned testnet workspace, compatible deployment records, local disposable signers and tBNB. Never request another person's key files. Use an isolated checkout because the scripts write local records.

- `npm run smoke --prefix tools` initializes the test workspace and exercises settlement and access checks.
- `npm run demo --prefix tools` runs fresh tasks with the CLI wallets. It can renew limits and shield mock funds.
- `npm run agents --prefix tools` runs the agent example with simulated deliverables and real testnet actions.

The CLI examples and browser demo use different owners. See the [workspace addresses](../README.md#two-workspaces).
