# Demo guide

Demo video (2:55): [mumuap.github.io/veil-agent-pay/demo.mp4](https://mumuap.github.io/veil-agent-pay/demo.mp4)

## Inspect the result without spending gas

Open the [workspace](https://mumuap.github.io/veil-agent-pay/) without a query string. Leave **Start demo** untouched. Check the chain badge and contract link. For a review that requires no wallet or signature, open the [13 captured scenes](screens/online-1), [test records](../deployed/frontend-demo-runs.json) and [task 24 receipt](https://testnet.bscscan.com/tx/0x2b353178ec3de20b0671e86bda3e37915b3faddfd2bcb35b05ae71ef325e6df1).

To test a real signed read, find **Who can see what?** in Demo mode. These requests use the public role signers and do not submit payment transactions.

1. Choose **Income** and **Research**. Click **Research** to see its [own income](screens/access-2.png). Choose **Summary** as the subject and click **Research** again. Expect **Access denied**.
2. Choose **Total spent** and try **Auditor**, then **Owner**. Both can read the total. Choose **Income** and **Research** again. [Auditor access](screens/access-5.png) and owner access should be denied.
3. Try **Boss agent** for income, last payment, limits and spending. Try **Observer** for a ledger amount. The observer has no grant. A new browser may have no task rows because the UI stores its task list locally.

## Run new transactions

**Opening either demo link starts the script.** These are shared, publicly reproducible test identities. Anyone can spend their test funds or change their state. Never send real assets. Avoid concurrent runs.

- [Automatic](https://mumuap.github.io/veil-agent-pay/?demo=auto) runs all 13 scenes. Add `&speed=fast`, `&speed=normal` or `&speed=slow` to change pauses. Network and proof generation times remain variable.
- [Step mode](https://mumuap.github.io/veil-agent-pay/?demo=step) pauses after each completed scene except the last. Use **Next** or the right arrow. A scene can include multiple writes.
- **Start demo** switches to the shared demo workspace, even if you were viewing guest accounts. Use the individual action buttons to operate a guest workspace.

At 0.1 gwei, the repeat-run preflight requires at least 0.00054 tBNB for the boss, 0.000004 each for Research and Summary, and 0.000008 for Translation. A fresh team also needs 0.000215 for the owner and a higher boss threshold of 0.00063. Requirements scale with gas price. These are estimates. Renewing limits or shielding again may require more gas. At block 148822330 the boss held 0.0004018345, below the repeat threshold. Check the live balances first. If a role **needs more test gas**, stop and replenish test funds before starting.

The script checks registrations, auditor, remaining cap headroom, confidential balance and operator approval. It reuses valid setup. The boss posts three briefs, workers attest completion, then the boss submits three encrypted payments. The requests use 120, 80 and 50 demo tokens respectively. Roles test decryption. A fourth task requests one token above the translation cap. Compare the last payment and income on both sides of settlement. **Paid** means processed and can include zero.

## Try it yourself

**Try it yourself** creates separate test accounts for each visitor's browser profile. The shared demo accounts are public, and anyone can change their state.

1. Choose **Try it yourself** in an isolated browser profile. Disposable accounts persist in local storage. Anyone with access to the profile can use them. **Connect MetaMask** optionally replaces the owner only. Check chain 97 and the selected address.
2. Copy the owner address, use a [free testnet faucet](https://ghostchain.io/faucet/bnb-testnet/) and keep enough tBNB for registration, caps and gas distribution. **Distribute up to 0.00112 tBNB** sends test funds to the guest boss and workers. Never transfer real BNB.
3. As **Owner**, select **Register boss & workers**, then **Set auditor**. Enter a workspace budget such as 1,000 (type `1000`), click **Set budget cap**, then set a worker cap of `400` for each worker. Caps are cumulative.
4. As **Boss agent**, select **Fund boss**, then **Approve contract**. Post a short public task for Research. Switch to **Research** and complete the assigned task. Return to the boss and pay the completed task, for example `120`.
5. Decrypt as the worker. Test another worker's permissions. For the optional over-cap action, ensure Translation already has an income handle and a positive finite cap. The action posts a new task, completes it and requests a payment.

Guest account creation, persistence and role controls were checked. A separately funded guest run has not been verified end to end.

## Automation and timing

[Scene titles and captions](../web/src/demo-script.json) follow [the workspace controller](../web/src/workspace.ts). The hosted run took 291 seconds. Normal mode waits the greater of 1.8 seconds and 4 seconds minus scene work time. Fast mode uses 0.75 and 0.85 seconds respectively. Slow mode uses 3.5 and 6.5 seconds. Scenes 9 and 10 also pause 1.6 seconds each between reads. Fast mode has not been timed live.

- `window.veilDemo.state()` returns progress, receipts, task IDs and results. Check `error` and `done` after a run.
- `window.veilDemo.start()` starts a live run using the URL's step setting. Avoid starting twice.
- `window.veilDemo.next()` advances a paused scene.
- `window.veilDemo.reset()` clears the idle presentation. It does not reverse transactions or erase chain history.
- The browser emits `veil:step` after each scene's work and logs `[demo] step N`, `[demo] done` or `[demo] error`.

## Recover a confirmed settlement

Save the transaction hash. Check the receipt and task state before considering another write. The first WASM or public key load can take time. A relayer disconnect after confirmation does not undo payment.

For the final zero-settlement check only, open the base page in Demo mode. On an idle page call `window.veilDemo.verify(hash)` with the confirmed translation payment hash. It verifies sender, contract, workspace and worker, then reads historical values at the payment block and preceding block. This uses signed reads, no new payments. An RPC without history or other same-block payments can prevent reliable reconstruction. Keep the failure visible if verification is inconclusive.

## Command-line demonstration

For a fresh clone, use `npm ci --prefix tools` and `npm run check --prefix tools` from the repository root. The latter is a TypeScript check and sends nothing. Read the [smoke report](../deployed/smoketest-report.json) and [two CLI runs](../deployed/demo-runs.json) without keys.

The following commands are **live, optional and state-changing**. They require a separately provisioned testnet workspace, compatible deployment records, local disposable signers and tBNB. Never request another person's key files. Use an isolated checkout because the scripts write local records.

- `npm run smoke --prefix tools` initializes the test workspace and exercises settlement and access checks.
- `npm run demo --prefix tools` runs fresh tasks with the CLI wallets. It can renew limits and shield mock funds.
- `npm run agents --prefix tools` runs the agent example with simulated deliverables and real testnet actions.

The CLI examples and browser demo use different owners. See the [workspace addresses](../README.md#two-workspaces).
