const hre = require("hardhat");

const V3_FACTORY = "0x0227628f3F023bb0B980b67D528571c95c6DaC1c";
const V3_ROUTER  = "0xE592427A0AEce92De3Edee1F18E0157C05861564";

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

// v3-periphery ISwapRouter exactInputSingle
const ROUTER_ABI = [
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

  // 自动找存在的池子
  const feeTiers = [500, 3000, 10000];
  let fee = null;
  let pool = null;

  for (const f of feeTiers) {
    const p = await factory.getPool(WETH, USDC, f);
    if (p !== hre.ethers.ZeroAddress) {
      fee = f; pool = p; break;
    }
  }
  if (fee === null) throw new Error("No WETH/USDC pool found");

  console.log("me      =", me.address);
  console.log("router  =", V3_ROUTER);
  console.log("factory =", V3_FACTORY);
  console.log("pool    =", pool);
  console.log("fee     =", fee);
  console.log("amountIn(WETH) =", amountInStr);

  // 余额与授权
  const wethBal = await weth.balanceOf(me.address);
  console.log("WETH balance =", hre.ethers.formatEther(wethBal));
  if (wethBal < amountIn) throw new Error("Insufficient WETH");

  const allowance = await weth.allowance(me.address, V3_ROUTER);
  if (allowance < amountIn) {
    console.log("approving router...");
    const txA = await weth.approve(V3_ROUTER, hre.ethers.MaxUint256);
    console.log("approve tx:", txA.hash);
    await txA.wait();
  }

  const deadline = Math.floor(Date.now() / 1000) + 600;

  const params = {
    tokenIn: WETH,
    tokenOut: USDC,
    fee,
    recipient: me.address,
    deadline,
    amountIn,
    amountOutMinimum: 0, // 先跑通
    sqrtPriceLimitX96: 0,
  };

  // 关键：先 staticCall，确保这次调用真的会产生输出
  let amountOut;
  try {
    amountOut = await router.exactInputSingle.staticCall(params);
    console.log("staticCall amountOut (raw) =", amountOut.toString());
  } catch (e) {
    console.error("staticCall failed (this means swap will fail / ABI mismatch / pool issue):");
    throw e;
  }

  const bW0 = await weth.balanceOf(me.address);
  const bU0 = await usdc.balanceOf(me.address);
  const usdcDec = await usdc.decimals();

  const tx = await router.exactInputSingle(params);
  console.log("swap tx:", tx.hash);
  const rcpt = await tx.wait();
  console.log("status =", rcpt.status, "logs =", rcpt.logs.length, "block =", rcpt.blockNumber);

  const bW1 = await weth.balanceOf(me.address);
  const bU1 = await usdc.balanceOf(me.address);

  console.log("WETH:", hre.ethers.formatEther(bW0), "->", hre.ethers.formatEther(bW1));
  console.log("USDC:", hre.ethers.formatUnits(bU0, usdcDec), "->", hre.ethers.formatUnits(bU1, usdcDec), "(decimals", usdcDec, ")");
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
