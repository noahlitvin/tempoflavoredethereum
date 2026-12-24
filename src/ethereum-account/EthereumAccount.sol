// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.30;

// Ethereum Default Account · discussion draft for EIP-8141 and EIP-8571.
// Based on https://github.com/ethereum/EIPs/pull/13025/files (c3455b4).
// The PR implements the default account in the protocol. This Solidity
// version explores adding sessions to its full-key authorization rule.
// The four Frames instructions at the end still need compiler bindings.
abstract contract EthereumAccount {
    IKeystore immutable KEYS;
    address immutable MULTISIG; // EIP-8571's example multisig authenticator

    // A DEFAULT frame calls a factory to deploy the account. The founding
    // group signs the same transaction that installs it. The factory must
    // supply the canonical Keystore and the agreed group authenticator.
    constructor(
        IKeystore keys, address multisig, uint256 threshold,
        Member[] memory members, bytes[] memory memberData
    ) {
        KEYS = keys;
        MULTISIG = multisig;
        install(0, threshold, members, memberData);
    }

    receive() external payable {}

    uint256 constant VERIFY = 1;
    uint256 constant SENDER = 2;
    uint256 constant PROOF = 3;
    uint256 constant PAYMENT = 1;
    uint256 constant EXECUTION = 2;

    // EIP-8571 reserves every nonzero config. This draft proposes just one.
    bytes12 constant SESSION = bytes12(uint96(1));

    // VERIFY carries raw auth = authenticator address || authenticator data.
    // The authenticator checks the transaction proofs. The Keystore checks
    // that this account enrolled the resulting id with that authenticator.
    fallback() external {
        uint256 i = TXPARAM(0x0a);
        require(msg.sender == address(0xaa)); // EIP-8141 ENTRY_POINT
        require(TXPARAM(2) == uint160(address(this)));
        require(FRAMEPARAM(i, 0) == uint160(address(this)));
        require(FRAMEPARAM(i, 2) == VERIFY && FRAMEPARAM(i, 8) == 0);

        (bytes32 id, bytes12 config) =
            KEYS.authenticateTransaction(address(this), msg.data);
        require(id != 0);
        uint256 scope = FRAMEPARAM(i, 3);
        if (config == 0) {
            // A full key can execute ordinary SENDER calls and pay for gas.
            require(scope == EXECUTION || scope == (EXECUTION | PAYMENT));
        } else {
            require(config == SESSION && scope == EXECUTION);
            checkSession(i, id);
        }
        APPROVE(scope);
    }

    // ERC-1271 signatures can authorize arbitrary messages. Full keys only.
    function isValidSignature(bytes32 hash, bytes calldata auth)
        external view returns (bytes4)
    {
        // Bind the signature to this address even if the owners also control
        // another account. The application includes the chain in its hash.
        bytes32 message = keccak256(abi.encodePacked(hex"1900", address(this), hash));
        (bytes32 id, bytes12 config) = KEYS.authenticate(address(this), message, auth);
        if (id != 0 && config == 0) return this.isValidSignature.selector;
        return 0xffffffff;
    }

    // A full key can issue a SENDER frame back to the account. A session
    // can reach only spend(), as enforced by the complete frame check below.
    modifier onlySelf() {
        require(msg.sender == address(this));
        _;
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
        require(id != oldId);
        KEYS.addSigner(id, 0, MULTISIG);
        bytes memory auth = bytes.concat(
            bytes20(MULTISIG), abi.encode(threshold, members, memberData)
        );
        (bytes32 signedId, bytes12 config) =
            KEYS.authenticateTransaction(address(this), auth);
        require(signedId == id && config == 0);
        if (oldId != 0) KEYS.removeSigner(oldId);
        (, uint256 full) = KEYS.signerCount(address(this));
        require(full == 1);
        emit OwnersSet(id, threshold, members);
    }

    // Example grant for an agent paying one vendor up to 25 USDC per UTC day.
    // The owner selects a trusted ERC-20, a recipient and an independent payer.
    struct Grant {
        address token;
        address recipient;
        address sponsor;
        uint256 dailyLimit; // 25_000_000 base units for USDC
        uint256 expires;    // exclusive Unix timestamp
        uint256 version;
        uint256 day;
        uint256 spent;
    }
    mapping(bytes32 => Grant) public grants;

    function grant(
        bytes32 id, address authenticator, address token, address recipient,
        address sponsor, uint256 dailyLimit, uint256 expires
    ) external onlySelf {
        require(token.code.length > 0 && recipient != address(0));
        require(sponsor != address(0) && sponsor != address(this));
        require(dailyLimit > 0 && expires > block.timestamp);
        uint256 version = grants[id].version + 1;
        KEYS.addSigner(id, SESSION, authenticator);
        grants[id] = Grant(token, recipient, sponsor, dailyLimit, expires, version, 0, 0);
    }

    function revoke(bytes32 id) external onlySelf {
        uint256 version = grants[id].version;
        require(grants[id].sponsor != address(0));
        KEYS.removeSigner(id);
        delete grants[id];
        grants[id].version = version; // never reuse a signed grant version
    }

    // Execution approval covers ALL subsequent SENDER frames. Accept only
    // PROOF* → VERIFY(account) → VERIFY(sponsor) → SENDER(self).
    // Sponsored transactions need private submission under 8141's draft
    // public relay rules, which require the sender to pay its own fees.
    function checkSession(uint256 i, bytes32 id) private view {
        require(TXPARAM(9) == i + 3);
        for (uint256 p; p < i; ++p) {
            require(FRAMEPARAM(p, 2) == PROOF && FRAMEPARAM(p, 3) == 0);
            require(FRAMEPARAM(p, 8) == 0);
        }

        Grant storage g = grants[id];
        // A dedicated sponsor checks its own proof and needs no calldata.
        uint256 payer = i + 1;
        require(FRAMEPARAM(payer, 0) == uint160(g.sponsor));
        require(FRAMEPARAM(payer, 2) == VERIFY && FRAMEPARAM(payer, 3) == PAYMENT);
        require(FRAMEPARAM(payer, 8) == 0 && FRAMEPARAM(payer, 4) == 0);

        // Only spend(id, version, amount). No ETH, extra flags or trailing data.
        uint256 callIndex = i + 2;
        require(FRAMEPARAM(callIndex, 0) == uint160(address(this)));
        require(FRAMEPARAM(callIndex, 2) == SENDER && FRAMEPARAM(callIndex, 3) == 0);
        require(FRAMEPARAM(callIndex, 8) == 0 && FRAMEPARAM(callIndex, 4) == 100);
        require(bytes4(FRAMEDATALOAD(callIndex, 0)) == this.spend.selector);
        require(FRAMEDATALOAD(callIndex, 4) == id);
        require(uint256(FRAMEDATALOAD(callIndex, 36)) == g.version);
        checkAmount(g, uint256(FRAMEDATALOAD(callIndex, 68)));
    }

    function checkAmount(Grant storage g, uint256 amount) private view returns (uint256) {
        require(block.timestamp < g.expires && amount > 0);
        uint256 used = g.day == block.timestamp / 1 days ? g.spent : 0;
        require(used + amount <= g.dailyLimit);
        return used + amount;
    }

    // VERIFY is static. Charge here, in the same call as the transfer.
    // A revert or a false return rolls the allowance back with the transfer.
    function spend(bytes32 id, uint256 version, uint256 amount) external onlySelf {
        Grant storage g = grants[id];
        require(g.version == version);
        g.spent = checkAmount(g, amount);
        g.day = block.timestamp / 1 days;
        require(IERC20(g.token).transfer(g.recipient, amount));
    }

    // Future EIP-8141 instructions, left abstract until Solidity supports them.
    // TXPARAM reads sender (2), frame count (9) or current index (10).
    function TXPARAM(uint256 param) internal view virtual returns (uint256);
    // FRAMEPARAM reads target (0), mode (2), flags (3), length (4) or value (8).
    function FRAMEPARAM(uint256 index, uint256 param)
        internal view virtual returns (uint256);
    function FRAMEDATALOAD(uint256 index, uint256 offset)
        internal view virtual returns (bytes32);
    function APPROVE(uint256 scope) internal virtual; // halt with empty return data
}

interface IKeystore {
    function authenticate(address account, bytes32 hash, bytes calldata auth)
        external view returns (bytes32 id, bytes12 config);
    function authenticateTransaction(address account, bytes calldata auth)
        external view returns (bytes32 id, bytes12 config);
    function addSigner(bytes32 id, bytes12 config, address authenticator) external;
    function removeSigner(bytes32 id) external;
    function signerCount(address account)
        external view returns (uint256 all, uint256 full);
}

interface IERC20 {
    function transfer(address recipient, uint256 amount) external returns (bool);
}
