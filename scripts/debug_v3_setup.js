const hre = require("hardhat");

const ADDR = {
  // 你现在用过的两个 router
  routerE592: "0xE592427A0AEce92De3Edee1F18E0157C05861564",
  router02:   "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E",

  factoryV3:  "0x0227628f3F023bb0B980b67D528571c95c6DaC1c",
  pool:       "0x3289680dD4d6C10bb19b899729cda5eEF58AEfF1",

  // 常见 Sepolia WETH / USDC（你也可以对照你工程里写的地址）
  WETH: "0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9",
  USDC: "0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8",
};

const ERC20_ABI = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
];

const POOL_ABI = [
  "function token0() view returns (address)",
  "function token1() view returns (address)",
  "function liquidity() view returns (uint128)",
  "function slot0() view returns (uint160 sqrtPriceX96,int24 tick,uint16,uint16,uint16,uint8,bool)",
];

async function main() {
  const [me] = await hre.ethers.getSigners();
  const p = hre.ethers.provider;

  console.log("me =", me.address);
  console.log("chainId =", (await p.getNetwork()).chainId.toString());

  for (const [k, a] of Object.entries({routerE592: ADDR.routerE592, router02: ADDR.router02})) {
    const code = await p.getCode(a);
    console.log(`${k} codeLen =`, (code.length - 2) / 2);
  }

  const pool = new hre.ethers.Contract(ADDR.pool, POOL_ABI, p);
  const t0 = await pool.token0();
  const t1 = await pool.token1();
  const liq = await pool.liquidity();
  const slot0 = await pool.slot0();

  console.log("pool token0 =", t0);
  console.log("pool token1 =", t1);
  console.log("pool liquidity =", liq.toString());
  console.log("pool tick =", slot0.tick.toString());

  // 读一下你“认为”的 WETH/USDC
  for (const a of [ADDR.WETH, ADDR.USDC]) {
    const tok = new hre.ethers.Contract(a, ERC20_ABI, p);
    console.log("token", a, "symbol/decimals =", await tok.symbol(), await tok.decimals());
    console.log("balance =", (await tok.balanceOf(me.address)).toString());
    console.log("allowance to router02 =", (await tok.allowance(me.address, ADDR.router02)).toString());
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
