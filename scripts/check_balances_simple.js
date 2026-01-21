const hre = require("hardhat");

const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";

const ERC20_ABI = [
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
];

async function main() {
  const [me] = await hre.ethers.getSigners();
  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);

  const wDec = await weth.decimals();
  const uDec = await usdc.decimals();

  const bw = await weth.balanceOf(me.address);
  const bu = await usdc.balanceOf(me.address);

  console.log("me =", me.address);
  console.log("WETH =", hre.ethers.formatUnits(bw, wDec));
  console.log("USDC =", hre.ethers.formatUnits(bu, uDec));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
