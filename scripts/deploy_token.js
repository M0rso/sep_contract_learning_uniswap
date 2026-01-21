const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const MyToken = await hre.ethers.getContractFactory("MyToken");
  const token = await MyToken.deploy();
  await token.waitForDeployment();

  const addr = await token.getAddress();
  console.log("MyToken deployed to:", addr);

  const bal = await token.balanceOf(deployer.address);
  console.log("Deployer balance (raw):", bal.toString());
  console.log("Deployer balance (MTK):", hre.ethers.formatUnits(bal, 18));
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
