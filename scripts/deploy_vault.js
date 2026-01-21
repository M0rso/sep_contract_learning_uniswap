const hre = require("hardhat");

async function main() {
  const [me] = await hre.ethers.getSigners();
  console.log("deployer =", me.address);

  const Vault = await hre.ethers.getContractFactory("SwapVault");
  const v = await Vault.deploy();
  await v.waitForDeployment();

  const addr = await v.getAddress();
  console.log("SwapVault =", addr);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
