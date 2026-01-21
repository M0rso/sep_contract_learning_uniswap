const hre = require("hardhat");

// Uniswap V3 官方 Sepolia Factory（用来 getPool） :contentReference[oaicite:3]{index=3}
const V3_FACTORY = "0x0227628f3F023bb0B980b67D528571c95c6DaC1c";

// Uniswap V3 Periphery SwapRouter（Sepolia 上确实有合约 & 大量交易在用） :contentReference[oaicite:4]{index=4}
const V3_ROUTER  = "0xE592427A0AEce92De3Edee1F18E0157C05861564";

// Sepolia WETH / USDC
const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)",
];

const FACTORY_ABI = [
  "function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)"
];

const ROUTER_ABI = [
  // 注意：V3 SwapRouter 的 exactInputSingle params 里是带 deadline 的
  "function exactInputSingle(tuple(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96)) payable returns (uint256 amountOut)"
];

async function main() {
  const [me] = await hre.ethers.getSigners();

  const amountInStr = process.env.AMOUNT_IN_WETH || "0.0001";
  const amountIn = hre.ethers.parseEther(amountInStr);

  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);
  const factory = new hre.ethers.Contract(V3_FACTORY, FACTORY_ABI, me);
  const router = new hre.ethers.Contract(V3_ROUTER, ROUTER_ABI, me);

  // 1) 自动找一个存在的 fee tier（测试网最常见：500 / 3000 / 10000）
  const feeTiers = [500, 3000, 10000];
  let fee = null;
  let pool = null;

  for (const f of feeTiers) {
    const p = await factory.getPool(WETH, USDC, f);
    if (p !== hre.ethers.ZeroAddress) {
      fee = f;
      pool = p;
      break;
    }
  }

  if (fee === null) {
    throw new Error("No WETH/USDC pool found on Sepolia for fee tiers 500/3000/10000");
  }

  console.log("me      =", me.address);
  console.log("router  =", V3_ROUTER);
  console.log("factory =", V3_FACTORY);
  console.log("pool    =", pool);
  console.log("fee     =", fee);
  console.log("amountIn(WETH) =", amountInStr);

  // 2) 余额检查
  const wethBal = await weth.balanceOf(me.address);
  if (wethBal < amountIn) {
    throw new Error(`Insufficient WETH: have ${hre.ethers.formatEther(wethBal)} need ${amountInStr}`);
  }

  // 3) approve Router
  const allowance = await weth.allowance(me.address, V3_ROUTER);
  if (allowance < amountIn) {
    console.log("approving V3 router to spend WETH...");
    const txA = await weth.approve(V3_ROUTER, hre.ethers.MaxUint256);
    console.log("approve tx:", txA.hash);
    await txA.wait();
  }

  // 4) swap
  const deadline = Math.floor(Date.now() / 1000) + 600;

  const params = {
    tokenIn: WETH,
    tokenOut: USDC,
    fee: fee,
    recipient: me.address,
    deadline,
    amountIn,
    amountOutMinimum: 0,     // 教学/测试先设 0，跑通为先
    sqrtPriceLimitX96: 0,
  };

  const bW0 = await weth.balanceOf(me.address);
  const bU0 = await usdc.balanceOf(me.address);
  const usdcDec = await usdc.decimals();

  const tx = await router.exactInputSingle(params);
  console.log("swap tx:", tx.hash);
  const rcpt = await tx.wait();
  console.log("confirmed block:", rcpt.blockNumber);

  const bW1 = await weth.balanceOf(me.address);
  const bU1 = await usdc.balanceOf(me.address);

  console.log("WETH:", hre.ethers.formatEther(bW0), "->", hre.ethers.formatEther(bW1));
  console.log("USDC:", hre.ethers.formatUnits(bU0, usdcDec), "->", hre.ethers.formatUnits(bU1, usdcDec));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
