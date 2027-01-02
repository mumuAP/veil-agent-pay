// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity 0.8.27;

import {FHE, externalEuint64, euint64, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IConfidentialToken} from "./interfaces/IConfidentialToken.sol";

/// @notice Testnet prototype. Pull deposits only. No receiver or implicit workspace.
contract VeilAgentVaultV3 is ZamaBscConfig {
    enum State { Posted, Completed, Paid, Cancelled }
    struct Task {
        address owner;
        address boss;
        address worker;
        State state;
        bytes32 brief;
        bytes32 delivery;
        string label;
    }
    struct Worker {
        bool known;
        bool active;
        euint64 cap;
        euint64 earned;
        euint64 last;
    }
    struct Period {
        uint256 opened;
        uint256 count;
        address first;
        bool diverse;
        euint64 sum;
    }
    struct Space {
        address boss;
        uint48 until;
        bool paused;
        address auditor;
        uint256 day;
        uint256 closed;
        uint256 payments;
        euint64 balance;
        euint64 budget;
        euint64 single;
        euint64 daily;
        euint64 spent;
        euint64 today;
        Period period;
        mapping(address => Worker) workers;
    }
    struct Receipt { euint64 amount; ebool executed; }
    struct Snapshot { address auditor; uint256 count; uint256 opened; uint256 sealedAt; euint64 amount; }

    IConfidentialToken public immutable token;
    uint256 public constant MIN_PERIOD = 60; // Testnet demonstration minimum, in seconds.
    uint256 public taskCount;
    mapping(address => Space) private spaces;
    mapping(uint256 => Task) private tasks;
    mapping(uint256 => Receipt) private receipts;
    mapping(address => mapping(uint256 => Snapshot)) public snapshots;
    bool private busy;

    error Invalid();
    error Unauthorized();
    error Paused();
    error Expired();
    error WrongState();
    error NotReady();
    error Reentry();

    event Delegated(address indexed owner, address indexed boss, uint48 until);
    event PausedSet(address indexed owner, bool paused);
    event AuditorSet(address indexed owner, address indexed auditor);
    event WorkerSet(address indexed owner, address indexed worker, bool active);
    event LimitsSet(address indexed owner, address indexed worker);
    event Deposited(address indexed owner);
    event Withdrawn(address indexed owner);
    event Posted(uint256 indexed id, address indexed owner, address indexed worker);
    event Completed(uint256 indexed id, bytes32 delivery);
    event Cancelled(uint256 indexed id);
    event Reassigned(uint256 indexed id, address indexed boss);
    event PaymentProcessed(uint256 indexed id, address indexed owner, address indexed worker);
    event TaskDisclosed(uint256 indexed id, address indexed reviewer);
    event Sealed(address indexed owner, uint256 indexed period, address indexed auditor, uint256 count);

    constructor(address asset) {
        if ((block.chainid != 97 && block.chainid != 31337) || asset.code.length == 0) revert Invalid();
        token = IConfidentialToken(asset);
    }
    modifier guarded() {
        if (busy) revert Reentry();
        busy = true;
        _;
        busy = false;
    }

    function workspace(address owner) external view returns
        (address boss, uint48 until, bool paused, address auditor, uint256 payments, uint256 closed) {
        Space storage s = spaces[owner];
        return (s.boss, s.until, s.paused, s.auditor, s.payments, s.closed);
    }
    function totals(address owner) external view returns
        (euint64 balance, euint64 spent, euint64 today, euint64 budget, euint64 single, euint64 daily) {
        Space storage s = spaces[owner];
        return (s.balance, s.spent, _today(s), s.budget, s.single, s.daily);
    }
    function workerInfo(address owner, address worker) external view returns (Worker memory) {
        return spaces[owner].workers[worker];
    }
    function periodInfo(address owner) external view returns (uint256 opened, uint256 count, bool diverse) {
        Period storage p = spaces[owner].period;
        return (p.opened, p.count, p.diverse);
    }
    function getTask(uint256 id) external view returns (Task memory) { return _task(id); }
    function getReceipt(uint256 id) external view returns (euint64 amount, ebool executed) {
        if (_task(id).state != State.Paid) revert WrongState();
        return (receipts[id].amount, receipts[id].executed);
    }

    function delegate(address boss, uint48 until) external guarded {
        Space storage s = spaces[msg.sender];
        if (boss == address(0) || boss == msg.sender || boss == s.auditor || s.workers[boss].known ||
            until <= block.timestamp) revert Invalid();
        s.boss = boss;
        s.until = until;
        emit Delegated(msg.sender, boss, until);
    }
    function setPaused(bool value) external guarded {
        spaces[msg.sender].paused = value;
        emit PausedSet(msg.sender, value);
    }
    function setAuditor(address auditor) external guarded {
        Space storage s = spaces[msg.sender];
        if (auditor != address(0) && (auditor == msg.sender || auditor == s.boss || s.workers[auditor].known))
            revert Invalid();
        s.auditor = auditor;
        emit AuditorSet(msg.sender, auditor);
    }
    function setWorker(address worker, bool active) external guarded {
        Space storage s = spaces[msg.sender];
        if (worker == address(0) || worker == msg.sender || worker == s.boss || worker == s.auditor ||
            worker == address(this) || worker == address(token)) revert Invalid();
        s.workers[worker].known = true;
        s.workers[worker].active = active;
        emit WorkerSet(msg.sender, worker, active);
    }
    function _input(externalEuint64 x, bytes calldata proof) private returns (euint64) {
        if (proof.length == 0) revert Invalid();
        return FHE.fromExternal(x, proof);
    }
    function _keep(euint64 x, address reader) private returns (euint64) {
        FHE.allowThis(x);
        FHE.allow(x, reader);
        return x;
    }
    function _limit(externalEuint64 x, bytes calldata proof) private returns (euint64) {
        return _keep(FHE.add(_input(x, proof), uint64(0)), msg.sender);
    }
    // All four limits fail closed until configured. Updating them never resets spending.
    function setLimit(uint8 kind, externalEuint64 cap, bytes calldata proof) external guarded {
        Space storage s = spaces[msg.sender];
        if (kind == 0) s.budget = _limit(cap, proof);
        else if (kind == 1) s.single = _limit(cap, proof);
        else if (kind == 2) s.daily = _limit(cap, proof);
        else revert Invalid();
        emit LimitsSet(msg.sender, address(0));
    }
    function setWorkerCap(address worker, externalEuint64 cap, bytes calldata proof) external guarded {
        Worker storage w = spaces[msg.sender].workers[worker];
        if (!w.known) revert Invalid();
        w.cap = _limit(cap, proof);
        emit LimitsSet(msg.sender, worker);
    }
    function _move(address from, address to, euint64 value) private returns (euint64) {
        FHE.allowTransient(value, address(token));
        return token.confidentialTransferFrom(from, to, value);
    }
    function deposit(externalEuint64 amount, bytes calldata proof) external guarded {
        Space storage s = spaces[msg.sender];
        if (s.paused) revert Paused();
        euint64 x = _input(amount, proof);
        euint64 allowed = FHE.select(FHE.ge(FHE.add(s.balance, x), s.balance), x, FHE.asEuint64(0));
        euint64 actual = _move(msg.sender, address(this), allowed);
        s.balance = _keep(FHE.xor(FHE.add(actual, s.balance), uint64(0)), msg.sender);
        emit Deposited(msg.sender);
    }
    function withdraw(externalEuint64 amount, bytes calldata proof) external guarded {
        Space storage s = spaces[msg.sender];
        if (!FHE.isInitialized(s.balance)) revert Unauthorized();
        euint64 x = _input(amount, proof);
        euint64 actual = _move(address(this), msg.sender, FHE.select(FHE.le(x, s.balance), x, FHE.asEuint64(0)));
        s.balance = _keep(FHE.xor(FHE.sub(s.balance, actual), uint64(0)), msg.sender);
        emit Withdrawn(msg.sender);
    }

    function _live(Space storage s) private view {
        if (s.paused) revert Paused();
        if (block.timestamp >= s.until) revert Expired();
    }
    function _boss(Space storage s, address assigned) private view {
        if (msg.sender != s.boss || assigned != msg.sender) revert Unauthorized();
        _live(s);
    }
    function _task(uint256 id) private view returns (Task storage t) {
        t = tasks[id];
        if (t.owner == address(0)) revert Invalid();
    }
    function postTaskFor(address owner, address worker, bytes32 brief, string calldata label)
        external guarded returns (uint256 id) {
        Space storage s = spaces[owner];
        _boss(s, msg.sender);
        if (!s.workers[worker].active || brief == 0 || bytes(label).length > 48) revert Invalid();
        id = ++taskCount;
        tasks[id] = Task(owner, msg.sender, worker, State.Posted, brief, 0, label);
        emit Posted(id, owner, worker);
    }
    function completeTask(uint256 id, bytes32 delivery) external guarded {
        Task storage t = _task(id);
        if (msg.sender != t.worker) revert Unauthorized();
        if (t.state != State.Posted || delivery == 0) revert WrongState();
        if (spaces[t.owner].paused) revert Paused();
        t.state = State.Completed;
        t.delivery = delivery;
        emit Completed(id, delivery);
    }
    function cancel(uint256 id) external guarded {
        Task storage t = _task(id);
        if (t.owner != msg.sender) revert Unauthorized();
        if (t.state >= State.Paid) revert WrongState();
        t.state = State.Cancelled;
        emit Cancelled(id);
    }
    function reassign(uint256 id) external guarded {
        Task storage t = _task(id);
        if (t.owner != msg.sender) revert Unauthorized();
        if (t.state != State.Completed) revert WrongState();
        Space storage s = spaces[msg.sender];
        _live(s);
        t.boss = s.boss;
        emit Reassigned(id, t.boss);
    }
    function _within(euint64 prior, euint64 x, euint64 cap) private returns (ebool) {
        euint64 next = FHE.add(prior, x);
        return FHE.and(FHE.ge(next, prior), FHE.le(next, cap));
    }
    function _today(Space storage s) private view returns (euint64) {
        return s.day == block.timestamp / 1 days ? s.today : euint64.wrap(0);
    }
    function _approved(Space storage s, Worker storage w, euint64 x) private returns (euint64) {
        ebool ok = FHE.and(FHE.le(x, s.balance), FHE.le(x, s.single));
        ok = FHE.and(ok, _within(s.spent, x, s.budget));
        ok = FHE.and(ok, _within(w.earned, x, w.cap));
        ok = FHE.and(ok, _within(_today(s), x, s.daily));
        return FHE.select(ok, x, FHE.asEuint64(0));
    }
    function payTask(uint256 id, externalEuint64 amount, bytes calldata proof) external guarded {
        _pay(id, amount, proof);
    }
    /// @notice Settle up to three completed tasks in one call. A retry of an already paid task reverts.
    function payTasks(
        uint256[] calldata ids,
        externalEuint64[] calldata amounts,
        bytes[] calldata proofs
    ) external guarded {
        if (ids.length < 2 || ids.length != amounts.length || ids.length != proofs.length || ids.length > 3)
            revert Invalid();
        for (uint256 i = 0; i < ids.length; i++) _pay(ids[i], amounts[i], proofs[i]);
    }
    function _pay(uint256 id, externalEuint64 amount, bytes calldata proof) private {
        Task storage t = _task(id);
        Space storage s = spaces[t.owner];
        _boss(s, t.boss);
        Worker storage w = s.workers[t.worker];
        if (t.state != State.Completed || !w.active) revert WrongState();
        t.state = State.Paid;
        euint64 moved = _move(address(this), t.worker, _approved(s, w, _input(amount, proof)));
        // Keep distinct ACL paths for the pool, workspace, income, period and per-task receipt.
        s.balance = _keep(FHE.xor(FHE.sub(s.balance, moved), uint64(0)), t.owner);
        s.spent = _keep(FHE.add(moved, s.spent), t.owner);
        s.today = _keep(FHE.xor(FHE.add(_today(s), moved), uint64(0)), t.owner);
        s.day = block.timestamp / 1 days;
        ++s.payments;
        w.earned = _keep(FHE.add(FHE.add(w.earned, moved), uint64(0)), t.worker);
        w.last = _keep(moved, t.worker);
        _record(id, t.worker, moved);
        _accrue(s.period, t.worker, moved);
        emit PaymentProcessed(id, t.owner, t.worker);
    }
    function _record(uint256 id, address worker, euint64 moved) private {
        Receipt storage r = receipts[id];
        r.amount = _keep(FHE.xor(FHE.xor(moved, uint64(id)), uint64(id)), worker);
        FHE.allow(r.amount, msg.sender);
        r.executed = FHE.ne(r.amount, uint64(0));
        FHE.allowThis(r.executed);
        FHE.allow(r.executed, worker);
        FHE.allow(r.executed, msg.sender);
    }
    function discloseTask(uint256 id, address reviewer) external guarded {
        Task storage t = _task(id);
        _boss(spaces[t.owner], t.boss);
        if (t.state != State.Paid || reviewer == address(0)) revert WrongState();
        FHE.allow(receipts[id].amount, reviewer);
        FHE.allow(receipts[id].executed, reviewer);
        emit TaskDisclosed(id, reviewer);
    }
    function _accrue(Period storage p, address worker, euint64 moved) private {
        if (p.count++ == 0) {
            p.opened = block.timestamp;
            p.first = worker;
        } else if (p.first != worker) p.diverse = true;
        p.sum = FHE.sub(FHE.add(p.sum, moved), uint64(0));
        FHE.allowThis(p.sum);
    }
    // Non-overlapping, owner-closed periods. Count processed tasks, including zero settlements.
    function sealPeriod() external guarded {
        Space storage s = spaces[msg.sender];
        Period storage p = s.period;
        if (s.auditor == address(0) || p.count < 3 || !p.diverse || block.timestamp < p.opened + MIN_PERIOD)
            revert NotReady();
        uint256 n = ++s.closed;
        euint64 value = _keep(FHE.add(p.sum, uint64(0)), s.auditor);
        FHE.allow(value, msg.sender);
        snapshots[msg.sender][n] = Snapshot(s.auditor, p.count, p.opened, block.timestamp, value);
        emit Sealed(msg.sender, n, s.auditor, p.count);
        delete s.period;
    }
}
