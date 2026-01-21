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
  "function decimals() view returns (uint8)"
];

async function main() {
  const vaultAddr = process.env.VAULT;
  if (!vaultAddr) throw new Error("missing VAULT env");

  const amountInStr = process.env.AMOUNT_IN_WETH || "0.0001";
  const slippageBps = BigInt(process.env.SLIPPAGE_BPS || "500"); // 5%
  const amountIn = hre.ethers.parseEther(amountInStr);

  const [me] = await hre.ethers.getSigners();
  const quoter = new hre.ethers.Contract(QUOTER_V2, QUOTER_ABI, me);
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);
  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);

  const usdcDec = await usdc.decimals();

  // quote
  const q = await quoter.quoteExactInputSingle.staticCall({
    tokenIn: WETH, tokenOut: USDC, amountIn, fee: FEE, sqrtPriceLimitX96: 0
  });
  const outQuote = BigInt(q[0].toString());
  const minOut = outQuote * (10000n - slippageBps) / 10000n;

  console.log("me =", me.address);
  console.log("vault =", vaultAddr);
  console.log("amountIn(WETH) =", amountInStr);
  console.log("quoteOut(USDC) =", hre.ethers.formatUnits(outQuote, usdcDec));
  console.log("minOut  (USDC) =", hre.ethers.formatUnits(minOut, usdcDec), `(slippage ${slippageBps} bps)`);

  const bW0 = await weth.balanceOf(vaultAddr);
  const bU0 = await usdc.balanceOf(vaultAddr);

  const vault = await hre.ethers.getContractAt("SwapVault", vaultAddr);
  const tx = await vault.swapWETHToUSDC(amountIn, minOut);
  console.log("swap tx:", tx.hash);
  const rcpt = await tx.wait();
  console.log("status =", rcpt.status, "block =", rcpt.blockNumber);

  const bW1 = await weth.balanceOf(vaultAddr);
  const bU1 = await usdc.balanceOf(vaultAddr);

  console.log("vault WETH:", hre.ethers.formatEther(bW0), "->", hre.ethers.formatEther(bW1));
  console.log("vault USDC:", hre.ethers.formatUnits(bU0, usdcDec), "->", hre.ethers.formatUnits(bU1, usdcDec));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
