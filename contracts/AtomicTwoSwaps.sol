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
    payable
    returns (uint256 amountOut);
}

contract AtomicTwoSwaps {
  address public owner;

  address public constant ROUTER02 = 0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E;
  address public constant WETH = 0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14;
  address public constant USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
  uint24  public constant FEE  = 500;

  modifier onlyOwner() {
    require(msg.sender == owner, "not owner");
    _;
  }

  constructor() {
    owner = msg.sender;
  }

  // 1) 把 WETH 存进这个合约（资产在合约里）
  function depositWETH(uint256 amount) external onlyOwner {
    require(IERC20(WETH).transferFrom(msg.sender, address(this), amount), "deposit failed");
  }

  // 2) 合约作为持币者，必须自己 approve Router02 才能被 router transferFrom
  function approveRouter() external onlyOwner {
    require(IERC20(WETH).approve(ROUTER02, type(uint256).max), "approve WETH failed");
    require(IERC20(USDC).approve(ROUTER02, type(uint256).max), "approve USDC failed");
  }

  // 3) 一笔交易内：WETH->USDC 再 USDC->WETH
  function roundTripWethUsdcWeth(
    uint256 amountInWeth,
    uint256 minUsdcOut,
    uint256 minWethOut
  ) external onlyOwner returns (uint256 usdcOut, uint256 wethOut) {

    require(IERC20(WETH).balanceOf(address(this)) >= amountInWeth, "insufficient WETH");

    // swap 1: WETH -> USDC (收款人是本合约)
    usdcOut = ISwapRouter02(ROUTER02).exactInputSingle(
      ISwapRouter02.ExactInputSingleParams({
        tokenIn: WETH,
        tokenOut: USDC,
        fee: FEE,
        recipient: address(this),
        amountIn: amountInWeth,
        amountOutMinimum: minUsdcOut,
        sqrtPriceLimitX96: 0
      })
    );

    // swap 2: USDC -> WETH (用第一步拿到的 usdcOut 做输入)
    wethOut = ISwapRouter02(ROUTER02).exactInputSingle(
      ISwapRouter02.ExactInputSingleParams({
        tokenIn: USDC,
        tokenOut: WETH,
        fee: FEE,
        recipient: address(this),
        amountIn: usdcOut,
        amountOutMinimum: minWethOut,
        sqrtPriceLimitX96: 0
      })
    );
  }

  // 可选：提现（你现在不需要也行）
  function withdraw(address token, uint256 amount, address to) external onlyOwner {
    require(IERC20(token).transfer(to, amount), "withdraw failed");
  }
}
