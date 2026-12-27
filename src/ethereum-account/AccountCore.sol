// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.30;

abstract contract AccountCore {
    IKeystore immutable KEYS;
    address immutable MULTISIG;

    constructor(IKeystore keys, address multisig) {
        KEYS = keys;
        MULTISIG = multisig;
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

    // Prove the incoming group can sign before removing the current one.
    function replaceGroup(bytes32 oldId, bytes32 id, bytes memory data) internal {
        require(id != oldId);
        KEYS.addSigner(id, 0, MULTISIG);
        bytes memory auth = bytes.concat(bytes20(MULTISIG), data);
        (bytes32 signedId, bytes12 config) =
            KEYS.authenticateTransaction(address(this), auth);
        require(signedId == id && config == 0);
        if (oldId != 0) KEYS.removeSigner(oldId);
        (, uint256 full) = KEYS.signerCount(address(this));
        require(full == 1);
    }

    // A session owns no funds. It can use only the routes its owners approved.
    // Like Tempo's access keys (https://tips.sh/1011), each token has one
    // budget across all routes for this key. A zero budget protects a token
    // against net outflows even when a different protocol spends on our behalf.
    // Periods start at grant time. A zero period makes the limit nonrenewable.
    struct TokenLimit {
        address token;
        uint256 amount;   // 25 * 10**18 for 25 USDe
        uint64 period;    // 1 days for a recurring 24-hour allowance
    }

    // One row per allowed (token, function, recipient or spender). No wildcards.
    // For transfer, recipient gets the funds and protocolCall is empty.
    // For approve, recipient is a trusted protocol. Pin its entire call,
    // including the beneficiary. Never give the session arbitrary calldata.
    struct CallScope {
        uint256 tokenIndex;
        bytes4 selector;
        address recipient;
        bytes protocolCall;
    }

    struct Session {
        address sponsor;
        uint64 expiresAt;
        TokenLimit[] limits;
        CallScope[] allowedCalls;
    }

    struct Usage {
        uint256 window;
        uint256 spent;
    }

    mapping(bytes32 => Session) internal sessions;
    mapping(bytes32 => uint256) public version;
    mapping(bytes32 => uint256) public startedAt;
    mapping(bytes32 => mapping(uint256 => Usage)) private usage;

    function currentSession(bytes32 id) internal view virtual returns (bool) {
        return sessions[id].sponsor != address(0);
    }

    // Read the full policy for the Keys table. The Keystore supplies the
    // list of key IDs via SignerAdded / SignerRemoved and signer(account,id).
    function session(bytes32 id) external view returns (Session memory) {
        Session memory empty;
        if (!currentSession(id)) return empty;
        return sessions[id];
    }

    function grant(bytes32 id, address authenticator, Session calldata policy)
        external onlySelf
    {
        require(authenticator != address(this));
        issue(id, authenticator, policy);
    }

    function issue(bytes32 id, address authenticator, Session calldata policy)
        internal virtual
    {
        require(policy.sponsor != address(0) && policy.sponsor != address(this));
        require(policy.expiresAt > block.timestamp && policy.allowedCalls.length > 0);
        Session storage s = sessions[id];
        require(s.sponsor == address(0)); // revoke before replacing a grant

        // Sorting token addresses prevents duplicate budgets for the same asset.
        address previous;
        for (uint256 i; i < policy.limits.length; ++i) {
            TokenLimit calldata limit = policy.limits[i];
            require(limit.token > previous);
            require(externalTarget(limit.token));
            previous = limit.token;
            s.limits.push(limit);
            delete usage[id][i];
        }

        setCalls(s, policy.allowedCalls);
        s.sponsor = policy.sponsor;
        s.expiresAt = policy.expiresAt;
        startedAt[id] = block.timestamp;
        ++version[id]; // signatures from an earlier grant cannot select a new rule
        KEYS.addSigner(id, SESSION, authenticator);
    }

    function setCalls(Session storage s, CallScope[] calldata calls) internal {
        delete s.allowedCalls;
        for (uint256 i; i < calls.length; ++i) {
            CallScope calldata rule = calls[i];
            require(rule.tokenIndex < s.limits.length && rule.recipient != address(0));
            if (rule.selector == IERC20.transfer.selector) {
                require(rule.protocolCall.length == 0);
            } else {
                require(rule.selector == IERC20.approve.selector);
                require(externalTarget(rule.recipient) && rule.protocolCall.length >= 4);
                // A protocol call cannot be a second, unmetered token command.
                for (uint256 j; j < s.limits.length; ++j) {
                    require(rule.recipient != s.limits[j].token);
                }
            }
            s.allowedCalls.push(rule);
        }
    }

    function externalTarget(address target) private view returns (bool) {
        return target != address(this) && target != address(KEYS)
            && target.code.length > 0;
    }

    function revoke(bytes32 id) external onlySelf {
        require(sessions[id].sponsor != address(0));
        KEYS.removeSigner(id);
        delete sessions[id];
        delete startedAt[id];
    }

    function windowOf(bytes32 id, uint64 period) private view returns (uint256) {
        return period == 0 ? 0 : (block.timestamp - startedAt[id]) / period;
    }

    function remaining(bytes32 id, uint256 tokenIndex) public view returns (uint256) {
        Session storage s = sessions[id];
        if (!currentSession(id) || block.timestamp >= s.expiresAt) return 0;
        TokenLimit storage limit = s.limits[tokenIndex];
        Usage storage meter = usage[id][tokenIndex];
        if (meter.window != windowOf(id, limit.period)) return limit.amount;
        return meter.spent >= limit.amount ? 0 : limit.amount - meter.spent;
    }

    // Execution approval covers ALL subsequent SENDER frames. Accept only
    // PROOF* → VERIFY(account) → VERIFY(sponsor) → SENDER(self).
    // The draft public relay rules exclude both the external Keystore call
    // during verification and separate sponsors. Use private or local submission.
    function checkSession(uint256 i, bytes32 id) private view {
        require(TXPARAM(9) == i + 3);
        for (uint256 p; p < i; ++p) {
            require(FRAMEPARAM(p, 2) == PROOF && FRAMEPARAM(p, 3) == 0);
            require(FRAMEPARAM(p, 8) == 0);
        }

        // A dedicated sponsor checks its own proof and needs no calldata.
        uint256 payer = i + 1;
        require(FRAMEPARAM(payer, 0) == uint160(sessions[id].sponsor));
        require(FRAMEPARAM(payer, 2) == VERIFY && FRAMEPARAM(payer, 3) == PAYMENT);
        require(FRAMEPARAM(payer, 8) == 0 && FRAMEPARAM(payer, 4) == 0);

        // Only spend(id, version, ruleIndex, amount). The key chooses a rule
        // and amount, never a new token, recipient or function at signing time.
        uint256 action = i + 2;
        require(FRAMEPARAM(action, 0) == uint160(address(this)));
        require(FRAMEPARAM(action, 2) == SENDER && FRAMEPARAM(action, 3) == 0);
        require(FRAMEPARAM(action, 8) == 0 && FRAMEPARAM(action, 4) == 132);
        require(bytes4(FRAMEDATALOAD(action, 0)) == this.spend.selector);
        require(FRAMEDATALOAD(action, 4) == id);
        require(uint256(FRAMEDATALOAD(action, 36)) == version[id]);
        uint256 ruleIndex = uint256(FRAMEDATALOAD(action, 68));
        uint256 amount = uint256(FRAMEDATALOAD(action, 100));
        checkSpend(id, ruleIndex, amount);
    }

    function checkSpend(bytes32 id, uint256 ruleIndex, uint256 amount)
        private view returns (uint256)
    {
        uint256 index = sessions[id].allowedCalls[ruleIndex].tokenIndex;
        require(amount > 0 && amount <= remaining(id, index));
        return index;
    }

    // VERIFY is static. Debit the shared budget in execution, immediately
    // before the call. Any failed postcondition rolls the entire action back.
    function spend(bytes32 id, uint256 grantVersion, uint256 ruleIndex, uint256 amount)
        external onlySelf
    {
        require(grantVersion == version[id]);
        uint256 index = checkSpend(id, ruleIndex, amount);
        Session storage s = sessions[id];
        TokenLimit storage limit = s.limits[index];
        uint256 window = windowOf(id, limit.period);
        Usage storage meter = usage[id][index];
        if (meter.window != window) {
            meter.window = window;
            meter.spent = 0;
        }
        meter.spent += amount;

        executeChecked(s, index, ruleIndex, amount);
    }

    // Only trusted ERC-20s with exact debits and boolean returns. Check all
    // listed assets, since a protocol might draw on a pre-existing allowance.
    function executeChecked(
        Session storage s, uint256 index, uint256 ruleIndex, uint256 amount
    ) private {
        uint256[] memory balances = new uint256[](s.limits.length);
        for (uint256 i; i < balances.length; ++i) {
            balances[i] = IERC20(s.limits[i].token).balanceOf(address(this));
        }

        IERC20 token = IERC20(s.limits[index].token);
        CallScope storage rule = s.allowedCalls[ruleIndex];
        if (rule.selector == IERC20.transfer.selector) {
            require(token.transfer(rule.recipient, amount));
        } else {
            payProtocol(token, rule, amount);
        }

        // Exactly the requested debit, no net loss of other listed tokens.
        for (uint256 i; i < balances.length; ++i) {
            uint256 current = IERC20(s.limits[i].token).balanceOf(address(this));
            if (i == index) require(current == balances[i] - amount);
            else require(current >= balances[i]);
        }
    }

    // A balance check cannot see permission to spend later. Start and end
    // with zero allowance. Unlisted tokens, other approvals and changes to
    // positions are outside this check. Only grant trusted protocol calls.
    function payProtocol(IERC20 token, CallScope storage rule, uint256 amount) private {
        address spender = rule.recipient;
        require(token.allowance(address(this), spender) == 0);
        require(token.approve(spender, amount));
        require(token.allowance(address(this), spender) == amount);
        (bool ok,) = spender.call(rule.protocolCall);
        require(ok);
        if (token.allowance(address(this), spender) != 0) {
            require(token.approve(spender, 0));
            require(token.allowance(address(this), spender) == 0);
        }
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
    function balanceOf(address account) external view returns (uint256);
    function allowance(address account, address spender) external view returns (uint256);
    function approve(address spender, uint256 amount) external returns (bool);
    function transfer(address recipient, uint256 amount) external returns (bool);
}
