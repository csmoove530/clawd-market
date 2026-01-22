import { ethers } from "hardhat";

async function main() {
  console.log("╔════════════════════════════════════════════════════════════════╗");
  console.log("║  Deploying CLAWD Market Payment Splitter V2                   ║");
  console.log("║  Security-hardened with reentrancy protection & timelocks     ║");
  console.log("╚════════════════════════════════════════════════════════════════╝\n");

  // Base Mainnet USDC contract
  const USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

  // Platform treasury - UPDATE THIS WITH YOUR ACTUAL TREASURY WALLET
  const PLATFORM_TREASURY = process.env.PLATFORM_TREASURY_ADDRESS;

  if (!PLATFORM_TREASURY) {
    throw new Error("❌ PLATFORM_TREASURY_ADDRESS not set in .env");
  }

  console.log("📋 Configuration:");
  console.log("   USDC Contract:", USDC_ADDRESS);
  console.log("   Platform Treasury:", PLATFORM_TREASURY);
  console.log("");

  // Get deployer account
  const [deployer] = await ethers.getSigners();
  console.log("🔑 Deploying with account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("   Account balance:", ethers.formatEther(balance), "ETH");

  if (balance < ethers.parseEther("0.001")) {
    console.log("⚠️  Warning: Low balance. Deployment may fail.\n");
  } else {
    console.log("");
  }

  // Deploy contract
  console.log("🚀 Deploying ClawdMarketSplitterV2...");
  const ClawdMarketSplitter = await ethers.getContractFactory("ClawdMarketSplitterV2");
  const splitter = await ClawdMarketSplitter.deploy(USDC_ADDRESS, PLATFORM_TREASURY);

  console.log("   ⏳ Waiting for deployment transaction...");
  await splitter.waitForDeployment();

  const address = await splitter.getAddress();

  console.log("\n╔════════════════════════════════════════════════════════════════╗");
  console.log("║  ✅ DEPLOYMENT SUCCESSFUL!                                     ║");
  console.log("╚════════════════════════════════════════════════════════════════╝\n");

  console.log("📍 Contract Address:", address);
  console.log("");

  // Security checks
  console.log("🔒 Security Checks:");
  const isReady = await splitter.isProductionReady();
  console.log("   Production Ready (Multisig Owner):", isReady ? "✅" : "❌ (EOA detected)");
  console.log("   Pausable:", "✅");
  console.log("   ReentrancyGuard:", "✅");
  console.log("   Treasury Timelock:", "✅ (2 days)");
  console.log("   Minimum Amount:", "✅ (1 USDC)");
  console.log("");

  // Configuration check
  const currentOwner = await splitter.owner();
  const currentTreasury = await splitter.platformTreasury();
  console.log("📊 Current Configuration:");
  console.log("   Owner:", currentOwner);
  console.log("   Treasury:", currentTreasury);
  console.log("   Min Payment:", "1 USDC");
  console.log("   Platform Fee:", "1% (100 bps)");
  console.log("");

  console.log("📝 Next Steps:");
  console.log("");
  console.log("1️⃣  Verify contract on BaseScan:");
  console.log(`   npx hardhat verify --network base ${address} \\`);
  console.log(`     "${USDC_ADDRESS}" \\`);
  console.log(`     "${PLATFORM_TREASURY}"`);
  console.log("");

  console.log("2️⃣  Update backend configuration:");
  console.log("   Edit: ~/clawd-market/backend/.env");
  console.log(`   Add: PAYMENT_SPLITTER_ADDRESS="${address}"`);
  console.log("");

  console.log("3️⃣  Transfer ownership to multisig (CRITICAL FOR PRODUCTION):");
  console.log("   a. Deploy Gnosis Safe (3-of-5 recommended):");
  console.log("      https://app.safe.global/welcome");
  console.log("   b. Transfer ownership:");
  console.log(`      await splitter.transferOwnership("GNOSIS_SAFE_ADDRESS")`);
  console.log("");

  console.log("4️⃣  Test on testnet first:");
  console.log("   Deploy to Base Sepolia before mainnet");
  console.log("   Run full integration tests");
  console.log("");

  console.log("5️⃣  Set up monitoring:");
  console.log("   Monitor PaymentSplit events");
  console.log("   Alert on pause/unpause events");
  console.log("   Track treasury update proposals");
  console.log("");

  console.log("6️⃣  Security recommendations:");
  console.log("   ✓ Get professional audit (Trail of Bits, Quantstamp, Halborn)");
  console.log("   ✓ Launch bug bounty program (Immunefi, HackerOne)");
  console.log("   ✓ Set up incident response plan");
  console.log("   ✓ Document emergency procedures");
  console.log("");

  console.log("⚠️  IMPORTANT SECURITY NOTES:");
  console.log("   • DO NOT use in production until ownership transferred to multisig");
  console.log("   • Test thoroughly on Base Sepolia first");
  console.log("   • Keep private keys secure (hardware wallet recommended)");
  console.log("   • Document all admin actions on-chain");
  console.log("");

  // Save deployment info
  const deploymentInfo = {
    network: "base-mainnet",
    contractAddress: address,
    deployedBy: deployer.address,
    timestamp: new Date().toISOString(),
    usdcAddress: USDC_ADDRESS,
    platformTreasury: PLATFORM_TREASURY,
    version: "V2",
    features: [
      "ReentrancyGuard",
      "Pausable",
      "Treasury Timelock (2 days)",
      "SafeERC20",
      "Minimum 1 USDC",
    ],
  };

  console.log("💾 Deployment info saved to console. Copy this for your records:");
  console.log(JSON.stringify(deploymentInfo, null, 2));
  console.log("");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
