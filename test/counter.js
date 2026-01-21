const { expect } = require("chai");

describe("Counter", function () {
  it("should increment", async function () {
    const Counter = await ethers.getContractFactory("Counter");
    const c = await Counter.deploy(1);
    await c.waitForDeployment();

    expect(await c.count()).to.equal(1n);
    await c.inc();
    expect(await c.count()).to.equal(2n);
  });
});
