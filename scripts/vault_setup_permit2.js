const hre = require("hardhat");

async function main() {
  const vaultAddr = process.env.VAULT;
  if (!vaultAddr) throw new Error("missing VAULT env");

  const [me] = await hre.ethers.getSigners();
  const vault = await hre.ethers.getContractAt("SwapVault", vaultAddr);

  const now = Math.floor(Date.now() / 1000);
  const expiration = now + 3600 * 24 * 365; // 1 year

  console.log("me =", me.address);
  console.log("vault =", vaultAddr);
  console.log("permit2 expiration =", expiration);

  const tx = await vault.setupPermit2ForWETH(expiration);
  console.log("setup tx:", tx.hash);
  await tx.wait();
  console.log("done");
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
