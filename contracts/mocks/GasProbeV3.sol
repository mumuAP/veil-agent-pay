// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity 0.8.27;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IConfidentialToken} from "../interfaces/IConfidentialToken.sol";

/// @dev Local-only probe. Isolates token-transfer gas from vault settlement gas.
contract TokenGasProbeV3 is ZamaBscConfig {
    IConfidentialToken public immutable token;

    constructor(address asset) {
        require(block.chainid == 31337);
        token = IConfidentialToken(asset);
    }

    function pull(address from, address to, externalEuint64 amount, bytes calldata proof) external returns (euint64 moved) {
        euint64 x = FHE.fromExternal(amount, proof);
        FHE.allowTransient(x, address(token));
        moved = token.confidentialTransferFrom(from, to, x);
        FHE.allowThis(moved);
    }
}

/// @dev Local-only probe. Repeats the vault's post-transfer FHE accounting without a token call.
contract VaultMathProbeV3 is ZamaBscConfig {
    euint64 public balance;
    euint64 public spent;
    euint64 public today;
    euint64 public earned;
    euint64 public last;
    euint64 public receipt;
    euint64 public period;

    constructor() {
        require(block.chainid == 31337);
        balance = FHE.asEuint64(500);
        spent = FHE.asEuint64(0);
        today = FHE.asEuint64(0);
        earned = FHE.asEuint64(0);
        last = FHE.asEuint64(0);
        period = FHE.asEuint64(0);
        FHE.allowThis(balance);
        FHE.allowThis(spent);
        FHE.allowThis(today);
        FHE.allowThis(earned);
        FHE.allowThis(last);
        FHE.allowThis(period);
    }

    function applyMoved(externalEuint64 amount, bytes calldata proof) external {
        euint64 moved = FHE.fromExternal(amount, proof);
        balance = FHE.xor(FHE.sub(balance, moved), uint64(0));
        spent = FHE.add(moved, spent);
        today = FHE.xor(FHE.add(today, moved), uint64(0));
        earned = FHE.add(FHE.add(earned, moved), uint64(0));
        last = moved;
        receipt = FHE.xor(FHE.xor(moved, uint64(1)), uint64(1));
        period = FHE.sub(FHE.add(period, moved), uint64(0));
        FHE.allowThis(balance);
        FHE.allowThis(spent);
        FHE.allowThis(today);
        FHE.allowThis(earned);
        FHE.allowThis(last);
        FHE.allowThis(receipt);
        FHE.allowThis(period);
        FHE.ne(receipt, uint64(0));
    }
}
