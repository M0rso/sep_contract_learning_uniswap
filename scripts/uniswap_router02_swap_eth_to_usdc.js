const hre = require("hardhat");

const ROUTER02 = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
// 你池子里 token0 的 USDC（你 debug 输出里 pool token0）
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
const FEE = 500; // 0.05%

const ROUTER_ABI = [
  "function WETH9() view returns (address)",
  "function exactInputSingle(tuple(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96)) payable returns (uint256 amountOut)"
];

const ERC20_ABI = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)"
];

async function main() {
  const [me] = await hre.ethers.getSigners();
  const router = new hre.ethers.Contract(ROUTER02, ROUTER_ABI, me);

  const weth9 = await router.WETH9();
  const usdc = new hre.ethers.Contract(USDC, ERC20_ABI, me);

  const amountInEth = process.env.AMOUNT_IN_ETH || "0.0001";
  const amountIn = hre.ethers.parseEther(amountInEth);

  const sym = await usdc.symbol();
  const dec = await usdc.decimals();
  const before = await usdc.balanceOf(me.address);

  console.log("me     =", me.address);
  console.log("router =", ROUTER02);
  console.log("WETH9  =", weth9);
  console.log("USDC   =", USDC, sym, `dec=${dec}`);
  console.log("fee    =", FEE);
  console.log("amountIn(ETH) =", amountInEth);

  const params = {
    tokenIn: weth9,
    tokenOut: USDC,
    fee: FEE,
    recipient: me.address,
    deadline: Math.floor(Date.now() / 1000) + 600,
    amountIn,
    amountOutMinimum: 0,
    sqrtPriceLimitX96: 0
  };

  const tx = await router.exactInputSingle(params, { value: amountIn });
  console.log("swap tx:", tx.hash);
  const rcpt = await tx.wait();
  console.log("confirmed block:", rcpt.blockNumber);

  const after = await usdc.balanceOf(me.address);
  console.log("USDC:", hre.ethers.formatUnits(before, dec), "->", hre.ethers.formatUnits(after, dec));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
