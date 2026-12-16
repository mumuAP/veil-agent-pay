// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity 0.8.27;

import {FHE, euint64, externalEuint64, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IConfidentialToken} from "./interfaces/IConfidentialToken.sol";

/// @title Veil Agent Pay
/// @notice Owner-scoped agent tasks and confidential ERC-7984 settlement.
/// @dev Task metadata is public. Amounts and lifetime caps use encrypted base units.
contract VeilAgentPay is ZamaBscConfig {
    enum Status { Posted, Completed, Paid }
    struct Task {
        address owner;
        address boss;
        address worker;
        Status status;
        string description;
    }
    struct Worker {
        bool registered;
        bool active;
        string role;
        euint64 cap;
        euint64 earned;
        euint64 last;
    }
    struct Workspace {
        address boss;
        address auditor;
        address[] roster;
        euint64 budget;
        euint64 spent;
        mapping(address => Worker) workers;
    }

    IConfidentialToken public immutable token;
    uint256 public taskCount;
    mapping(address => uint256) public paymentCount;
    mapping(address => Workspace) private spaces;
    mapping(uint256 => Task) private tasks;
    mapping(address => address) public defaultOwner;
    bool private paying;

    error ZeroAddress();
    error RoleConflict();
    error UnknownWorker();
    error InactiveWorker();
    error NotBoss();
    error NotWorker();
    error UnknownTask();
    error WrongStatus();
    error ReentrantPayment();
    error UnsupportedNetwork();
    error MissingProof();

    event BossSet(address indexed owner, address indexed boss);
    event WorkerAdded(address indexed owner, address indexed worker, string role);
    event WorkerActiveSet(address indexed owner, address indexed worker, bool active);
    event AuditorSet(address indexed owner, address indexed auditor);
    event BudgetCapSet(address indexed owner);
    event WorkerCapSet(address indexed owner, address indexed worker);
    event TaskPosted(uint256 indexed taskId, address indexed owner, address indexed worker, address boss, string description);
    event TaskCompleted(uint256 indexed taskId, address indexed worker);
    event PaymentProcessed(uint256 indexed taskId, address indexed owner, address indexed worker);

    /// @param token_ Trusted ERC-7984 wrapper. Fixed for the lifetime of this instance.
    constructor(address token_) {
        if (block.chainid != 97 && block.chainid != 31337) revert UnsupportedNetwork();
        if (token_ == address(0)) revert ZeroAddress();
        token = IConfidentialToken(token_);
    }

    function bossOf(address owner) external view returns (address) { return spaces[owner].boss; }
    function auditorOf(address owner) external view returns (address) { return spaces[owner].auditor; }
    function workersOf(address owner) external view returns (address[] memory) { return spaces[owner].roster; }
    function isWorker(address owner, address worker) external view returns (bool) {
        return spaces[owner].workers[worker].registered;
    }
    function workerInfo(address owner, address worker) external view returns (string memory role, bool active) {
        Worker storage w = spaces[owner].workers[worker];
        return (w.role, w.active);
    }

    /// @notice Rotate the payer. Historical ACL grants cannot be revoked.
    function setBoss(address boss) external {
        Workspace storage s = spaces[msg.sender];
        if (boss == address(0)) revert ZeroAddress();
        if (boss == msg.sender || boss == s.auditor || s.workers[boss].registered) revert RoleConflict();
        if (defaultOwner[s.boss] == msg.sender) delete defaultOwner[s.boss];
        s.boss = boss;
        if (defaultOwner[boss] == address(0)) defaultOwner[boss] = msg.sender;
        if (FHE.isInitialized(s.spent)) FHE.allow(s.spent, boss);
        if (FHE.isInitialized(s.budget)) FHE.allow(s.budget, boss);
        emit BossSet(msg.sender, boss);
    }

    /// @notice Register a distinct worker in the caller's workspace.
    function addWorker(address worker, string calldata role) external {
        Workspace storage s = spaces[msg.sender];
        if (worker == address(0)) revert ZeroAddress();
        Worker storage w = s.workers[worker];
        if (w.registered || worker == msg.sender || worker == s.boss || worker == s.auditor) revert RoleConflict();
        w.registered = true;
        w.active = true;
        w.role = role;
        s.roster.push(worker);
        emit WorkerAdded(msg.sender, worker, role);
    }

    function setWorkerActive(address worker, bool active) external {
        Worker storage w = spaces[msg.sender].workers[worker];
        if (!w.registered) revert UnknownWorker();
        w.active = active;
        emit WorkerActiveSet(msg.sender, worker, active);
    }

    /// @notice A zero auditor stops future grants. A new auditor sees the current total.
    function setAuditor(address auditor) external {
        Workspace storage s = spaces[msg.sender];
        if (auditor != address(0)) {
            if (auditor == msg.sender || auditor == s.boss || s.workers[auditor].registered) revert RoleConflict();
            if (FHE.isInitialized(s.spent)) FHE.allow(s.spent, auditor);
        }
        s.auditor = auditor;
        emit AuditorSet(msg.sender, auditor);
    }

    function _grant(euint64 value, address reader, address boss) private {
        FHE.allowThis(value);
        FHE.allow(value, reader);
        if (boss != address(0)) FHE.allow(value, boss);
    }

    function _cap(externalEuint64 input, bytes calldata proof) private returns (euint64 value) {
        if (proof.length == 0) revert MissingProof();
        // Keep independent ACLs even if an encrypted input is reused.
        value = FHE.add(FHE.fromExternal(input, proof), uint64(0));
        _grant(value, msg.sender, spaces[msg.sender].boss);
    }

    /// @notice Set a cumulative spending limit without resetting past spending.
    function setBudgetCap(externalEuint64 encCap, bytes calldata inputProof) external {
        spaces[msg.sender].budget = _cap(encCap, inputProof);
        emit BudgetCapSet(msg.sender);
    }

    /// @notice An unset limit is treated as zero.
    function setWorkerCap(address worker, externalEuint64 encCap, bytes calldata inputProof) external {
        Worker storage w = spaces[msg.sender].workers[worker];
        if (!w.registered) revert UnknownWorker();
        w.cap = _cap(encCap, inputProof);
        emit WorkerCapSet(msg.sender, worker);
    }

    /// @notice Use the first assigned workspace. Shared agents should call postTaskFor.
    function postTask(address worker, string calldata description) external returns (uint256) {
        return postTaskFor(defaultOwner[msg.sender], worker, description);
    }

    /// @notice Explicit owner selection prevents a third party from redirecting shared agents.
    function postTaskFor(address owner, address worker, string calldata description) public returns (uint256 taskId) {
        Workspace storage s = spaces[owner];
        if (msg.sender != s.boss) revert NotBoss();
        if (!s.workers[worker].registered) revert UnknownWorker();
        if (!s.workers[worker].active) revert InactiveWorker();
        taskId = ++taskCount;
        tasks[taskId] = Task(owner, msg.sender, worker, Status.Posted, description);
        emit TaskPosted(taskId, owner, worker, msg.sender, description);
    }

    function _task(uint256 id) private view returns (Task storage t) {
        t = tasks[id];
        if (t.owner == address(0)) revert UnknownTask();
    }

    function getTask(uint256 taskId) external view returns (Task memory) { return _task(taskId); }

    /// @notice Only the assigned worker may attest completion.
    function completeTask(uint256 taskId) external {
        Task storage t = _task(taskId);
        if (msg.sender != t.worker) revert NotWorker();
        if (t.status != Status.Posted) revert WrongStatus();
        t.status = Status.Completed;
        emit TaskCompleted(taskId, msg.sender);
    }

    function _within(euint64 accrued, euint64 amount, euint64 cap) private returns (ebool) {
        euint64 next = FHE.add(accrued, amount);
        // FHE integers wrap. Reject overflow without disclosing the comparison.
        return FHE.and(FHE.ge(next, accrued), FHE.le(next, cap));
    }

    /// @notice Process a completed task once, including zero-value settlements.
    /// @dev A revert on an encrypted decision would disclose it. Select zero in ciphertext
    /// and record only what the token moved, including zero for insufficient funds.
    function payTask(uint256 taskId, externalEuint64 encAmount, bytes calldata inputProof) external {
        if (paying) revert ReentrantPayment();
        Task storage t = _task(taskId);
        Workspace storage s = spaces[t.owner];
        if (msg.sender != t.boss || msg.sender != s.boss) revert NotBoss();
        if (t.status != Status.Completed) revert WrongStatus();
        if (inputProof.length == 0) revert MissingProof();
        paying = true;
        t.status = Status.Paid;
        Worker storage w = s.workers[t.worker];
        euint64 amt = FHE.fromExternal(encAmount, inputProof);
        ebool ok = FHE.and(_within(s.spent, amt, s.budget), _within(w.earned, amt, w.cap));
        euint64 allowed = FHE.select(ok, amt, FHE.asEuint64(0));
        FHE.allowTransient(allowed, address(token));
        euint64 moved = token.confidentialTransferFrom(msg.sender, t.worker, allowed);
        w.last = moved;
        // Identical FHE operations can share a handle and therefore all ACL grants.
        // Keep income, token balance and total on separate computation paths.
        w.earned = FHE.add(FHE.add(w.earned, moved), uint64(0));
        s.spent = FHE.add(moved, s.spent);
        _grant(w.last, t.worker, msg.sender);
        _grant(w.earned, t.worker, msg.sender);
        _grant(s.spent, t.owner, msg.sender);
        if (s.auditor != address(0)) FHE.allow(s.spent, s.auditor);
        ++paymentCount[t.owner];
        paying = false;
        emit PaymentProcessed(taskId, t.owner, t.worker);
    }

    function getTotalSpent(address owner) external view returns (euint64) { return spaces[owner].spent; }
    function getEarned(address owner, address worker) external view returns (euint64) { return spaces[owner].workers[worker].earned; }
    function getLastPayment(address owner, address worker) external view returns (euint64) { return spaces[owner].workers[worker].last; }
    function getBudgetCap(address owner) external view returns (euint64) { return spaces[owner].budget; }
    function getWorkerCap(address owner, address worker) external view returns (euint64) { return spaces[owner].workers[worker].cap; }
}

