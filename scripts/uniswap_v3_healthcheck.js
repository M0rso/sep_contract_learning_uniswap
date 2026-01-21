const hre = require("hardhat");

const ROUTER02 = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
const QUOTER_V2 = "0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3";

const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
const FEE = 500;

const ERC20_ABI = [
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
];

// 注意：QuoterV2 是 non-view，会 revert 返回 quote 信息，所以要用 callStatic / staticCall
const QUOTER_V2_ABI = [
  "function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) external returns (uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)"
];

async function main() {
  const [me] = await hre.ethers.getSigners();
  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);
  const quoter = new hre.ethers.Contract(QUOTER_V2, QUOTER_V2_ABI, me);

  const amountInStr = process.env.AMOUNT_IN_WETH || "0.0001";
  const amountIn = hre.ethers.parseEther(amountInStr);

  const bw = await weth.balanceOf(me.address);
  const bu = await usdc.balanceOf(me.address);
  const allow = await weth.allowance(me.address, ROUTER02);
  const usdcDec = await usdc.decimals();

  console.log("me =", me.address);
  console.log("amountIn(WETH) =", amountInStr);
  console.log("WETH balance =", hre.ethers.formatEther(bw));
  console.log("USDC balance =", hre.ethers.formatUnits(bu, usdcDec));
  console.log("allowance(WETH->router02) =", hre.ethers.formatEther(allow));

  // ethers v6：用 staticCall，不要依赖命名字段，直接用索引
  const q = await quoter.quoteExactInputSingle.staticCall({
    tokenIn: WETH,
    tokenOut: USDC,
    amountIn,
    fee: FEE,
    sqrtPriceLimitX96: 0
  });

  const amountOut = q[0]; // 第一个返回值
  const gasEstimate = q[3];

  console.log("quote amountOut(raw) =", amountOut.toString());
  console.log("quote amountOut(USDC) =", hre.ethers.formatUnits(amountOut, usdcDec));
  console.log("gasEstimate =", gasEstimate.toString());
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
