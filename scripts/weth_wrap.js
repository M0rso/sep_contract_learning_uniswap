const hre = require("hardhat");

const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";

const WETH_ABI = [
  "function deposit() payable",
  "function balanceOf(address) view returns (uint256)",
];

async function main() {
  const [me] = await hre.ethers.getSigners();
  const amountEth = process.env.AMOUNT_ETH || "0.002"; // 默认 wrap 0.002 ETH
  const value = hre.ethers.parseEther(amountEth);

  const weth = new hre.ethers.Contract(WETH, WETH_ABI, me);

  console.log("wrapping for:", me.address);
  console.log("amount ETH  :", amountEth);

  const tx = await weth.deposit({ value });
  console.log("tx:", tx.hash);
  await tx.wait();

  const bal = await weth.balanceOf(me.address);
  console.log("WETH balance:", hre.ethers.formatEther(bal));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
