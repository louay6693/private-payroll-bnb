// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title Private payroll with encrypted salaries
/// @notice The employer adds employees with encrypted salaries. Each employee can
/// decrypt only their own salary. The employer can decrypt every salary and the total.
contract PrivatePayroll is ZamaMultiChainConfig {
    address public immutable employer;

    mapping(address => euint32) private _salaries;
    mapping(address => bool) public isEmployee;
    euint32 private _totalPayroll;

    event EmployeeAdded(address indexed employee);

    error OnlyEmployer();
    error AlreadyEmployee();

    modifier onlyEmployer() {
        if (msg.sender != employer) revert OnlyEmployer();
        _;
    }

    constructor() {
        employer = msg.sender;
    }

    /// @notice Adds an employee with an encrypted salary.
    /// @param employee the employee wallet address
    /// @param encryptedSalary the encrypted salary
    /// @param inputProof the input proof
    function addEmployee(
        address employee,
        externalEuint32 encryptedSalary,
        bytes calldata inputProof
    ) external onlyEmployer {
        if (isEmployee[employee]) revert AlreadyEmployee();

        euint32 salary = FHE.fromExternal(encryptedSalary, inputProof);

        _salaries[employee] = salary;
        isEmployee[employee] = true;

        FHE.allowThis(salary);
        FHE.allow(salary, employee);
        FHE.allow(salary, employer);

        _totalPayroll = FHE.add(_totalPayroll, salary);
        FHE.allowThis(_totalPayroll);
        FHE.allow(_totalPayroll, employer);

        emit EmployeeAdded(employee);
    }

    /// @notice Returns the encrypted salary handle. Only allowed addresses can decrypt it.
    function getSalary(address employee) external view returns (euint32) {
        return _salaries[employee];
    }

    /// @notice Returns the encrypted total payroll handle. Only the employer can decrypt it.
    function getTotalPayroll() external view returns (euint32) {
        return _totalPayroll;
    }
}