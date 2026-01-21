const hre = require("hardhat");

const ROUTER02 = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";

async function main(){
  const vaultAddr = process.env.VAULT;
  if(!vaultAddr) throw new Error("missing VAULT env");

  const [me] = await hre.ethers.getSigners();
  const vault = await hre.ethers.getContractAt("SwapVault", vaultAddr);

  console.log("me =", me.address);
  console.log("vault =", vaultAddr);
  const tx = await vault.approveToken(WETH, ROUTER02, hre.ethers.MaxUint256);
  console.log("approve router02 tx:", tx.hash);
  await tx.wait();
  console.log("done");
}

main().catch((e)=>{ console.error(e); process.exitCode=1; });
