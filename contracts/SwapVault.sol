// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
  function balanceOf(address) external view returns (uint256);
  function transfer(address to, uint256 amount) external returns (bool);
  function transferFrom(address from, address to, uint256 amount) external returns (bool);
  function approve(address spender, uint256 amount) external returns (bool);
}

interface IPermit2 {
  function allowance(address user, address token, address spender)
    external view returns (uint160 amount, uint48 expiration, uint48 nonce);

  function approve(address token, address spender, uint160 amount, uint48 expiration) external;
}

// 注意：你在 Sepolia 成功跑通的 Router02 exactInputSingle 版本“没有 deadline”
interface ISwapRouter02 {
  struct ExactInputSingleParams {
    address tokenIn;
    address tokenOut;
    uint24 fee;
    address recipient;
    uint256 amountIn;
    uint256 amountOutMinimum;
    uint160 sqrtPriceLimitX96;
  }

  function exactInputSingle(ExactInputSingleParams calldata params)
    external
    payable
    returns (uint256 amountOut);
}

contract SwapVault {
  address public owner;

  address public constant ROUTER02 = 0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E;
  address public constant PERMIT2  = 0x000000000022D473030F116dDEE9F6B43aC78BA3;

  address public constant WETH = 0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14;
  address public constant USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;

  uint24 public constant FEE = 500;

  modifier onlyOwner() {
    require(msg.sender == owner, "not owner");
    _;
  }

  constructor() {
    owner = msg.sender;
  }

  // 允许 owner 让 Vault 给任意 spender 授权（解决 STF）
  function approveToken(address token, address spender, uint256 amount) external onlyOwner {
    require(IERC20(token).approve(spender, amount), "approve failed");
  }


  // 1) 入金：把你的 WETH 从 EOA 转进合约（需要你先 approve 合约）
  function depositWETH(uint256 amount) external onlyOwner {
    require(IERC20(WETH).transferFrom(msg.sender, address(this), amount), "deposit failed");
  }

  // 2) 合约侧做 Permit2 两层授权（只要做一次）
  function setupPermit2ForWETH(uint48 expiration) external onlyOwner {
    // ERC20 approve Permit2
    require(IERC20(WETH).approve(PERMIT2, type(uint256).max), "approve permit2 failed");

    // Permit2 approve Router02（注意：owner 是本合约地址）
    IPermit2(PERMIT2).approve(WETH, ROUTER02, uint160(type(uint160).max), expiration);
  }

  // 3) 合约内 swap（资产在合约里换）
  function swapWETHToUSDC(uint256 amountIn, uint256 minOut) external onlyOwner returns (uint256 amountOut) {
    // 合约必须有足够 WETH
    require(IERC20(WETH).balanceOf(address(this)) >= amountIn, "insufficient WETH in vault");

    ISwapRouter02.ExactInputSingleParams memory p = ISwapRouter02.ExactInputSingleParams({
      tokenIn: WETH,
      tokenOut: USDC,
      fee: FEE,
      recipient: address(this), // 结果留在合约里
      amountIn: amountIn,
      amountOutMinimum: minOut,
      sqrtPriceLimitX96: 0
    });

    amountOut = ISwapRouter02(ROUTER02).exactInputSingle(p);
  }

  // 4) 提现：把合约里的 token 提回到你的 EOA
  function withdraw(address token, uint256 amount, address to) external onlyOwner {
    require(IERC20(token).transfer(to, amount), "withdraw failed");
  }
}
