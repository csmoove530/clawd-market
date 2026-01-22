// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title CLAWD Market Payment Splitter V2
 * @notice Automatically splits skill payments: 99% to seller, 1% to platform
 * @dev Designed for USDC payments on Base L2
 *
 * Security features:
 * - ReentrancyGuard: Prevents reentrancy attacks
 * - SafeERC20: Safe token transfer handling
 * - Pausable: Emergency circuit breaker
 * - Timelock: 2-day delay on treasury updates
 * - Input validation: Prevents edge cases
 *
 * IMPORTANT: Deploy with multisig as owner (3-of-5 recommended)
 */
contract ClawdMarketSplitterV2 is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // State variables
    IERC20 public immutable usdc;
    address public platformTreasury;

    // Treasury update timelock
    address public pendingTreasury;
    uint256 public treasuryUpdateTime;

    // Constants
    uint256 public constant PLATFORM_FEE_BPS = 100; // 1% = 100 basis points
    uint256 public constant BPS_DENOMINATOR = 10000;
    uint256 public constant MIN_AMOUNT = 1e6; // 1 USDC minimum (6 decimals)
    uint256 public constant TREASURY_DELAY = 2 days;

    // Events
    event PaymentSplit(
        address indexed seller,
        address indexed buyer,
        uint256 sellerAmount,
        uint256 platformAmount,
        uint256 totalAmount,
        string skillSlug
    );

    event TreasuryProposed(
        address indexed oldTreasury,
        address indexed newTreasury,
        uint256 effectiveTime
    );

    event TreasuryUpdated(
        address indexed oldTreasury,
        address indexed newTreasury
    );

    event TreasuryUpdateCancelled(address indexed cancelledTreasury);

    /**
     * @notice Contract constructor
     * @param _usdc USDC token address on Base (0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913)
     * @param _platformTreasury Initial platform treasury address (use multisig)
     */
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
     *
     * Requirements:
     * - Contract must not be paused
     * - Amount must be >= 1 USDC
     * - Seller must be valid address and not treasury
     * - Buyer must have approved this contract for USDC spend
     */
    function payForSkill(
        address seller,
        uint256 amount,
        string calldata skillSlug
    ) external nonReentrant whenNotPaused {
        // Input validation
        require(seller != address(0), "Invalid seller address");
        require(seller != platformTreasury, "Seller cannot be treasury");
        require(seller != msg.sender, "Cannot sell to yourself");
        require(amount >= MIN_AMOUNT, "Amount below minimum (1 USDC)");

        // Calculate split (99% seller, 1% platform)
        uint256 platformAmount = (amount * PLATFORM_FEE_BPS) / BPS_DENOMINATOR;
        uint256 sellerAmount = amount - platformAmount;

        // Verify split calculation is correct (sanity check)
        require(sellerAmount + platformAmount == amount, "Split calculation error");

        // Transfer USDC from buyer to this contract (atomic operation)
        usdc.safeTransferFrom(msg.sender, address(this), amount);

        // Forward to seller (99%)
        usdc.safeTransfer(seller, sellerAmount);

        // Forward to platform (1%)
        usdc.safeTransfer(platformTreasury, platformAmount);

        // Emit event for off-chain tracking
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
     * @notice Propose a new platform treasury address (step 1 of 2)
     * @param newTreasury New treasury wallet address
     * @dev Requires 2-day timelock before execution. Owner only.
     */
    function proposeTreasuryUpdate(address newTreasury) external onlyOwner {
        require(newTreasury != address(0), "Invalid treasury address");
        require(newTreasury != platformTreasury, "Same as current treasury");

        pendingTreasury = newTreasury;
        treasuryUpdateTime = block.timestamp + TREASURY_DELAY;

        emit TreasuryProposed(platformTreasury, newTreasury, treasuryUpdateTime);
    }

    /**
     * @notice Execute pending treasury update (step 2 of 2)
     * @dev Can only execute after timelock expires. Owner only.
     */
    function executeTreasuryUpdate() external onlyOwner {
        require(pendingTreasury != address(0), "No pending treasury update");
        require(block.timestamp >= treasuryUpdateTime, "Timelock not expired");

        address oldTreasury = platformTreasury;
        platformTreasury = pendingTreasury;

        // Clear pending update
        pendingTreasury = address(0);
        treasuryUpdateTime = 0;

        emit TreasuryUpdated(oldTreasury, platformTreasury);
    }

    /**
     * @notice Cancel pending treasury update
     * @dev Owner only. Can cancel before timelock expires.
     */
    function cancelTreasuryUpdate() external onlyOwner {
        require(pendingTreasury != address(0), "No pending treasury update");

        address cancelled = pendingTreasury;
        pendingTreasury = address(0);
        treasuryUpdateTime = 0;

        emit TreasuryUpdateCancelled(cancelled);
    }

    /**
     * @notice Emergency pause (stops all payments)
     * @dev Owner only. Use if exploit discovered or emergency situation.
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @notice Unpause contract (resume normal operations)
     * @dev Owner only. Only use after emergency is resolved.
     */
    function unpause() external onlyOwner {
        _unpause();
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

    /**
     * @notice Get time remaining until treasury update can be executed
     * @return seconds Number of seconds remaining (0 if ready or no pending update)
     */
    function getTreasuryUpdateDelay() external view returns (uint256) {
        if (pendingTreasury == address(0)) {
            return 0;
        }
        if (block.timestamp >= treasuryUpdateTime) {
            return 0;
        }
        return treasuryUpdateTime - block.timestamp;
    }

    /**
     * @notice Check if contract is ready for production
     * @return isReady True if owner is multisig (not EOA)
     * @dev This is a best-effort check. Review ownership manually.
     */
    function isProductionReady() external view returns (bool isReady) {
        // Check if owner has code (is a contract, likely multisig)
        address currentOwner = owner();
        uint256 size;
        assembly {
            size := extcodesize(currentOwner)
        }
        return size > 0; // True if owner is a contract
    }
}
