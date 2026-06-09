// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Long-term lease with periodic rent. Lessee pays each period; lessor can terminate on missed payment.
contract ArcLease {
    enum Status { Offered, Active, Ended }
    struct Lease { address lessor; address lessee; string asset; uint256 rentPerPeriod; uint256 period; uint256 periodsPaid; uint256 totalPeriods; uint256 lastPaid; Status status; uint256 createdAt; }
    Lease[] public leases;
    mapping(address => uint256[]) public asLessor;
    mapping(address => uint256[]) public asLessee;
    event LeaseCreated(uint256 indexed id, address lessor, string asset, uint256 rent);
    event LeaseStarted(uint256 indexed id, address lessee);
    event RentPaid(uint256 indexed id, uint256 periodsPaid);
    event LeaseEnded(uint256 indexed id);
    function create(string calldata asset, uint256 rentPerPeriod, uint256 periodDays, uint256 totalPeriods) external {
        require(rentPerPeriod > 0 && totalPeriods > 0, "Invalid");
        leases.push(Lease(msg.sender, address(0), asset, rentPerPeriod, periodDays*1 days, 0, totalPeriods, 0, Status.Offered, block.timestamp));
        asLessor[msg.sender].push(leases.length-1);
        emit LeaseCreated(leases.length-1, msg.sender, asset, rentPerPeriod);
    }
    function startLease(uint256 id) external payable {
        Lease storage l = leases[id];
        require(l.status == Status.Offered && msg.value == l.rentPerPeriod, "Pay first rent");
        l.lessee = msg.sender; l.status = Status.Active; l.periodsPaid = 1; l.lastPaid = block.timestamp;
        asLessee[msg.sender].push(id);
        (bool ok,) = payable(l.lessor).call{value: msg.value}(""); require(ok,"f");
        emit LeaseStarted(id, msg.sender);
    }
    function payRent(uint256 id) external payable {
        Lease storage l = leases[id];
        require(l.status == Status.Active && msg.sender == l.lessee && msg.value == l.rentPerPeriod, "Cannot pay");
        require(l.periodsPaid < l.totalPeriods, "Lease complete");
        l.periodsPaid++; l.lastPaid = block.timestamp;
        if (l.periodsPaid >= l.totalPeriods) l.status = Status.Ended;
        (bool ok,) = payable(l.lessor).call{value: msg.value}(""); require(ok,"f");
        emit RentPaid(id, l.periodsPaid);
    }
    function terminate(uint256 id) external {
        Lease storage l = leases[id];
        require((msg.sender == l.lessor || msg.sender == l.lessee) && l.status == Status.Active, "Cannot terminate");
        l.status = Status.Ended;
        emit LeaseEnded(id);
    }
    function getLease(uint256 id) external view returns (Lease memory) { return leases[id]; }
    function getAsLessor(address u) external view returns (uint256[] memory) { return asLessor[u]; }
    function getAsLessee(address u) external view returns (uint256[] memory) { return asLessee[u]; }
    function totalLeases() external view returns (uint256) { return leases.length; }
}