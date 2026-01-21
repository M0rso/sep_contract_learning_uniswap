const hre = require("hardhat");

async function main() {
  const Counter = await hre.ethers.getContractFactory("Counter");
  const c = await Counter.deploy(123);
  await c.waitForDeployment();

  console.log("Counter deployed to:", await c.getAddress());
  console.log("count =", (await c.count()).toString());
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
