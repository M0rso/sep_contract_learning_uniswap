# Sepolia Uniswap Learning (Hardhat)

一个从 0 到 1 的 Sepolia 测试网练习项目，覆盖：
- ERC20 合约部署与转账
- 使用脚本进行 Uniswap V3 Swap（EOA 直接 swap）
- 资产在合约里进行 swap（Vault 模式）
- 一笔交易内完成两次 swap（原子执行）
- 7 plus：A→B→C 两跳，第二跳输入使用第一跳输出（根据 B 的实际产出计算第二笔交易输入）

> ⚠️ 安全提醒：本仓库不包含 `.env`、私钥、助记词、真实 API Key。请使用 `.env.example` 自行在本地配置。

---

## 目录结构

- `contracts/`
  - 自定义 ERC20（示例代币）
  - Vault：资产在合约里 swap
  - AtomicTwoSwaps：一笔交易内两次 swap（round-trip）
  - AtomicTwoHop：一笔交易内两跳 A→B→C
- `scripts/`
  - 部署脚本（deploy）
  - 余额检查（check）
  - Uniswap swap（EOA / Vault / Atomic）
  - 池子与 fee 探测（find_pools）
- `hardhat.config.js` / `package.json`
- `.env.example`（模板，不含敏感信息）

---

## 环境要求

- Node.js（建议 18+）
- npm 或 yarn
- Hardhat 2.x
- MetaMask（Sepolia 测试网账户）
- Sepolia 测试 ETH（faucet）
- Sepolia RPC（Alchemy/Infura/DRPC 等）

---

## 安装依赖

```bash
npm install
```

---

## 配置环境变量

复制 `.env.example` 为 `.env`，填入你自己的 RPC 和私钥：

```bash
cp .env.example .env
```

`.env` 示例（**不要提交到 GitHub**）：

```ini
SEPOLIA_RPC_URL="https://..."
PRIVATE_KEY="0x..."
ETHERSCAN_API_KEY="..."
```

---

## 常用地址（Sepolia）

以下是一组常用地址（按需替换）：

- Router02: `0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E`
- QuoterV2: `0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3`
- Permit2: `0x000000000022D473030F116dDEE9F6B43aC78BA3`
- WETH: `0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14`
- USDC: `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`
- LINK: `0x779877A7B0D9E8603169DdbD7836e478b4624789`

---

## 任务流程（第 6 步到 7 plus）

### Step 6：资产在合约里 swap（Vault）
**目标**：先把 WETH 存入 Vault（合约持币），再由 Vault 调用 Router 完成 swap。

**关键点**：谁持币谁 approve。Vault 持有 WETH，因此需要 Vault 对 Router/Permit2 授权。

典型流程：
1. 部署 Vault
2. EOA approve Vault，然后 deposit WETH 到 Vault
3. Vault approve Router/Permit2
4. 调用 Vault swap：WETH → USDC
5. 验证 Vault 的 WETH 下降、USDC 上升

---

### Step 7：一笔交易内完成两次 swap（原子 round-trip）
**目标**：在同一笔 tx 内连续执行两次 swap（例如 WETH→USDC→WETH）。要么都成功要么都回滚。

典型流程：
1. 部署 AtomicTwoSwaps
2. deposit WETH 到合约
3. 合约 approve Router（WETH、USDC）
4. 脚本发起 1 笔交易调用 roundTrip
5. 验证：合约 USDC 最终≈0，WETH 轻微减少（手续费）

---

### Step 7 plus：A→B→C 两跳，第二跳输入来自第一跳输出
**目标**：在一笔 tx 内完成 A→B，再用第一跳实际产出的 B 数量作为第二跳输入完成 B→C。

示例：A=WETH，B=USDC，C=LINK。

典型流程：
1. `find_pools.js` 查池子，选择可用 fee（WETH/USDC 常用 500；USDC/LINK 在 Sepolia 常用 3000）
2. 部署 AtomicTwoHop
3. deposit WETH 到合约
4. 合约 approve Router（WETH、USDC）
5. 脚本用 QuoterV2 两次 quote：
   - quote1：WETH→USDC 得到 outB_quote
   - quote2：用 outB_quote 作为输入 quote USDC→LINK 得到 outC_quote
   - 计算 minOut（滑点保护）
6. 脚本只发送 1 笔交易调用合约两跳 swap
7. 验证：合约 WETH 下降、LINK 上升、USDC 最终≈0

---

## 快速命令参考（示例）

> 脚本名以 `scripts/` 内实际文件为准。

### 查池子与 fee
```bash
npx hardhat run scripts/find_pools.js --network sepolia
```

### 7 plus：部署两跳合约
```bash
npx hardhat run scripts/deploy_atomic_twohop.js --network sepolia
export TWOHOP=0x你的合约地址
```

### 入金并授权
```bash
DEPOSIT_WETH="0.0002" TWOHOP=0x... npx hardhat run scripts/twohop_setup_deposit.js --network sepolia
```

### 一笔 tx 执行 A→B→C
```bash
AMOUNT_IN_WETH="0.0001" SLIPPAGE_BPS="500" FEE_AB="500" FEE_BC="3000" TWOHOP=0x... \
npx hardhat run scripts/twohop_swap_weth_usdc_link.js --network sepolia
```

---

## 隐私与安全（务必遵守）

- ✅ 可提交：`contracts/`、`scripts/`、`README.md`、`hardhat.config.js`、`package.json`、`.env.example`
- ❌ 禁止提交：`.env`、私钥/助记词、真实 API Key、`node_modules/`、`artifacts/`、`cache/`

