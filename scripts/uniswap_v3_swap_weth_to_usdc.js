cd /mnt/n/Workspace/Contract_Learning

cat > scripts/uniswap_v3_swap_weth_to_usdc.js <<'EOF'
const hre = require("hardhat");

const ROUTER = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E"; // SwapRouter02 (Sepolia) :contentReference[oaicite:1]{index=1}
const WETH   = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC   = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
const POOL   = "0x3289680dd4d6c10bb19b899729cda5eef58aeff1"; // USDC/WETH V3 Sepolia pool

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)",
];

const POOL_ABI = [
  "function fee() view returns (uint24)",
];

// 关键：SwapRouter02 的 exactInputSingle params（不带 deadline）
const ROUTER_ABI = [
  "function exactInputSingle(tuple(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96)) payable returns (uint256 amountOut)"
];

async function main() {
  const [me] = await hre.ethers.getSigners();

  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);
  const pool = new hre.ethers.Contract(POOL, POOL_ABI, me);
  const router = new hre.ethers.Contract(ROUTER, ROUTER_ABI, me);

  const fee = await pool.fee();

  const amountInStr = process.env.AMOUNT_IN_WETH || "0.0001";
  const amountIn = hre.ethers.parseEther(amountInStr);

  console.log("me    =", me.address);
  console.log("router=", ROUTER);
  console.log("pool  =", POOL);
  console.log("fee   =", fee.toString());
  console.log("amountIn(WETH) =", amountInStr);

  // 授权
  const allowance = await weth.allowance(me.address, ROUTER);
  if (allowance < amountIn) {
    console.log("approving router to spend WETH...");
    const txA = await weth.approve(ROUTER, hre.ethers.MaxUint256);
    console.log("approve tx:", txA.hash);
    await txA.wait();
  }

  // swap（教学：amountOutMinimum=0 方便先跑通；真实使用要做 quote+slippage）
  const params = {
    tokenIn: WETH,
    tokenOut: USDC,
    fee: fee,
    recipient: me.address,
    amountIn: amountIn,
    amountOutMinimum: 0,
    sqrtPriceLimitX96: 0,
  };

  const bWeth0 = await weth.balanceOf(me.address);
  const bUsdc0 = await usdc.balanceOf(me.address);

  const tx = await router.exactInputSingle(params);
  console.log("swap tx:", tx.hash);
  const rcpt = await tx.wait();
  console.log("confirmed block:", rcpt.blockNumber);

  const bWeth1 = await weth.balanceOf(me.address);
  const bUsdc1 = await usdc.balanceOf(me.address);
  const usdcDecimals = await usdc.decimals();

  console.log("WETH:", hre.ethers.formatEther(bWeth0), "->", hre.ethers.formatEther(bWeth1));
  console.log("USDC:", hre.ethers.formatUnits(bUsdc0, usdcDecimals), "->", hre.ethers.formatUnits(bUsdc1, usdcDecimals));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
EOF
