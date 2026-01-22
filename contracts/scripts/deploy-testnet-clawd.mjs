#!/usr/bin/env node

/**
 * Deploy PaymentSplitterV2 to Base Sepolia using CLAWD Wallet
 */

import { ethers } from 'ethers';
import { readFileSync } from 'fs';
import { WalletManager } from '../../../clawd-wallet/dist/wallet/manager.js';

const USDC_SEPOLIA = '0x036CbD53842c5426634e7929541eC2318f3dCF7e'; // Base Sepolia USDC
const BASE_SEPOLIA_RPC = 'https://sepolia.base.org';

async function main() {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║  Deploying CLAWD Market Splitter V2 to Base Sepolia           ║');
  console.log('║  Using CLAWD Wallet for deployment                            ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  // Load CLAWD Wallet
  console.log('🔑 Loading CLAWD Wallet...');
  const walletManager = new WalletManager();
  const wallet = await walletManager.loadFromKeychain();
  console.log('   ✓ Wallet loaded:', wallet.address);

  // Connect to Base Sepolia
  const provider = new ethers.JsonRpcProvider(BASE_SEPOLIA_RPC);
  const signer = wallet.connect(provider);

  // Check balance
  const balance = await provider.getBalance(wallet.address);
  console.log('   Balance:', ethers.formatEther(balance), 'ETH\n');

  if (balance === 0n) {
    console.log('❌ No testnet ETH! Get some from the faucet:');
    console.log('   https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet');
    console.log(`   Send to: ${wallet.address}\n`);
    process.exit(1);
  }

  // Platform treasury (using CLAWD Wallet address)
  const platformTreasury = wallet.address;

  console.log('📋 Configuration:');
  console.log('   USDC (Sepolia):', USDC_SEPOLIA);
  console.log('   Platform Treasury:', platformTreasury);
  console.log('   Network: Base Sepolia (84532)');
  console.log('');

  // Load contract bytecode and ABI
  console.log('📦 Loading contract artifacts...');

  // Read the compiled contract
  const artifactPath = new URL('../artifacts/contracts/PaymentSplitterV2.sol/ClawdMarketSplitterV2.json', import.meta.url);
  const artifact = JSON.parse(readFileSync(artifactPath, 'utf8'));

  console.log('   ✓ Contract loaded: ClawdMarketSplitterV2\n');

  // Deploy contract
  console.log('🚀 Deploying contract...');
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);

  const contract = await factory.deploy(USDC_SEPOLIA, platformTreasury);
  console.log('   ⏳ Transaction sent:', contract.deploymentTransaction().hash);
  console.log('   ⏳ Waiting for confirmation...');

  await contract.waitForDeployment();
  const address = await contract.getAddress();

  console.log('\n╔════════════════════════════════════════════════════════════════╗');
  console.log('║  ✅ DEPLOYMENT SUCCESSFUL!                                     ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  console.log('📍 Contract Address:', address);
  console.log('');

  // Verify deployment
  console.log('🔍 Verifying deployment...');
  const owner = await contract.owner();
  const treasury = await contract.platformTreasury();
  const minAmount = await contract.MIN_AMOUNT();
  const feeBps = await contract.PLATFORM_FEE_BPS();

  console.log('   Owner:', owner);
  console.log('   Treasury:', treasury);
  console.log('   Min Amount:', ethers.formatUnits(minAmount, 6), 'USDC');
  console.log('   Platform Fee:', feeBps.toString(), 'bps (1%)');
  console.log('');

  // Test split calculation
  console.log('🧮 Testing split calculation...');
  const testAmount = ethers.parseUnits('10', 6); // 10 USDC
  const [sellerAmount, platformAmount] = await contract.calculateSplit(testAmount);
  console.log('   Input: 10 USDC');
  console.log('   Seller (99%):', ethers.formatUnits(sellerAmount, 6), 'USDC');
  console.log('   Platform (1%):', ethers.formatUnits(platformAmount, 6), 'USDC');
  console.log('');

  console.log('📝 Next Steps:\n');
  console.log('1️⃣  View on BaseScan (Sepolia):');
  console.log(`   https://sepolia.basescan.org/address/${address}\n`);

  console.log('2️⃣  Verify contract on BaseScan:');
  console.log(`   npx hardhat verify --network baseSepolia ${address} \\`);
  console.log(`     "${USDC_SEPOLIA}" \\`);
  console.log(`     "${platformTreasury}"\n`);

  console.log('3️⃣  Test a payment:');
  console.log('   Get testnet USDC from faucet');
  console.log('   Approve splitter to spend USDC');
  console.log('   Call payForSkill()\n');

  console.log('4️⃣  If tests pass, deploy to mainnet:');
  console.log('   npm run deploy:v2\n');

  console.log('✨ Testnet deployment complete!\n');

  // Save deployment info
  const deploymentInfo = {
    network: 'base-sepolia',
    chainId: 84532,
    contractAddress: address,
    deployedBy: wallet.address,
    timestamp: new Date().toISOString(),
    usdcAddress: USDC_SEPOLIA,
    platformTreasury: platformTreasury,
    version: 'V2',
    txHash: contract.deploymentTransaction().hash,
  };

  console.log('💾 Deployment Info:');
  console.log(JSON.stringify(deploymentInfo, null, 2));
  console.log('');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Deployment failed:', error);
    process.exit(1);
  });
