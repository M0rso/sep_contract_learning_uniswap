const hre = require("hardhat");

async function main() {
  // 固定写死也行；这里用 env，方便你以后复用脚本
  const tokenAddr = process.env.TOKEN || "0x89df58c38662cfbc7e3d7189ab15bf2445906148";
  const to = process.env.TO || "0xab1624785BEa1352F279Ea8607F89C0a133987f1";
  const humanAmount = process.env.AMOUNT || "1"; // 默认转 1 MTK

  const [me] = await hre.ethers.getSigners();
  const token = await hre.ethers.getContractAt("MyToken", tokenAddr);

  const amount = hre.ethers.parseUnits(humanAmount, 18);

  console.log("from  =", me.address);
  console.log("to    =", to);
  console.log("token =", tokenAddr);
  console.log("amount=", humanAmount, "MTK");

  const tx = await token.transfer(to, amount);
  console.log("tx hash =", tx.hash);

  const rcpt = await tx.wait();
  console.log("confirmed in block", rcpt.blockNumber);

  const bFrom = await token.balanceOf(me.address);
  const bTo = await token.balanceOf(to);
  console.log("from balance =", hre.ethers.formatUnits(bFrom, 18));
  console.log("to   balance =", hre.ethers.formatUnits(bTo, 18));
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
