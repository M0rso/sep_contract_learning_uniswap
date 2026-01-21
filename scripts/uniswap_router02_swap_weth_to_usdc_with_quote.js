const hre = require("hardhat");

const ROUTER02  = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
const QUOTER_V2 = "0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3";

const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
const FEE  = 500;

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)",
];

const QUOTER_V2_ABI = [
  "function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) external returns (uint256 amountOut,uint160,uint32,uint256)"
];

const ROUTER02_ABI = [
  "function exactInputSingle(tuple(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96)) payable returns (uint256 amountOut)"
];

async function main() {
  const [me] = await hre.ethers.getSigners();

  const amountInStr = process.env.AMOUNT_IN_WETH || "0.0001";
  const slippageBps = BigInt(process.env.SLIPPAGE_BPS || "200"); // 2%
  const amountIn = hre.ethers.parseEther(amountInStr);

  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);
  const quoter = new hre.ethers.Contract(QUOTER_V2, QUOTER_V2_ABI, me);
  const router = new hre.ethers.Contract(ROUTER02, ROUTER02_ABI, me);

  const usdcDec = await usdc.decimals();
  const bw = await weth.balanceOf(me.address);
  if (bw < amountIn) throw new Error("Insufficient WETH");

  // quote (staticCall)
  const q = await quoter.quoteExactInputSingle.staticCall({
    tokenIn: WETH,
    tokenOut: USDC,
    amountIn,
    fee: FEE,
    sqrtPriceLimitX96: 0
  });

  const amountOutQuote = BigInt(q[0].toString());
  const amountOutMin = amountOutQuote * (10000n - slippageBps) / 10000n;

  console.log("me =", me.address);
  console.log("amountIn(WETH) =", amountInStr);
  console.log("quoteOut(USDC) =", hre.ethers.formatUnits(amountOutQuote, usdcDec));
  console.log("minOut  (USDC) =", hre.ethers.formatUnits(amountOutMin, usdcDec), `(slippage ${slippageBps} bps)`);

  // ensure approve
  const allow = await weth.allowance(me.address, ROUTER02);
  if (allow < amountIn) {
    const txA = await weth.approve(ROUTER02, hre.ethers.MaxUint256);
    console.log("approve tx:", txA.hash);
    await txA.wait();
  }

  const params = {
    tokenIn: WETH,
    tokenOut: USDC,
    fee: FEE,
    recipient: me.address,
    deadline: Math.floor(Date.now() / 1000) + 600,
    amountIn,
    amountOutMinimum: amountOutMin,
    sqrtPriceLimitX96: 0
  };

  // staticCall to router (防止再 revert)
  const out = await router.exactInputSingle.staticCall(params);
  console.log("router staticCall out(raw) =", out.toString());

  const bW0 = await weth.balanceOf(me.address);
  const bU0 = await usdc.balanceOf(me.address);

  const tx = await router.exactInputSingle(params);
  console.log("swap tx:", tx.hash);
  const rcpt = await tx.wait();
  console.log("status =", rcpt.status, "logs =", rcpt.logs.length, "block =", rcpt.blockNumber);

  const bW1 = await weth.balanceOf(me.address);
  const bU1 = await usdc.balanceOf(me.address);

  console.log("WETH:", hre.ethers.formatEther(bW0), "->", hre.ethers.formatEther(bW1));
  console.log("USDC:", hre.ethers.formatUnits(bU0, usdcDec), "->", hre.ethers.formatUnits(bU1, usdcDec));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
