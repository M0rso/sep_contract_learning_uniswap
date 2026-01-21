const hre = require("hardhat");

const PERMIT2   = "0x000000000022D473030F116dDEE9F6B43aC78BA3";
const ROUTER02  = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
const WETH      = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";

const ERC20_ABI = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)"
];

// Permit2 AllowanceTransfer
const PERMIT2_ABI = [
  "function allowance(address user,address token,address spender) view returns (uint160 amount,uint48 expiration,uint48 nonce)",
  "function approve(address token,address spender,uint160 amount,uint48 expiration) external"
];

async function main() {
  const [me] = await hre.ethers.getSigners();
  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);
  const permit2 = new hre.ethers.Contract(PERMIT2, PERMIT2_ABI, me);

  const sym = await weth.symbol();
  const dec = await weth.decimals();

  console.log("me      =", me.address);
  console.log("token   =", WETH, sym, `dec=${dec}`);
  console.log("permit2 =", PERMIT2);
  console.log("router02=", ROUTER02);

  // (1) ERC20 approve Permit2 (uint256 max)
  const a1 = await weth.allowance(me.address, PERMIT2);
  console.log("ERC20 allowance(token->Permit2) before =", a1.toString());

  if (a1 === 0n) {
    const tx1 = await weth.approve(PERMIT2, hre.ethers.MaxUint256);
    console.log("approve Permit2 tx:", tx1.hash);
    await tx1.wait();
  }

  const a1b = await weth.allowance(me.address, PERMIT2);
  console.log("ERC20 allowance(token->Permit2) after  =", a1b.toString());

  // (2) Permit2 approve Router02 (uint160 max, long expiration)
  const now = Math.floor(Date.now() / 1000);
  const expiration = now + 3600 * 24 * 365; // 1 year
  const MAX160 = (1n << 160n) - 1n;

  const before = await permit2.allowance(me.address, WETH, ROUTER02);
  console.log("Permit2 allowance(owner,token,router) before =", before.amount.toString(), "exp", before.expiration.toString(), "nonce", before.nonce.toString());

  const tx2 = await permit2.approve(WETH, ROUTER02, MAX160, expiration);
  console.log("permit2.approve router tx:", tx2.hash);
  await tx2.wait();

  const after = await permit2.allowance(me.address, WETH, ROUTER02);
  console.log("Permit2 allowance(owner,token,router) after  =", after.amount.toString(), "exp", after.expiration.toString(), "nonce", after.nonce.toString());
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
