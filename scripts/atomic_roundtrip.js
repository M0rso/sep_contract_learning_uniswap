const hre = require("hardhat");

const QUOTER_V2 = "0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3";
const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
const FEE  = 500;

const QUOTER_ABI = [
  "function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) external returns (uint256 amountOut,uint160,uint32,uint256)"
];
const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
];

async function main() {
  const atomicAddr = process.env.ATOMIC;
  if (!atomicAddr) throw new Error("missing ATOMIC env");

  const [me] = await hre.ethers.getSigners();
  const quoter = new hre.ethers.Contract(QUOTER_V2, QUOTER_ABI, me);
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);
  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);

  const usdcDec = await usdc.decimals();

  const amountInStr = process.env.AMOUNT_IN_WETH || "0.0001";
  const slippageBps = BigInt(process.env.SLIPPAGE_BPS || "500"); // 5%
  const amountInWeth = hre.ethers.parseEther(amountInStr);

  console.log("me =", me.address);
  console.log("atomic =", atomicAddr);
  console.log("amountIn(WETH) =", amountInStr);

  // quote1: WETH -> USDC
  const q1 = await quoter.quoteExactInputSingle.staticCall({
    tokenIn: WETH, tokenOut: USDC, amountIn: amountInWeth, fee: FEE, sqrtPriceLimitX96: 0
  });
  const usdcOutQuote = BigInt(q1[0].toString());
  const minUsdcOut = usdcOutQuote * (10000n - slippageBps) / 10000n;

  // quote2: USDC -> WETH（用 quote1 的输出作为输入）
  const q2 = await quoter.quoteExactInputSingle.staticCall({
    tokenIn: USDC, tokenOut: WETH, amountIn: usdcOutQuote, fee: FEE, sqrtPriceLimitX96: 0
  });
  const wethOutQuote = BigInt(q2[0].toString());
  const minWethOut = wethOutQuote * (10000n - slippageBps) / 10000n;

  console.log("quote1 USDC =", hre.ethers.formatUnits(usdcOutQuote, usdcDec));
  console.log("min1   USDC =", hre.ethers.formatUnits(minUsdcOut, usdcDec));
  console.log("quote2 WETH =", hre.ethers.formatEther(wethOutQuote));
  console.log("min2   WETH =", hre.ethers.formatEther(minWethOut));

  const bW0 = await weth.balanceOf(atomicAddr);
  const bU0 = await usdc.balanceOf(atomicAddr);

  const atomic = await hre.ethers.getContractAt("AtomicTwoSwaps", atomicAddr);

  // 关键：这一笔 tx 里合约会做两次 swap
  const tx = await atomic.roundTripWethUsdcWeth(amountInWeth, minUsdcOut, minWethOut);
  console.log("roundTrip tx:", tx.hash);
  const rcpt = await tx.wait();
  console.log("status =", rcpt.status, "block =", rcpt.blockNumber);

  const bW1 = await weth.balanceOf(atomicAddr);
  const bU1 = await usdc.balanceOf(atomicAddr);

  console.log("atomic WETH:", hre.ethers.formatEther(bW0), "->", hre.ethers.formatEther(bW1));
  console.log("atomic USDC:", hre.ethers.formatUnits(bU0, usdcDec), "->", hre.ethers.formatUnits(bU1, usdcDec));
}

main().catch((e)=>{ console.error(e); process.exitCode=1; });
