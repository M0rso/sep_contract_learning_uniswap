const hre = require("hardhat");

const ADDR = {
  router02: "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E",
  quoterV2: "0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3",
  factoryV3:"0x0227628f3F023bb0B980b67D528571c95c6DaC1c",
  WETH9:   "0xfff9976782d46cc05630d1f6ebab18b2324d6b14",
  USDC:    "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238",
};

const ERC20_ABI = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
];

const FACTORY_ABI = [
  "function getPool(address tokenA,address tokenB,uint24 fee) external view returns (address pool)"
];

const POOL_ABI = [
  "function fee() view returns (uint24)",
  "function liquidity() view returns (uint128)",
  "function token0() view returns (address)",
  "function token1() view returns (address)",
  "function slot0() view returns (uint160 sqrtPriceX96,int24 tick,uint16,uint16,uint16,uint8,bool)"
];

const QUOTER_V2_ABI = [
  "function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) external returns (uint256 amountOut,uint160,uint32,uint256)"
];

async function main() {
  const [me] = await hre.ethers.getSigners();
  console.log("me =", me.address);
  console.log("chainId =", (await hre.ethers.provider.getNetwork()).chainId);

  const weth = await hre.ethers.getContractAt(ERC20_ABI, ADDR.WETH9);
  const usdc = await hre.ethers.getContractAt(ERC20_ABI, ADDR.USDC);

  const bw = await weth.balanceOf(me.address);
  const bu = await usdc.balanceOf(me.address);
  const aw = await weth.allowance(me.address, ADDR.router02);

  console.log("WETH balance =", hre.ethers.formatUnits(bw, 18));
  console.log("USDC balance =", hre.ethers.formatUnits(bu, 6));
  console.log("WETH allowance to router02 =", hre.ethers.formatUnits(aw, 18));

  const factory = await hre.ethers.getContractAt(FACTORY_ABI, ADDR.factoryV3);

  for (const fee of [500, 3000, 10000]) {
    const poolAddr = await factory.getPool(ADDR.USDC, ADDR.WETH9, fee);
    console.log(`pool(USDC,WETH, fee=${fee}) =`, poolAddr);
    if (poolAddr !== hre.ethers.ZeroAddress) {
      const pool = await hre.ethers.getContractAt(POOL_ABI, poolAddr);
      const realFee = await pool.fee();
      const liq = await pool.liquidity();
      const [sqrtP, tick] = await pool.slot0();
      console.log("  real fee =", realFee.toString(), "liquidity =", liq.toString(), "tick =", tick.toString(), "sqrtP =", sqrtP.toString());
    }
  }

  // quote: 用 fee=500 先试（如果池子是别的 fee，你改下面 fee 即可）
  const fee = 500;
  const poolAddr = await factory.getPool(ADDR.USDC, ADDR.WETH9, fee);
  if (poolAddr === hre.ethers.ZeroAddress) {
    console.log("No pool for fee=500, stop.");
    return;
  }

  const quoter = await hre.ethers.getContractAt(QUOTER_V2_ABI, ADDR.quoterV2);

  const amountIn = hre.ethers.parseUnits(process.env.AMOUNT_IN_WETH || "0.0001", 18);

  try {
    const r = await quoter.quoteExactInputSingle({
      tokenIn: ADDR.WETH9,
      tokenOut: ADDR.USDC,
      amountIn,
      fee,
      sqrtPriceLimitX96: 0
    });
    console.log("quote amountOut(USDC) =", hre.ethers.formatUnits(r.amountOut, 6));
  } catch (e) {
    console.log("quote failed:", e.shortMessage || e.message);
  }
}

main().catch((e)=>{console.error(e); process.exitCode=1;});
