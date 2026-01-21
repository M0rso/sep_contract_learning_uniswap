const hre = require("hardhat");

const VAULT   = process.env.VAULT;
const WETH    = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const ROUTER02= "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
const PERMIT2 = "0x000000000022D473030F116dDEE9F6B43aC78BA3";

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function decimals() view returns (uint8)",
];

const PERMIT2_ABI = [
  "function allowance(address user,address token,address spender) view returns (uint160 amount,uint48 expiration,uint48 nonce)",
];

async function main() {
  if (!VAULT) throw new Error("missing VAULT env");
  const [me] = await hre.ethers.getSigners();
  const weth = new hre.ethers.Contract(WETH, ERC20_ABI, me);
  const p2 = new hre.ethers.Contract(PERMIT2, PERMIT2_ABI, me);

  const dec = await weth.decimals();
  const bal = await weth.balanceOf(VAULT);
  const aPermit2 = await weth.allowance(VAULT, PERMIT2);
  const aRouter = await weth.allowance(VAULT, ROUTER02);
  const p2Allow = await p2.allowance(VAULT, WETH, ROUTER02);

  console.log("VAULT =", VAULT);
  console.log("WETH balance(vault) =", hre.ethers.formatUnits(bal, dec));
  console.log("ERC20 allowance(vault -> Permit2) =", aPermit2.toString());
  console.log("ERC20 allowance(vault -> Router02) =", aRouter.toString());
  console.log("Permit2 allowance(vault,WETH,Router02) amount =", p2Allow.amount.toString(), "exp", p2Allow.expiration.toString(), "nonce", p2Allow.nonce.toString());
}

main().catch((e)=>{ console.error(e); process.exitCode=1; });
