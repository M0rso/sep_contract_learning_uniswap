const hre = require("hardhat");

const FACTORY = "0x0227628f3F023bb0B980b67D528571c95c6DaC1c"; // UniswapV3Factory (Sepolia)
const FEES = [500, 3000, 10000];

const FACTORY_ABI = [
  "function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address)"
];
const POOL_ABI = [
  "function liquidity() external view returns (uint128)",
  "function token0() external view returns (address)",
  "function token1() external view returns (address)"
];

async function checkPair(name, tokenA, tokenB) {
  const [me] = await hre.ethers.getSigners();
  const fac = new hre.ethers.Contract(FACTORY, FACTORY_ABI, me);

  console.log("\n===", name, "===");
  console.log("tokenA =", tokenA);
  console.log("tokenB =", tokenB);

  for (const fee of FEES) {
    const pool = await fac.getPool(tokenA, tokenB, fee);
    if (pool === hre.ethers.ZeroAddress) {
      console.log("fee", fee, "pool = 0x0");
      continue;
    }
    const p = new hre.ethers.Contract(pool, POOL_ABI, me);
    const liq = await p.liquidity();
    console.log("fee", fee, "pool =", pool, "liquidity =", liq.toString());
  }
}

async function main() {
  const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
  const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
  const LINK = "0x779877A7B0D9E8603169DdbD7836e478b4624789";

  await checkPair("A->B: WETH / USDC", WETH, USDC);
  await checkPair("B->C: USDC / LINK", USDC, LINK);
}

main().catch((e)=>{ console.error(e); process.exitCode=1; });
