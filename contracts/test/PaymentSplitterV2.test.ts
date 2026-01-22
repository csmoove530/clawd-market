import { expect } from "chai";
import { ethers } from "hardhat";
import { ClawdMarketSplitterV2, IERC20 } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("ClawdMarketSplitterV2", function () {
  let splitter: ClawdMarketSplitterV2;
  let usdc: IERC20;
  let owner: SignerWithAddress;
  let treasury: SignerWithAddress;
  let seller: SignerWithAddress;
  let buyer: SignerWithAddress;
  let attacker: SignerWithAddress;

  const USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"; // Base mainnet
  const ONE_USDC = ethers.parseUnits("1", 6);
  const TEN_USDC = ethers.parseUnits("10", 6);
  const TREASURY_DELAY = 2 * 24 * 60 * 60; // 2 days

  beforeEach(async function () {
    [owner, treasury, seller, buyer, attacker] = await ethers.getSigners();

    // Deploy contract
    const SplitterFactory = await ethers.getContractFactory("ClawdMarketSplitterV2");
    splitter = await SplitterFactory.deploy(USDC_ADDRESS, treasury.address);
    await splitter.waitForDeployment();

    usdc = await ethers.getContractAt("IERC20", USDC_ADDRESS);
  });

  describe("Deployment", function () {
    it("Should set correct USDC address", async function () {
      expect(await splitter.usdc()).to.equal(USDC_ADDRESS);
    });

    it("Should set correct initial treasury", async function () {
      expect(await splitter.platformTreasury()).to.equal(treasury.address);
    });

    it("Should set owner correctly", async function () {
      expect(await splitter.owner()).to.equal(owner.address);
    });

    it("Should reject zero address USDC", async function () {
      const SplitterFactory = await ethers.getContractFactory("ClawdMarketSplitterV2");
      await expect(
        SplitterFactory.deploy(ethers.ZeroAddress, treasury.address)
      ).to.be.revertedWith("Invalid USDC address");
    });

    it("Should reject zero address treasury", async function () {
      const SplitterFactory = await ethers.getContractFactory("ClawdMarketSplitterV2");
      await expect(
        SplitterFactory.deploy(USDC_ADDRESS, ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid treasury address");
    });
  });

  describe("payForSkill", function () {
    beforeEach(async function () {
      // Assume buyer has USDC and has approved splitter
      // Note: In actual tests, you'd need to get real USDC or use mocks
    });

    it("Should reject zero seller address", async function () {
      await expect(
        splitter.connect(buyer).payForSkill(ethers.ZeroAddress, ONE_USDC, "test-skill")
      ).to.be.revertedWith("Invalid seller address");
    });

    it("Should reject seller == treasury", async function () {
      await expect(
        splitter.connect(buyer).payForSkill(treasury.address, ONE_USDC, "test-skill")
      ).to.be.revertedWith("Seller cannot be treasury");
    });

    it("Should reject seller == buyer", async function () {
      await expect(
        splitter.connect(buyer).payForSkill(buyer.address, ONE_USDC, "test-skill")
      ).to.be.revertedWith("Cannot sell to yourself");
    });

    it("Should reject amount below minimum", async function () {
      const belowMin = ethers.parseUnits("0.99", 6); // 0.99 USDC
      await expect(
        splitter.connect(buyer).payForSkill(seller.address, belowMin, "test-skill")
      ).to.be.revertedWith("Amount below minimum (1 USDC)");
    });

    it("Should accept exactly 1 USDC", async function () {
      // This test requires USDC mocking or forked mainnet
      // Placeholder for integration test
    });

    it("Should split payment correctly (99% seller, 1% platform)", async function () {
      const amount = TEN_USDC;
      const [sellerAmount, platformAmount] = await splitter.calculateSplit(amount);

      expect(sellerAmount).to.equal(ethers.parseUnits("9.90", 6));
      expect(platformAmount).to.equal(ethers.parseUnits("0.10", 6));
      expect(sellerAmount + platformAmount).to.equal(amount);
    });

    it("Should emit PaymentSplit event", async function () {
      // Requires USDC mocking - placeholder
    });

    it("Should fail when paused", async function () {
      await splitter.connect(owner).pause();

      await expect(
        splitter.connect(buyer).payForSkill(seller.address, ONE_USDC, "test-skill")
      ).to.be.revertedWithCustomError(splitter, "EnforcedPause");
    });
  });

  describe("Reentrancy Protection", function () {
    it("Should prevent reentrancy attacks", async function () {
      // This test requires deploying a malicious contract that attempts reentrancy
      // The nonReentrant modifier should prevent it
      // Placeholder for specialized test
    });
  });

  describe("Treasury Management", function () {
    it("Should propose treasury update", async function () {
      const newTreasury = attacker.address;

      await expect(splitter.connect(owner).proposeTreasuryUpdate(newTreasury))
        .to.emit(splitter, "TreasuryProposed")
        .withArgs(treasury.address, newTreasury, await time.latest() + TREASURY_DELAY);

      expect(await splitter.pendingTreasury()).to.equal(newTreasury);
    });

    it("Should reject zero address in proposal", async function () {
      await expect(
        splitter.connect(owner).proposeTreasuryUpdate(ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid treasury address");
    });

    it("Should reject same treasury in proposal", async function () {
      await expect(
        splitter.connect(owner).proposeTreasuryUpdate(treasury.address)
      ).to.be.revertedWith("Same as current treasury");
    });

    it("Should reject non-owner proposal", async function () {
      await expect(
        splitter.connect(attacker).proposeTreasuryUpdate(attacker.address)
      ).to.be.revertedWithCustomError(splitter, "OwnableUnauthorizedAccount");
    });

    it("Should reject execution before timelock", async function () {
      const newTreasury = attacker.address;
      await splitter.connect(owner).proposeTreasuryUpdate(newTreasury);

      await expect(
        splitter.connect(owner).executeTreasuryUpdate()
      ).to.be.revertedWith("Timelock not expired");
    });

    it("Should execute treasury update after timelock", async function () {
      const newTreasury = attacker.address;
      await splitter.connect(owner).proposeTreasuryUpdate(newTreasury);

      // Fast forward 2 days
      await time.increase(TREASURY_DELAY);

      await expect(splitter.connect(owner).executeTreasuryUpdate())
        .to.emit(splitter, "TreasuryUpdated")
        .withArgs(treasury.address, newTreasury);

      expect(await splitter.platformTreasury()).to.equal(newTreasury);
      expect(await splitter.pendingTreasury()).to.equal(ethers.ZeroAddress);
    });

    it("Should cancel pending treasury update", async function () {
      const newTreasury = attacker.address;
      await splitter.connect(owner).proposeTreasuryUpdate(newTreasury);

      await expect(splitter.connect(owner).cancelTreasuryUpdate())
        .to.emit(splitter, "TreasuryUpdateCancelled")
        .withArgs(newTreasury);

      expect(await splitter.pendingTreasury()).to.equal(ethers.ZeroAddress);
      expect(await splitter.platformTreasury()).to.equal(treasury.address); // Unchanged
    });

    it("Should reject cancel with no pending update", async function () {
      await expect(
        splitter.connect(owner).cancelTreasuryUpdate()
      ).to.be.revertedWith("No pending treasury update");
    });
  });

  describe("Pause/Unpause", function () {
    it("Should allow owner to pause", async function () {
      await splitter.connect(owner).pause();
      expect(await splitter.paused()).to.be.true;
    });

    it("Should allow owner to unpause", async function () {
      await splitter.connect(owner).pause();
      await splitter.connect(owner).unpause();
      expect(await splitter.paused()).to.be.false;
    });

    it("Should reject non-owner pause", async function () {
      await expect(
        splitter.connect(attacker).pause()
      ).to.be.revertedWithCustomError(splitter, "OwnableUnauthorizedAccount");
    });

    it("Should reject non-owner unpause", async function () {
      await splitter.connect(owner).pause();
      await expect(
        splitter.connect(attacker).unpause()
      ).to.be.revertedWithCustomError(splitter, "OwnableUnauthorizedAccount");
    });
  });

  describe("Helper Functions", function () {
    it("Should calculate split correctly", async function () {
      const testCases = [
        { amount: "1", seller: "0.99", platform: "0.01" },
        { amount: "10", seller: "9.90", platform: "0.10" },
        { amount: "100", seller: "99.00", platform: "1.00" },
        { amount: "1000", seller: "990.00", platform: "10.00" },
      ];

      for (const tc of testCases) {
        const amount = ethers.parseUnits(tc.amount, 6);
        const [sellerAmount, platformAmount] = await splitter.calculateSplit(amount);

        expect(sellerAmount).to.equal(ethers.parseUnits(tc.seller, 6));
        expect(platformAmount).to.equal(ethers.parseUnits(tc.platform, 6));
      }
    });

    it("Should return correct treasury update delay", async function () {
      // No pending update
      expect(await splitter.getTreasuryUpdateDelay()).to.equal(0);

      // Propose update
      await splitter.connect(owner).proposeTreasuryUpdate(attacker.address);
      let delay = await splitter.getTreasuryUpdateDelay();
      expect(delay).to.be.closeTo(BigInt(TREASURY_DELAY), BigInt(5)); // Within 5 seconds

      // After timelock
      await time.increase(TREASURY_DELAY);
      expect(await splitter.getTreasuryUpdateDelay()).to.equal(0);
    });

    it("Should detect EOA owner (not production ready)", async function () {
      // Owner is EOA (has no code)
      expect(await splitter.isProductionReady()).to.be.false;
    });

    it("Should detect multisig owner (production ready)", async function () {
      // Deploy a mock multisig (any contract)
      const MockMultisig = await ethers.getContractFactory("ClawdMarketSplitterV2");
      const mockMultisig = await MockMultisig.deploy(USDC_ADDRESS, treasury.address);

      // Transfer ownership to contract
      await splitter.connect(owner).transferOwnership(await mockMultisig.getAddress());

      // Should now be production ready
      expect(await splitter.isProductionReady()).to.be.true;
    });
  });

  describe("Edge Cases", function () {
    it("Should handle maximum uint256 amount calculation without overflow", async function () {
      const maxAmount = ethers.MaxUint256;
      const [sellerAmount, platformAmount] = await splitter.calculateSplit(maxAmount);

      // Should not revert, and sum should equal input
      expect(sellerAmount + platformAmount).to.equal(maxAmount);
    });

    it("Should handle minimum amount (1 USDC) correctly", async function () {
      const [sellerAmount, platformAmount] = await splitter.calculateSplit(ONE_USDC);

      expect(sellerAmount).to.equal(ethers.parseUnits("0.99", 6));
      expect(platformAmount).to.equal(ethers.parseUnits("0.01", 6));
    });
  });

  describe("Gas Optimization", function () {
    it("Should use reasonable gas for payment", async function () {
      // Placeholder for gas benchmarking
      // Target: <150k gas per payForSkill call
    });
  });
});
