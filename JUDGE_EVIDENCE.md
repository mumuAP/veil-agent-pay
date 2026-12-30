# BSC testnet evidence

Read-only snapshot from `npm run verify:live -- --write`. The receipt proves processing. For private outcomes see the archived signed reads for [v1 task 24](deployed/frontend-demo-runs.json) and [v2 tasks 1 and 4](deployed/v2-demo-runs.json). V3 includes public events and executor HCU where available. See [the signed CLI results](deployed/v3-demo-runs.json) for private outcomes. This keyless check cannot repeat signed reads.

```json
{
  "chainId": 97,
  "rpc": "https://bsc-testnet-rpc.publicnode.com",
  "block": "151425390",
  "checkedAt": "2026-12-30T03:58:14.525Z",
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
    },
    "v3": {
      "address": "0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260",
      "bytecodeBytes": 12405,
      "creation": "exact_match",
      "runtime": "exact_match",
      "source": "https://sourcify.dev/server/repo-ui/97/0x32d76377b2ea7e6abf3b42e52afc6673c7ac6260"
    }
  },
  "balances": {
    "deployer": {
      "address": "0x7283827653b904fCee2B085a4bfcE1575D5780dd",
      "tBNB": "0.0065149956"
    },
    "boss": {
      "address": "0xFbb759293f32e93905Cb3CE496Dc5bC8784819AD",
      "tBNB": "0.00214592646"
    },
    "worker-translation": {
      "address": "0xb6438d6b0033C99e5C8065231174f0221271398b",
      "tBNB": "0.00004902878"
    },
    "worker-summary": {
      "address": "0x093F1c377252322ddDD4A6075313F34feEc70D5D",
      "tBNB": "0.0000246678"
    },
    "auditor": {
      "address": "0xD523E9F0A7Bad1830bf539600Ba4b8c7b7ECA134",
      "tBNB": "0"
    },
    "worker-research": {
      "address": "0x495F005069c2B9eFd9d777247A372d1799A9DA74",
      "tBNB": "0.0000246678"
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
  ],
  "v3": {
    "status": "receipts verified",
    "deploymentTx": "0x8dde0925ff58509c0d2090348f34e2ef903fb473d84699f82dc444791cf806c8",
    "source": "deployed/v3-demo-runs.json",
    "transactions": [
      {
        "step": "mint",
        "hash": "0xd1f82d382512eba142609d6153a4bef60a4068cb6dd1859efbe2bef86a34f0d7",
        "gas": "52575"
      },
      {
        "step": "approve",
        "hash": "0x0b25ca8815041dee164da77962e001d391fe1ecc48fe0d07aecf62ce96bb32a8",
        "gas": "46892"
      },
      {
        "step": "wrap",
        "hash": "0x990c973047e2645d002087f9c03ba93979ec1f5bbc46d17cd0daf44a5f4fc1e2",
        "gas": "374961",
        "globalHCU": 586096,
        "maxHCUDepth": 531032
      },
      {
        "step": "authorize",
        "hash": "0xa289b6a96d62031f6f1b2c206d1ebb33d8721c0724fd4cc1c5d1220252aa36b9",
        "gas": "51210"
      },
      {
        "step": "deposit",
        "hash": "0x11f5bac0886255e056fe1070e17bb54aa3bbf1721122aac917e761e0596f209e",
        "gas": "814796",
        "event": "Deposited",
        "globalHCU": 1151192,
        "maxHCUDepth": 772032
      },
      {
        "step": "revoke",
        "hash": "0x671c0f57a8b7ea37a7c43f819ae98025dd5d525b3c811207b511d31a6505be4b",
        "gas": "29262"
      },
      {
        "step": "delegate",
        "hash": "0x217a9d648d548c1a29390eac31f5ab9d4b3cc7fc213ace9c3ae8acf9d3438cd6",
        "gas": "58472",
        "event": "Delegated"
      },
      {
        "step": "auditor",
        "hash": "0x62655d22ac6dd769d8d2644ee9dbdf274dd8c407ab2b1909d87e9ef73c6028e0",
        "gas": "57976",
        "event": "AuditorSet"
      },
      {
        "step": "limit-0",
        "hash": "0xd13d781db6ad8342d380eeabf19a8f71e57e410b8615a83c5dda695c48fb2d5c",
        "gas": "341994",
        "event": "LimitsSet",
        "globalHCU": 133000,
        "maxHCUDepth": 133000
      },
      {
        "step": "limit-1",
        "hash": "0x5365d3099a785f14ae34348ba47929e83e039ca1ad0250d73c974285e2d48cfe",
        "gas": "342047",
        "event": "LimitsSet",
        "globalHCU": 133000,
        "maxHCUDepth": 133000
      },
      {
        "step": "limit-2",
        "hash": "0xb48eff3ae8b6d530f912cec58ef2b6594825728c63076b63b7197c09b17967d4",
        "gas": "342076",
        "event": "LimitsSet",
        "globalHCU": 133000,
        "maxHCUDepth": 133000
      },
      {
        "step": "register-0",
        "hash": "0xf636833e468a099ad9d9576ddbc7b1c8239b08f7db871aa3985631d555405fc3",
        "gas": "58525",
        "event": "WorkerSet"
      },
      {
        "step": "worker-cap-0",
        "hash": "0x6cb78d1c45ebd8093ad39d174466e299475febefa12e538910ee01ab0bf1b4f8",
        "gas": "344453",
        "event": "LimitsSet",
        "globalHCU": 133000,
        "maxHCUDepth": 133000
      },
      {
        "step": "register-1",
        "hash": "0x054443d9279caa9ad44ef5a062f40479a6266bec4c32988559b54c95aee20349",
        "gas": "58525",
        "event": "WorkerSet"
      },
      {
        "step": "worker-cap-1",
        "hash": "0x3a2bcc7de45f76986f7da9a1e032a18d1d3f42aed822119142165513d362ef01",
        "gas": "344441",
        "event": "LimitsSet",
        "globalHCU": 133000,
        "maxHCUDepth": 133000
      },
      {
        "step": "post-0",
        "hash": "0xa22452cab595cfcffca80e3e309288f5e06a57769a709f50256a34d24b10b358",
        "gas": "169309",
        "event": "Posted"
      },
      {
        "step": "complete-0",
        "hash": "0x80f27bd29e51af0a66ec22396b23ad059a7530aed7e8c42080b28d42f13e555a",
        "gas": "62441",
        "event": "Completed"
      },
      {
        "step": "pay-0",
        "hash": "0x2673add4e2e9c9432695ec09499f45d19474d839049e3d582470f5214dbb788a",
        "gas": "1954026",
        "event": "PaymentProcessed",
        "globalHCU": 3799384,
        "maxHCUDepth": 971032
      },
      {
        "step": "post-1",
        "hash": "0x671436c73048360fc5e9e089a8b5f5a945dfcb34d8c730fe431b9b78a1587eee",
        "gas": "152209",
        "event": "Posted"
      },
      {
        "step": "complete-1",
        "hash": "0x8c4d2bcba98120530890b51a8189be052cb194dbe82fef2e9279d237e291e7a7",
        "gas": "62432",
        "event": "Completed"
      },
      {
        "step": "pay-1",
        "hash": "0x22b5c1e6ed26d9cfb113f6b13f0c6bea535f35de1faaa77ed57d46c14a30c03d",
        "gas": "1749640",
        "event": "PaymentProcessed",
        "globalHCU": 3799160,
        "maxHCUDepth": 971000
      },
      {
        "step": "post-2",
        "hash": "0xcc73eb2c8afa9ef828fb02e4116856e52d94844ffd5cbe0267ffcfbbc1bb4f40",
        "gas": "152209",
        "event": "Posted"
      },
      {
        "step": "complete-2",
        "hash": "0x6a71ccf4096e77c93255e80187337c9f9bbfdc247b2c399c69480f3302f274a3",
        "gas": "62441",
        "event": "Completed"
      },
      {
        "step": "pay-2",
        "hash": "0x3647933b218ace2eecd9e092736b05b0a7b29a241556bba05ed14ac4251dd861",
        "gas": "1686589",
        "event": "PaymentProcessed",
        "globalHCU": 3799064,
        "maxHCUDepth": 971000
      },
      {
        "step": "post-3",
        "hash": "0x9177ff574412e8f8f759440b494ef838dccd76f37f3939e1ad5acb5db66f50c8",
        "gas": "152209",
        "event": "Posted"
      },
      {
        "step": "complete-3",
        "hash": "0x33b3068a7b7791c1497a500745871e6638c91739331f7de8e1a673101a3e00b7",
        "gas": "62441",
        "event": "Completed"
      },
      {
        "step": "disclose",
        "hash": "0xf91d0813b26fb1ce0f270ed20c4f6ba8cf6b56cb55a8c3dbbcf89e9eb778b86d",
        "gas": "122370",
        "event": "TaskDisclosed"
      },
      {
        "step": "seal",
        "hash": "0xf5acc615c29d484a93645e20d94485b28b7d0cfc7117f256a020983da6b472bf",
        "gas": "303201",
        "event": "Sealed",
        "globalHCU": 133000,
        "maxHCUDepth": 133000
      },
      {
        "step": "pause",
        "hash": "0xd3769e5935f98de6ce278e2c61474647b950a377cccb7d33686ab7d64bc63334",
        "gas": "40464",
        "event": "PausedSet"
      },
      {
        "step": "withdraw",
        "hash": "0x978f9898f88c7a71edff1d5334a1ad8b5fd417c75717bd0e80e33df7d148b99f",
        "gas": "722297",
        "event": "Withdrawn",
        "globalHCU": 986064,
        "maxHCUDepth": 607000
      }
    ]
  }
}
```
