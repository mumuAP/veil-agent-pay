# BSC testnet evidence

Read-only snapshot from `npm run verify:live -- --write`. The receipt proves processing. For private outcomes see the archived signed reads for [v1 task 24](deployed/frontend-demo-runs.json) and [v2 tasks 1 and 4](deployed/v2-demo-runs.json). This keyless check cannot repeat them.

```json
{
  "chainId": 97,
  "rpc": "https://bsc-testnet-rpc.publicnode.com",
  "block": "151225863",
  "checkedAt": "2026-12-29T02:58:32.267Z",
  "contracts": {
    "v1": {
      "address": "0x5b187b4d46a0df183c62a2bb911d02cdad16377d",
      "bytecodeBytes": 9140,
      "creation": "exact_match",
      "runtime": "exact_match",
      "source": "https://sourcify.dev/server/repo-ui/97/0x5b187b4d46a0df183c62a2bb911d02cdad16377d"
    },
    "v2": {
      "address": "0xaff68e98cf03b8d3fcc8d223f89ef009a5a90733",
      "bytecodeBytes": 10817,
      "creation": "exact_match",
      "runtime": "exact_match",
      "source": "https://sourcify.dev/server/repo-ui/97/0xaff68e98cf03b8d3fcc8d223f89ef009a5a90733"
    }
  },
  "balances": {
    "boss": {
      "address": "0xFbb759293f32e93905Cb3CE496Dc5bC8784819AD",
      "tBNB": "0.00214592646"
    },
    "deployer": {
      "address": "0x7283827653b904fCee2B085a4bfcE1575D5780dd",
      "tBNB": "0.0072351505"
    },
    "worker-research": {
      "address": "0x495F005069c2B9eFd9d777247A372d1799A9DA74",
      "tBNB": "0.0000246678"
    },
    "worker-summary": {
      "address": "0x093F1c377252322ddDD4A6075313F34feEc70D5D",
      "tBNB": "0.0000246678"
    },
    "worker-translation": {
      "address": "0xb6438d6b0033C99e5C8065231174f0221271398b",
      "tBNB": "0.00004902878"
    },
    "auditor": {
      "address": "0xD523E9F0A7Bad1830bf539600Ba4b8c7b7ECA134",
      "tBNB": "0"
    },
    "demo-owner": {
      "address": "0x12FE2a947d947ecc0191A9d8D6941D73f77F51d0",
      "tBNB": "0.0000630239"
    }
  },
  "registry": {
    "registry": "0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43",
    "valid": true,
    "wrapper": "0xbD875FBC6048461f703691793049Da082CeF9e78",
    "underlying": "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC"
  },
  "task24": {
    "hash": "0x2b353178ec3de20b0671e86bda3e37915b3faddfd2bcb35b05ae71ef325e6df1",
    "status": "success",
    "block": "148822146",
    "gas": "1106428",
    "event": "PaymentProcessed",
    "archivedDecryption": "0 cUSDC paid · Income 150 → 150",
    "source": "deployed/frontend-demo-runs.json"
  },
  "v2Payments": [
    {
      "taskId": "1",
      "hash": "0x53f7f6ae82098989eba89b255fc93429d5f9daf4999f19804726cc7cf1d4d545",
      "gas": "1811387",
      "status": "success",
      "block": "151225211",
      "encryptedReceipt": true
    },
    {
      "taskId": "2",
      "hash": "0xaa1d2f6f4fbf4d6f54b7c8fb4d4b20ba349e47a7a3820e2a4f831157905593b5",
      "gas": "1686980",
      "status": "success",
      "block": "151225214",
      "encryptedReceipt": true
    },
    {
      "taskId": "3",
      "hash": "0x95f40b7048259992eb049a0a4c9e34e1d09c1d7425f8293ed2f77557f75ba7f7",
      "gas": "1686980",
      "status": "success",
      "block": "151225219",
      "encryptedReceipt": true
    },
    {
      "taskId": "4",
      "hash": "0x09425897c2054a87ec58700f6633c7c906e328ffba36c2bee37a279a6b0cb4f6",
      "gas": "1624569",
      "status": "success",
      "block": "151225337",
      "encryptedReceipt": true
    }
  ]
}
```
