const hre = require("hardhat");

const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const ERC20 = [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)"
];

async function main() {
  const vaultAddr = process.env.VAULT;
  if (!vaultAddr) throw new Error("missing VAULT env");

  const [me] = await hre.ethers.getSigners();
  const weth = new hre.ethers.Contract(WETH, ERC20, me);

  const amountStr = process.env.AMOUNT_IN_WETH || "0.0002";
  const amount = hre.ethers.parseEther(amountStr);

  console.log("me =", me.address);
  console.log("vault =", vaultAddr);
  console.log("deposit WETH =", amountStr);

  // 先 approve 合约拉走 WETH
  const txA = await weth.approve(vaultAddr, hre.ethers.MaxUint256);
  console.log("approve vault tx:", txA.hash);
  await txA.wait();

  const vault = await hre.ethers.getContractAt("SwapVault", vaultAddr);
  const tx = await vault.depositWETH(amount);
  console.log("deposit tx:", tx.hash);
  await tx.wait();

  const bMe = await weth.balanceOf(me.address);
  const bV = await weth.balanceOf(vaultAddr);
  console.log("WETH(me)   =", hre.ethers.formatEther(bMe));
  console.log("WETH(vault)=", hre.ethers.formatEther(bV));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
