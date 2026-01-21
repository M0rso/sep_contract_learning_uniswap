const hre = require("hardhat");

const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const ERC20 = [
  "function approve(address,uint256) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
];

async function main() {
  const atomicAddr = process.env.ATOMIC;
  if (!atomicAddr) throw new Error("missing ATOMIC env");

  const [me] = await hre.ethers.getSigners();
  const weth = new hre.ethers.Contract(WETH, ERC20, me);
  const atomic = await hre.ethers.getContractAt("AtomicTwoSwaps", atomicAddr);

  const amountStr = process.env.DEPOSIT_WETH || "0.0002";
  const amount = hre.ethers.parseEther(amountStr);

  console.log("me =", me.address);
  console.log("atomic =", atomicAddr);
  console.log("deposit WETH =", amountStr);

  // 允许合约拉走你的 WETH
  const txA = await weth.approve(atomicAddr, hre.ethers.MaxUint256);
  console.log("approve atomic tx:", txA.hash);
  await txA.wait();

  // 存入合约
  const txD = await atomic.depositWETH(amount);
  console.log("deposit tx:", txD.hash);
  await txD.wait();

  // 合约自己 approve Router02（关键）
  const txR = await atomic.approveRouter();
  console.log("atomic approveRouter tx:", txR.hash);
  await txR.wait();

  const b = await weth.balanceOf(atomicAddr);
  console.log("WETH(atomic) =", hre.ethers.formatEther(b));
}

main().catch((e)=>{ console.error(e); process.exitCode=1; });
