const hre = require("hardhat");

// 你这次 swap tx
const TX = process.env.TX || "0x08e6f5b0b35a4a86d9cb91d82cb6ec1958054b36c021a35bdeeec0cd7bb29d9a";

// 这次用到的 token
const WETH = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";

const TRANSFER_TOPIC = hre.ethers.id("Transfer(address,address,uint256)");

function toAddr(topic) {
  // topic 是 32 bytes，地址在后 20 bytes
  return "0x" + topic.slice(26);
}

async function main() {
  const rcpt = await hre.ethers.provider.getTransactionReceipt(TX);
  if (!rcpt) throw new Error("receipt not found (tx may be pending or wrong network)");

  console.log("tx =", TX);
  console.log("status =", rcpt.status, "(1=success)");
  console.log("block =", rcpt.blockNumber);
  console.log("to =", rcpt.to);
  console.log("logs =", rcpt.logs.length);

  let wethTransfers = [];
  let usdcTransfers = [];

  for (const log of rcpt.logs) {
    const addr = log.address.toLowerCase();
    if (log.topics[0] !== TRANSFER_TOPIC) continue;

    const from = toAddr(log.topics[1]);
    const to = toAddr(log.topics[2]);
    const value = BigInt(log.data);

    if (addr === WETH.toLowerCase()) {
      wethTransfers.push({ from, to, value });
    } else if (addr === USDC.toLowerCase()) {
      usdcTransfers.push({ from, to, value });
    }
  }

  console.log("\nWETH Transfer logs:", wethTransfers.length);
  for (const t of wethTransfers) {
    console.log("  from", t.from, "to", t.to, "value(wei)", t.value.toString());
  }

  console.log("\nUSDC Transfer logs:", usdcTransfers.length);
  for (const t of usdcTransfers) {
    console.log("  from", t.from, "to", t.to, "value(raw)", t.value.toString());
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
