// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.30;

// Ethereum Default Account · discussion draft for EIP-8141 and EIP-8571.
// Based on https://github.com/ethereum/EIPs/pull/13025/files (c3455b4).
// This draft adds Tempo-style session keys to the proposed default account.
// Each grant restricts calls and recipients, sets per-token spending limits
// and expires at a chosen time. Owners can revoke it earlier.
// For ERC-20s, we check balances and clear approvals within the same call.
// The four Frames instructions in AccountCore still need compiler bindings.
import "./AccountCore.sol";

abstract contract EthereumAccount is AccountCore {
    // A DEFAULT frame calls a factory to deploy the account. The founding
    // group signs the same transaction that installs it. The factory must
    // supply the canonical Keystore and the agreed group authenticator.
    constructor(
        IKeystore keys, address multisig, uint256 threshold,
        Member[] memory members, bytes[] memory memberData
    ) AccountCore(keys, multisig) {
        install(0, threshold, members, memberData);
    }

    // Two of three devices, for example, share ONE full row. Members sign
    // through MULTISIG. Giving each its own full row would bypass the quorum.
    struct Member {
        address authenticator;
        bytes32 id;
    }
    event OwnersSet(bytes32 indexed id, uint256 threshold, Member[] members);

    // The old group authorizes this self-call. Prove the new quorum works
    // before retiring the old one. Existing grants keep their budgets.
    // During recovery, explicitly revoke any grants that may be compromised.
    function setOwners(
        bytes32 oldId, uint256 threshold, Member[] calldata members,
        bytes[] calldata memberData
    ) external onlySelf {
        require(oldId != 0);
        install(oldId, threshold, members, memberData);
    }

    function install(
        bytes32 oldId, uint256 threshold, Member[] memory members, bytes[] memory memberData
    ) private {
        require(threshold > 0 && threshold <= members.length);
        bytes32 previous;
        for (uint256 i; i < members.length; ++i) {
            require(members[i].authenticator != address(0));
            require(members[i].id > previous); // sorted, distinct and nonzero
            previous = members[i].id;
        }
        bytes32 id = keccak256(abi.encode(threshold, members));
        replaceGroup(oldId, id, abi.encode(threshold, members, memberData));
        emit OwnersSet(id, threshold, members);
    }
}
