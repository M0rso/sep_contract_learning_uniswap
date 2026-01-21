// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
  function balanceOf(address) external view returns (uint256);
  function transfer(address to, uint256 amount) external returns (bool);
  function transferFrom(address from, address to, uint256 amount) external returns (bool);
  function approve(address spender, uint256 amount) external returns (bool);
}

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
    returns (uint256 amountOut);
}

contract AtomicTwoHop {
  address public owner;
  modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }

  address public constant ROUTER02 = 0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E;

  constructor() { owner = msg.sender; }

  // 把 A 存进合约（资产在合约里）
  function deposit(address tokenA, uint256 amount) external onlyOwner {
    require(IERC20(tokenA).transferFrom(msg.sender, address(this), amount), "deposit failed");
  }

  // 合约自己 approve（谁持币谁 approve）
  function approveToken(address token, address spender, uint256 amount) external onlyOwner {
    require(IERC20(token).approve(spender, amount), "approve failed");
  }

  /// @notice 一笔 tx 内两跳：A->B->C
  /// @param tokenA A
  /// @param tokenB B
  /// @param tokenC C
  /// @param feeAB A/B fee
  /// @param feeBC B/C fee
  /// @param amountInA 第一跳输入 A 数量
  /// @param minOutB 第一跳最小输出 B
  /// @param minOutC 第二跳最小输出 C
  function swapAtoBtoC(
    address tokenA,
    address tokenB,
    address tokenC,
    uint24 feeAB,
    uint24 feeBC,
    uint256 amountInA,
    uint256 minOutB,
    uint256 minOutC
  ) external onlyOwner returns (uint256 outB, uint256 outC) {

    require(IERC20(tokenA).balanceOf(address(this)) >= amountInA, "insufficient A");

    // hop1: A -> B（收款到合约）
    outB = ISwapRouter02(ROUTER02).exactInputSingle(
      ISwapRouter02.ExactInputSingleParams({
        tokenIn: tokenA,
        tokenOut: tokenB,
        fee: feeAB,
        recipient: address(this),
        amountIn: amountInA,
        amountOutMinimum: minOutB,
        sqrtPriceLimitX96: 0
      })
    );

    // hop2: B -> C（关键：amountIn = outB）
    outC = ISwapRouter02(ROUTER02).exactInputSingle(
      ISwapRouter02.ExactInputSingleParams({
        tokenIn: tokenB,
        tokenOut: tokenC,
        fee: feeBC,
        recipient: address(this),
        amountIn: outB,
        amountOutMinimum: minOutC,
        sqrtPriceLimitX96: 0
      })
    );
  }

  // 可选：提现
  function withdraw(address token, uint256 amount, address to) external onlyOwner {
    require(IERC20(token).transfer(to, amount), "withdraw failed");
  }
}
