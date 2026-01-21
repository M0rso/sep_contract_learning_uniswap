const hre = require("hardhat");

const ROUTER02 = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
const USDC     = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
const WETH     = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const FEE      = 500; // 你 pool 的 fee tier

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)",
];

// Router02（Uniswap/swap-router-contracts）的 exactInputSingle 参数是带 deadline 的
const ROUTER02_ABI = [
  "function exactInputSingle(tuple(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96)) payable returns (uint256 amountOut)"
];

async function main() {
  const [me] = await hre.ethers.getSigners();

  const amountInStr = process.env.AMOUNT_IN_WETH || "0.0001";
  const amountIn = hre.ethers.parseEther(amountInStr);

  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);
  const router = new hre.ethers.Contract(ROUTER02, ROUTER02_ABI, me);

  const wethBal = await weth.balanceOf(me.address);
  const usdcDec = await usdc.decimals();

  console.log("me      =", me.address);
  console.log("router02=", ROUTER02);
  console.log("tokenIn =", WETH);
  console.log("tokenOut=", USDC);
  console.log("fee     =", FEE);
  console.log("amountIn(WETH) =", amountInStr);
  console.log("WETH balance   =", hre.ethers.formatEther(wethBal));

  if (wethBal < amountIn) throw new Error("Insufficient WETH");

  // approve
  const allowance = await weth.allowance(me.address, ROUTER02);
  if (allowance < amountIn) {
    console.log("approving router02 to spend WETH...");
    const txA = await weth.approve(ROUTER02, hre.ethers.MaxUint256);
    console.log("approve tx:", txA.hash);
    await txA.wait();
  }

  const deadline = Math.floor(Date.now() / 1000) + 600;

  const params = {
    tokenIn: WETH,
    tokenOut: USDC,
    fee: FEE,
    recipient: me.address,
    deadline,
    amountIn,
    amountOutMinimum: 0, // 先跑通；实盘要加滑点保护
    sqrtPriceLimitX96: 0,
  };

  // 先 staticCall 验证会返回 amountOut
  const outRaw = await router.exactInputSingle.staticCall(params);
  console.log("staticCall amountOut(raw) =", outRaw.toString());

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
