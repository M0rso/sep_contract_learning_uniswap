const hre = require("hardhat");

async function main() {
  const [me] = await hre.ethers.getSigners();
  console.log("deployer =", me.address);

  const C = await hre.ethers.getContractFactory("AtomicTwoSwaps");
  const c = await C.deploy();
  await c.waitForDeployment();

  console.log("AtomicTwoSwaps =", await c.getAddress());
}

main().catch((e)=>{ console.error(e); process.exitCode=1; });
