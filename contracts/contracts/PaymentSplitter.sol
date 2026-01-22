// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title CLAWD Market Payment Splitter
 * @notice Automatically splits skill payments: 99% to seller, 1% to platform
 * @dev Designed for USDC payments on Base L2
 */
contract ClawdMarketSplitter is Ownable {
    IERC20 public immutable usdc;
    address public platformTreasury;
    uint256 public constant PLATFORM_FEE_BPS = 100; // 1% = 100 basis points
    uint256 public constant BPS_DENOMINATOR = 10000;

    event PaymentSplit(
        address indexed seller,
        address indexed buyer,
        uint256 sellerAmount,
        uint256 platformAmount,
        uint256 totalAmount,
        string skillSlug
    );

    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);

    constructor(address _usdc, address _platformTreasury) Ownable(msg.sender) {
        require(_usdc != address(0), "Invalid USDC address");
        require(_platformTreasury != address(0), "Invalid treasury address");

        usdc = IERC20(_usdc);
        platformTreasury = _platformTreasury;
    }

    /**
     * @notice Pay for a skill with automatic 99/1 split
     * @param seller The skill seller's wallet address
     * @param amount Total payment amount in USDC (with 6 decimals)
     * @param skillSlug Identifier for the skill being purchased
     */
    function payForSkill(
        address seller,
        uint256 amount,
        string calldata skillSlug
    ) external {
        require(seller != address(0), "Invalid seller address");
        require(amount > 0, "Amount must be greater than 0");

        // Calculate split (99% seller, 1% platform)
        uint256 platformAmount = (amount * PLATFORM_FEE_BPS) / BPS_DENOMINATOR;
        uint256 sellerAmount = amount - platformAmount;

        // Transfer USDC from buyer to this contract
        require(
            usdc.transferFrom(msg.sender, address(this), amount),
            "USDC transfer failed"
        );

        // Forward to seller
        require(
            usdc.transfer(seller, sellerAmount),
            "Seller payment failed"
        );

        // Forward to platform
        require(
            usdc.transfer(platformTreasury, platformAmount),
            "Platform payment failed"
        );

        emit PaymentSplit(
            seller,
            msg.sender,
            sellerAmount,
            platformAmount,
            amount,
            skillSlug
        );
    }

    /**
     * @notice Update platform treasury address (owner only)
     * @param newTreasury New treasury wallet address
     */
    function updateTreasury(address newTreasury) external onlyOwner {
        require(newTreasury != address(0), "Invalid treasury address");

        address oldTreasury = platformTreasury;
        platformTreasury = newTreasury;

        emit TreasuryUpdated(oldTreasury, newTreasury);
    }

    /**
     * @notice Calculate payment split for a given amount
     * @param amount Total payment amount
     * @return sellerAmount Amount going to seller (99%)
     * @return platformAmount Amount going to platform (1%)
     */
    function calculateSplit(uint256 amount)
        external
        pure
        returns (uint256 sellerAmount, uint256 platformAmount)
    {
        platformAmount = (amount * PLATFORM_FEE_BPS) / BPS_DENOMINATOR;
        sellerAmount = amount - platformAmount;
    }
}
