const hre = require("hardhat");

const ROUTER = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
const WETH   = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC   = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function decimals() view returns (uint8)",
];

async function main() {
  const [me] = await hre.ethers.getSigners();
  const ethBal = await hre.ethers.provider.getBalance(me.address);

  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);

  const wethBal = await weth.balanceOf(me.address);
  const usdcBal = await usdc.balanceOf(me.address);
  const usdcDec = await usdc.decimals();
  const allow   = await weth.allowance(me.address, ROUTER);

  console.log("me        =", me.address);
  console.log("ETH       =", hre.ethers.formatEther(ethBal));
  console.log("WETH      =", hre.ethers.formatEther(wethBal));
  console.log("USDC      =", hre.ethers.formatUnits(usdcBal, usdcDec));
  console.log("allow(WETH->router) =", hre.ethers.formatEther(allow));
}

main().catch((e)=>{console.error(e); process.exitCode=1;});
