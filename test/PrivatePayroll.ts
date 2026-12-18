import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';

void describe('PrivatePayroll', async function () {
  const connection = await network.create();
  const { fhevm, viem } = connection;
  const [employer, bob, carol] = await viem.getWalletClients();

  async function encryptSalary(value: number, contractAddress: `0x${string}`, userAddress: `0x${string}`) {
    return fhevm.helpers.encryptUint32({ value, contractAddress, userAddress });
  }

  void it('sets the deployer as employer', async function () {
    const payroll = await viem.deployContract('PrivatePayroll');

    assert.equal(
      (await payroll.read.employer()).toLowerCase(),
      employer.account.address.toLowerCase(),
    );
  });

  void it('lets an employee decrypt their own salary', async function () {
    const payroll = await viem.deployContract('PrivatePayroll');
    const enc = await encryptSalary(3000, payroll.address, employer.account.address);

    await payroll.write.addEmployee([bob.account.address, enc.externalEuint32, enc.inputProof]);

    const bobSalary = await fhevm.helpers.decryptUint32({
      euint32: await payroll.read.getSalary([bob.account.address]),
      contractAddress: payroll.address,
      userAddress: bob.account.address,
    });
    assert.equal(bobSalary, 3000);
    assert.equal(await payroll.read.isEmployee([bob.account.address]), true);
  });

  void it('lets the employer decrypt the total payroll', async function () {
    const payroll = await viem.deployContract('PrivatePayroll');
    const encBob = await encryptSalary(3000, payroll.address, employer.account.address);
    const encCarol = await encryptSalary(4500, payroll.address, employer.account.address);

    await payroll.write.addEmployee([bob.account.address, encBob.externalEuint32, encBob.inputProof]);
    await payroll.write.addEmployee([carol.account.address, encCarol.externalEuint32, encCarol.inputProof]);

    const total = await fhevm.helpers.decryptUint32({
      euint32: await payroll.read.getTotalPayroll(),
      contractAddress: payroll.address,
      userAddress: employer.account.address,
    });
    assert.equal(total, 7500);
  });

  void it('rejects a non-employer adding an employee', async function () {
    const payroll = await viem.deployContract('PrivatePayroll');
    const enc = await encryptSalary(1000, payroll.address, bob.account.address);

    await assert.rejects(async () => {
      await payroll.write.addEmployee(
        [carol.account.address, enc.externalEuint32, enc.inputProof],
        { account: bob.account },
      );
    });
  });

  void it('rejects adding the same employee twice', async function () {
    const payroll = await viem.deployContract('PrivatePayroll');
    const enc = await encryptSalary(3000, payroll.address, employer.account.address);

    await payroll.write.addEmployee([bob.account.address, enc.externalEuint32, enc.inputProof]);

    await assert.rejects(async () => {
      await payroll.write.addEmployee([bob.account.address, enc.externalEuint32, enc.inputProof]);
    });
  });
});