const hre = require("hardhat");

const ROUTER02  = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
const QUOTER_V2 = "0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3";
const PERMIT2   = "0x000000000022D473030F116dDEE9F6B43aC78BA3";

const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
const FEE  = 500;

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)",
];

const PERMIT2_ABI = [
  "function allowance(address user,address token,address spender) view returns (uint160 amount,uint48 expiration,uint48 nonce)",
];

const QUOTER_V2_ABI = [
  "function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) external returns (uint256 amountOut,uint160,uint32,uint256)"
];

const ROUTER02_ABI = [
  "function exactInputSingle(tuple(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96)) payable returns (uint256 amountOut)"
];

async function main() {
  const [me] = await hre.ethers.getSigners();

  const amountInStr = process.env.AMOUNT_IN_WETH || "0.0001";
  const slippageBps = BigInt(process.env.SLIPPAGE_BPS || "500"); // default 5%
  const amountIn = hre.ethers.parseEther(amountInStr);

  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);
  const permit2 = new hre.ethers.Contract(PERMIT2, PERMIT2_ABI, me);
  const quoter = new hre.ethers.Contract(QUOTER_V2, QUOTER_V2_ABI, me);
  const router = new hre.ethers.Contract(ROUTER02, ROUTER02_ABI, me);

  const usususdcDec = await usdc.decimals();
  const bw = await weth.balanceOf(me.address);
  const bu = await usdc.balanceOf(me.address);

  console.log("me =", me.address);
  console.log("amountIn(WETH) =", amountInStr);
  console.log("WETH balance =", hre.ethers.formatEther(bw));
  console.log("USDC balance =", hre.ethers.formatUnits(bu, usususdcDec));

  if (bw < amountIn) throw new Error("Insufficient WETH");

  // 关键：检查 Permit2 两层授权是否已就绪
  const aErc20 = await weth.allowance(me.address, PERMIT2);
  const aP2 = await permit2.allowance(me.address, WETH, ROUTER02);
  console.log("ERC20 allowance(WETH->Permit2) =", aErc20.toString());
  console.log("Permit2 allowance(owner,WETH,router) =", aP2.amount.toString(), "exp", aP2.expiration.toString());

  if (aErc20 === 0n || aP2.amount === 0n) {
    throw new Error("Permit2 not set. Run: npx hardhat run scripts/permit2_setup_weth.js --network sepolia");
  }

  // quote
  const q = await quoter.quoteExactInputSingle.staticCall({
    tokenIn: WETH,
    tokenOut: USDC,
    amountIn,
    fee: FEE,
    sqrtPriceLimitX96: 0
  });

  const amountOutQuote = BigInt(q[0].toString());
  const amountOutMin = amountOutQuote * (10000n - slippageBps) / 10000n;

  console.log("quoteOut(USDC) =", hre.ethers.formatUnits(amountOutQuote, usususdcDec));
  console.log("minOut  (USDC) =", hre.ethers.formatUnits(amountOutMin, usususdcDec), `(slippage ${slippageBps} bps)`);

  const params = {
    tokenIn: WETH,
    tokenOut: USDC,
    fee: FEE,
    recipient: me.address,
    amountIn,
    amountOutMinimum: amountOutMin,
    sqrtPriceLimitX96: 0
  };

  // 先 staticCall（如果会 revert，这里能直接暴露）
  const outStatic = await router.exactInputSingle.staticCall(params);
  console.log("router staticCall out(USDC raw) =", outStatic.toString());

  const tx = await router.exactInputSingle(params);
  console.log("swap tx:", tx.hash);
  const rcpt = await tx.wait();
  console.log("status =", rcpt.status, "block =", rcpt.blockNumber);

  const bw2 = await weth.balanceOf(me.address);
  const bu2 = await usdc.balanceOf(me.address);

  console.log("WETH:", hre.ethers.formatEther(bw), "->", hre.ethers.formatEther(bw2));
  console.log("USDC:", hre.ethers.formatUnits(bu, usususdcDec), "->", hre.ethers.formatUnits(ususdcDec));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
