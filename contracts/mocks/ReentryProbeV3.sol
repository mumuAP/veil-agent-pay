// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity 0.8.27;
import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @dev Local-only probe for the untrusted external call boundary.
contract ReentryProbeV3 is ZamaBscConfig {
    constructor() { require(block.chainid == 31337); }
    function confidentialTransferFrom(address, address, euint64) external returns (euint64) {
        (bool ok, bytes memory reason) = msg.sender.call(abi.encodeWithSignature("setPaused(bool)", true));
        require(!ok && bytes4(reason) == bytes4(keccak256("Reentry()")));
        euint64 zero = FHE.asEuint64(0);
        FHE.allowTransient(zero, msg.sender);
        return zero;
    }
}
