// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity 0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IConfidentialToken} from "../interfaces/IConfidentialToken.sol";

/// @notice Simulation only. Clear minting is unrestricted on the local chain.
contract MockConfidentialToken is IConfidentialToken, ZamaBscConfig {
    error NotOperator();
    error InvalidHandle();
    error LocalOnly();
    mapping(address => euint64) public confidentialBalanceOf;
    mapping(address => mapping(address => uint48)) private expiry;
    uint8 public constant decimals = 6;

    constructor() {
        if (block.chainid != 31337) revert LocalOnly();
    }

    function setOperator(address operator, uint48 until) external {
        expiry[msg.sender][operator] = until;
    }

    function isOperator(address holder, address spender) public view returns (bool) {
        return holder == spender || expiry[holder][spender] >= block.timestamp;
    }

    function _set(address user, euint64 value) private {
        confidentialBalanceOf[user] = value;
        FHE.allowThis(value);
        FHE.allow(value, user);
    }

    function mintClear(address to, uint64 amount) external {
        _set(to, FHE.add(confidentialBalanceOf[to], FHE.asEuint64(amount)));
    }

    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64 moved) {
        if (!isOperator(from, msg.sender)) revert NotOperator();
        if (!FHE.isAllowed(amount, msg.sender)) revert InvalidHandle();
        euint64 balance = confidentialBalanceOf[from];
        moved = FHE.select(FHE.ge(balance, amount), amount, FHE.asEuint64(0));
        _set(from, FHE.sub(balance, moved));
        _set(to, FHE.add(confidentialBalanceOf[to], moved));
        FHE.allowThis(moved);
        FHE.allow(moved, from);
        FHE.allow(moved, to);
        FHE.allowTransient(moved, msg.sender);
    }
}
