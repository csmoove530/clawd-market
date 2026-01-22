import { ethers } from "hardhat";

async function main() {
  console.log("Deploying CLAWD Market Payment Splitter...\n");

  // Base Mainnet USDC contract
  const USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

  // Platform treasury - UPDATE THIS WITH YOUR ACTUAL TREASURY WALLET
  const PLATFORM_TREASURY = process.env.PLATFORM_TREASURY_ADDRESS;

  if (!PLATFORM_TREASURY) {
    throw new Error("PLATFORM_TREASURY_ADDRESS not set in .env");
  }

  console.log("Configuration:");
  console.log("  USDC Contract:", USDC_ADDRESS);
  console.log("  Platform Treasury:", PLATFORM_TREASURY);
  console.log("");

  // Get deployer account
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "ETH\n");

  // Deploy contract
  const ClawdMarketSplitter = await ethers.getContractFactory("ClawdMarketSplitter");
  const splitter = await ClawdMarketSplitter.deploy(USDC_ADDRESS, PLATFORM_TREASURY);

  await splitter.waitForDeployment();

  const address = await splitter.getAddress();

  console.log("✅ ClawdMarketSplitter deployed to:", address);
  console.log("\nNext steps:");
  console.log("1. Update backend/.env with:");
  console.log(`   PAYMENT_SPLITTER_ADDRESS="${address}"`);
  console.log("\n2. Verify contract on BaseScan:");
  console.log(`   npx hardhat verify --network base ${address} "${USDC_ADDRESS}" "${PLATFORM_TREASURY}"`);
  console.log("\n3. Update payment script to use the splitter contract");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
