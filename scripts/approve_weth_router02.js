const hre = require("hardhat");

const WETH9 = "0xfff9976782d46cc05630d1f6ebab18b2324d6b14";
const ROUTER02 = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";

const ERC20_ABI = [
  "function allowance(address,address) view returns (uint256)",
  "function approve(address spender,uint256 value) returns (bool)",
];

async function main() {
  const [me] = await hre.ethers.getSigners();
  const weth = await hre.ethers.getContractAt(ERC20_ABI, WETH9);

  const cur = await weth.allowance(me.address, ROUTER02);
  console.log("current allowance =", cur.toString());

  const tx = await weth.approve(ROUTER02, hre.ethers.MaxUint256);
  console.log("approve tx =", tx.hash);
  await tx.wait();
  console.log("approved.");
}

main().catch((e)=>{console.error(e); process.exitCode=1;});
