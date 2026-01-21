const hre = require("hardhat");

const ROUTER02 = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";

const ERC20 = [
  "function approve(address,uint256) returns (bool)",
  "function balanceOf(address) view returns (uint256)"
];

async function main() {
  const twohopAddr = process.env.TWOHOP;
  if(!twohopAddr) throw new Error("missing TWOHOP");

  const [me] = await hre.ethers.getSigners();
  const weth = new hre.ethers.Contract(WETH, ERC20, me);
  const twohop = await hre.ethers.getContractAt("AtomicTwoHop", twohopAddr);

  const depStr = process.env.DEPOSIT_WETH || "0.0002";
  const dep = hre.ethers.parseEther(depStr);

  console.log("me =", me.address);
  console.log("twohop =", twohopAddr);
  console.log("deposit WETH =", depStr);

  // 允许合约拉走你的 WETH
  const txA = await weth.approve(twohopAddr, hre.ethers.MaxUint256);
  console.log("approve TWOHOP tx:", txA.hash);
  await txA.wait();

  // 存入合约
  const txD = await twohop.deposit(WETH, dep);
  console.log("deposit tx:", txD.hash);
  await txD.wait();

  // 合约自己授权 Router02：必须授权 tokenA 和 tokenB
  const tx1 = await twohop.approveToken(WETH, ROUTER02, hre.ethers.MaxUint256);
  console.log("twohop approve WETH->router tx:", tx1.hash);
  await tx1.wait();

  const tx2 = await twohop.approveToken(USDC, ROUTER02, hre.ethers.MaxUint256);
  console.log("twohop approve USDC->router tx:", tx2.hash);
  await tx2.wait();

  const b = await weth.balanceOf(twohopAddr);
  console.log("WETH(twohop) =", hre.ethers.formatEther(b));
}

main().catch((e)=>{ console.error(e); process.exitCode=1; });
