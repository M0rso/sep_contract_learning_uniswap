const hre = require("hardhat");

const QUOTER_V2 = "0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3";
const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
const LINK = "0x779877A7B0D9E8603169DdbD7836e478b4624789";

const QUOTER_ABI = [
  "function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) external returns (uint256 amountOut,uint160,uint32,uint256)"
];

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)"
];

async function main() {
  const twohopAddr = process.env.TWOHOP;
  if(!twohopAddr) throw new Error("missing TWOHOP");

  const feeAB = parseInt(process.env.FEE_AB || "500", 10);
  const feeBC = parseInt(process.env.FEE_BC || "3000", 10); // 以 find_pools 输出为准

  const amountInStr = process.env.AMOUNT_IN_WETH || "0.0001";
  const slippageBps = BigInt(process.env.SLIPPAGE_BPS || "500");

  const [me] = await hre.ethers.getSigners();
  const quoter = new hre.ethers.Contract(QUOTER_V2, QUOTER_ABI, me);

  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);
  const link = new hre.ethers.Contract(LINK, ERC20_ABI, me);
  const weth  = new hre.ethers.Contract(WETH, ERC20_ABI, me);

  const usdcDec = await usdc.decimals();
  const linkDec = await link.decimals();

  const amountInA = hre.ethers.parseEther(amountInStr);

  console.log("me =", me.address);
  console.log("twohop =", twohopAddr);
  console.log("A=WETH  B=USDC  C=LINK");
  console.log("feeAB =", feeAB, "feeBC =", feeBC);
  console.log("amountIn(WETH) =", amountInStr);

  // quote hop1: WETH -> USDC
  const q1 = await quoter.quoteExactInputSingle.staticCall({
    tokenIn: WETH, tokenOut: USDC, amountIn: amountInA, fee: feeAB, sqrtPriceLimitX96: 0
  });
  const outB_quote = BigInt(q1[0].toString());
  const minOutB = outB_quote * (10000n - slippageBps) / 10000n;

  // quote hop2: USDC -> LINK (amountIn = outB_quote)
  const q2 = await quoter.quoteExactInputSingle.staticCall({
    tokenIn: USDC, tokenOut: LINK, amountIn: outB_quote, fee: feeBC, sqrtPriceLimitX96: 0
  });
  const outC_quote = BigInt(q2[0].toString());
  const minOutC = outC_quote * (10000n - slippageBps) / 10000n;

  console.log("quote hop1 USDC =", hre.ethers.formatUnits(outB_quote, usdcDec));
  console.log("min   hop1 USDC =", hre.ethers.formatUnits(minOutB, usdcDec));
  console.log("quote hop2 LINK =", hre.ethers.formatUnits(outC_quote, linkDec));
  console.log("min   hop2 LINK =", hre.ethers.formatUnits(minOutC, linkDec));

  const bW0 = await weth.balanceOf(twohopAddr);
  const bU0 = await usdc.balanceOf(twohopAddr);
  const bL0 = await link.balanceOf(twohopAddr);

  const twohop = await hre.ethers.getContractAt("AtomicTwoHop", twohopAddr);

  const tx = await twohop.swapAtoBtoC(
    WETH, USDC, LINK,
    feeAB, feeBC,
    amountInA,
    minOutB,
    minOutC
  );

  console.log("swap tx:", tx.hash);
  const rcpt = await tx.wait();
  console.log("status =", rcpt.status, "block =", rcpt.blockNumber);

  const bW1 = await weth.balanceOf(twohopAddr);
  const bU1 = await usdc.balanceOf(twohopAddr);
  const bL1 = await link.balanceOf(twohopAddr);

  console.log("twohop WETH:", hre.ethers.formatEther(bW0), "->", hre.ethers.formatEther(bW1));
  console.log("twohop USDC:", hre.ethers.formatUnits(bU0, usdcDec), "->", hre.ethers.formatUnits(bU1, usdcDec));
  console.log("twohop LINK:", hre.ethers.formatUnits(bL0, linkDec), "->", hre.ethers.formatUnits(bL1, linkDec));
}

main().catch((e)=>{ console.error(e); process.exitCode=1; });
