// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity 0.8.27;

import {euint64} from "@fhevm/solidity/lib/FHE.sol";

/// @notice ERC-7984 subset operating on existing encrypted handles.
interface IConfidentialToken {
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64 transferred);
    function isOperator(address holder, address spender) external view returns (bool);
    function confidentialBalanceOf(address account) external view returns (euint64);
    function decimals() external view returns (uint8);
}
