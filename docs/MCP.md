# Local agent interface

Use Node 24 and install dependencies with `npm ci --prefix tools`. The [TypeScript client](../tools/src/vault-client.ts) and the [stdio server](../tools/src/mcp.ts) use the same six operations. For Codex on Windows this command registers a read-only server. Adjust the checkout path if needed. Registration is optional.

```powershell
codex mcp add veil -- npm.cmd --silent --prefix C:\work\veil-agent-pay\tools run mcp
```

For manual use run `npm run mcp --prefix tools` from the root. The server reads newline-delimited JSON-RPC. Use `--silent` with an MCP client so npm does not print a banner. One role per process. Live operations target chain 97 and the v3 CLI workspace in [the deployment record](../deployed/bscTestnet-v3.json). Discovery and public reads need no key. A receipt read requires local authorization and returns plaintext to the client. Keep this server local and restrict access to clients you trust.

| Tool          | Arguments                    | Authority                                                 |
| ------------- | ---------------------------- | --------------------------------------------------------- |
| status        | none                         | public                                                    |
| list_tasks    | optional cursor              | public, ten global IDs per page filtered to the workspace |
| post_task     | worker, briefHash, requestId | boss                                                      |
| complete_task | id, deliveryHash, requestId  | assigned worker                                           |
| pay_task      | id, units, requestId         | assigned current boss                                     |
| read_receipt  | id                           | assigned worker or paying boss                            |

The default role is boss. Append `-- --allow-write --role=boss` to the npm invocation only for a deliberate testnet write session. The two worker roles are `worker-research` and `worker-summary`. The recorded demo ends paused. Changing this state requires the owner outside MCP. The agent has no tool to withdraw, delegate, change limits or grant disclosure. Only the local ignored wallet file supplies credentials. Never paste keys into configuration or tool inputs.

Use a nonzero bytes32 commitment for each hash. Keep originals and random salts off chain. One token is 1,000,000 base units. The client ceiling is 120,000,000 units. Contract policy still applies. A confirmed receipt can represent zero.

## Retry safety

The server allows 20 calls per session. Use a unique write ID of 1–64 letters, digits, underscores or hyphens. Requests with the same ID and arguments reuse a successful result. Conflicting reuse is rejected. The ignored `work/mcp-requests` journal records a fingerprint before execution. If a timeout leaves an unresolved ID, reconcile the hash in `work/veil-v3-mcp-*.json` and check on-chain task state. Never substitute a new ID to bypass an uncertain outcome. Local deduplication depends on preserving the same checkout and journal. A process restart resets the call quota.

## Reproduce the simulation

Run `npm run test:mcp --prefix tools` to exercise discovery, role separation, default read-only access, an entire synthetic task, idempotency, output filtering, timeout handling and the quota. This [scripted MCP client](../tools/src/scripted-mcp.ts) uses isolated stdio processes, a simulated task store and no language model or chain transactions. See the [sanitized transcript](scripted-mcp.json). The separate [testnet run](V3_RUN.md) used the private CLI driver.

## Private statement export

A local payer or the assigned CLI worker can export a v3 receipt without granting an agent an export tool. Run this from the repository root for the warning and a dry run.

```sh
npm run export:receipt --prefix tools -- --role=worker-research --task=1
```

The JSON contains **plaintext**, including the amount, worker, task ID, transaction hash and delivery commitment. Only append `--confirm-plaintext` if you intend to sign a private read and save those data locally. Keep the ignored `work/statements` directory private. Never upload its contents. The command creates a new file and does not print decrypted amounts.

The archived v3 run provides default payment hashes. For another payment use `--hash=0x…` with its full transaction hash. The exporter checks network, contract, task and payment event before the SDK requests a signed decryption. It cannot access other workspaces. The read has no gas cost. Use `npm run test:export --prefix tools` for offline checks with synthetic data.
