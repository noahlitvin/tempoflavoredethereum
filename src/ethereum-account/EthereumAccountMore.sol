// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.30;

// Ethereum Account · expanded discussion draft for EIP-8141 and EIP-8571.
// Based on https://github.com/ethereum/EIPs/pull/13025/files (c3455b4).
// After AccountCore, this variant adds weighted approval, account sessions,
// permission edits and recovery. The Frames instructions need compiler bindings.
import "./AccountCore.sol";

abstract contract EthereumAccount is AccountCore {
    // The factory supplies the same Keystore and WeightedGroup for every account.
    constructor(
        IKeystore keys, WeightedGroup multisig, uint256 threshold,
        Member[] memory members, bytes[] memory memberData
    ) AccountCore(keys, address(multisig)) {
        install(0, threshold, members, memberData);
    }

    event OwnersSet(bytes32 indexed id, uint256 threshold, Member[] members);
    event SessionsCancelled(uint256 epoch);
    event AccountGranted(bytes32 indexed id, address indexed delegate);
    event PermissionsEdited(bytes32 indexed id, uint256 version);

    // As in https://tips.sh/1111, routine rotation preserves live grants.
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
        bytes32 id = keccak256(abi.encode(threshold, members));
        // WeightedGroup validates both the configuration and the proofs.
        replaceGroup(oldId, id, abi.encode(threshold, members, memberData));
        emit OwnersSet(id, threshold, members);
    }

    // Extension to TIP-1111. Both groups must still approve. A single counter
    // invalidates every session without enumerating the keys or trusting a list.
    // Old Keystore rows are inert. Use revoke() to remove one before reissuing.
    uint256 private epoch;
    mapping(bytes32 => uint256) private issuedIn;

    function recover(
        bytes32 oldId, uint256 threshold, Member[] calldata members,
        bytes[] calldata memberData
    ) external onlySelf {
        require(oldId != 0);
        install(oldId, threshold, members, memberData);
        emit SessionsCancelled(++epoch);
    }

    function issue(bytes32 id, address authenticator, Session calldata policy)
        internal override
    {
        super.issue(id, authenticator, policy);
        issuedIn[id] = epoch;
    }

    // Both VERIFY and spend() check remaining(), which checks this epoch.
    function currentSession(bytes32 id) internal view override returns (bool) {
        return issuedIn[id] == epoch && super.currentSession(id);
    }

    // https://tips.sh/1111 · Bind the grant to a peer account, so its
    // signing group can change without changing the grant or its budget.
    function grantAccount(address delegate, Session calldata policy) external onlySelf {
        bytes32 id = delegateId(delegate);
        issue(id, address(this), policy);
        emit AccountGranted(id, delegate);
    }

    function delegateId(address delegate) private view returns (bytes32) {
        require(delegate != address(this) && delegate.code.length > 0);
        require(delegate.codehash == address(this).codehash);
        return keccak256(abi.encode("account-session", delegate));
    }

    // The account itself is the transaction-only authenticator for these rows.
    // The signed VERIFY data is this address followed by abi.encode(delegate,
    // groupData). Check the delegate's current full group directly. A session
    // key of the delegate cannot exercise the grant or pass it on.
    function authenticateTransaction(bytes calldata data) external view returns (bytes32) {
        require(msg.sender == address(KEYS));
        (address delegate, bytes memory groupData) = abi.decode(data, (address, bytes));
        bytes32 id = delegateId(delegate);
        (bytes32 group, bytes12 config) = KEYS.authenticateTransaction(
            delegate, bytes.concat(bytes20(MULTISIG), groupData)
        );
        require(group != 0 && config == 0);
        return id;
    }

    // https://tips.sh/1011 · Edit calls and limits in place. Unlike Tempo,
    // keep the original clock AND charges. Lowering 25 to 20 after spending
    // 15 leaves 5. An empty call list pauses the key. Changing tokens or
    // periods requires a new grant. Old signed rule indices cannot be reused.
    function editPermissions(
        bytes32 id, uint256 expectedVersion, uint256[] calldata caps, CallScope[] calldata calls
    ) external onlySelf {
        Session storage s = sessions[id];
        require(currentSession(id) && block.timestamp < s.expiresAt);
        require(version[id] == expectedVersion && caps.length == s.limits.length);
        for (uint256 i; i < caps.length; ++i) s.limits[i].amount = caps[i];
        setCalls(s, calls);
        emit PermissionsEdited(id, ++version[id]);
    }
}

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
