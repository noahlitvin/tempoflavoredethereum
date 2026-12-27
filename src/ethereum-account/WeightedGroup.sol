// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.30;

// https://tips.sh/1107 · Extend the example EIP-8571 group authenticator.
// A 2-point hardware key or two 1-point devices can meet a threshold of 2.
// Every qualifying combination has full control, including the right to rotate.
struct Member {
    address authenticator;
    bytes32 id;
    uint8 weight;
}

interface IAuthenticator {
    function authenticate(bytes32 hash, bytes calldata data) external view returns (bytes32);
    function authenticateTransaction(bytes calldata data) external view returns (bytes32);
}

contract WeightedGroup is IAuthenticator {
    function authenticate(bytes32 hash, bytes calldata data) external view returns (bytes32) {
        require(hash != 0);
        return group(hash, data);
    }

    function authenticateTransaction(bytes calldata data) external view returns (bytes32) {
        return group(0, data);
    }

    function group(bytes32 hash, bytes calldata data) private view returns (bytes32) {
        (uint256 threshold, Member[] memory members, bytes[] memory proofs) =
            abi.decode(data, (uint256, Member[], bytes[]));
        require(threshold > 0 && members.length == proofs.length);
        bytes32 previous;
        uint256 approved;
        for (uint256 i; i < members.length; ++i) {
            Member memory m = members[i];
            require(m.id > previous && m.weight > 0 && m.authenticator.code.length > 0);
            previous = m.id; // distinct, nonzero key IDs
            if (proofs[i].length == 0) continue;
            IAuthenticator verifier = IAuthenticator(m.authenticator);
            bytes32 signer = hash == 0
                ? verifier.authenticateTransaction(proofs[i])
                : verifier.authenticate(hash, proofs[i]);
            require(signer == m.id);
            approved += m.weight;
        }
        return approved >= threshold ? keccak256(abi.encode(threshold, members)) : bytes32(0);
    }
}
