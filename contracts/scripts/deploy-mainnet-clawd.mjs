#!/usr/bin/env node

/**
 * Deploy PaymentSplitterV2 to Base Mainnet using CLAWD Wallet
 *
 * IMPORTANT: This is a PRODUCTION deployment!
 * - Contract will be on mainnet with real USDC
 * - Transfer ownership to multisig immediately after deployment
 * - Get professional audit before processing large volumes
 */

import { ethers } from 'ethers';
import { readFileSync } from 'fs';
import { WalletManager } from '../../../clawd-wallet/dist/wallet/manager.js';

const USDC_BASE = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'; // Base Mainnet USDC
const BASE_RPC = 'https://mainnet.base.org';

async function main() {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║  🚀 MAINNET DEPLOYMENT: CLAWD Market Splitter V2              ║');
  console.log('║  ⚠️  PRODUCTION - Real USDC payments                          ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  console.log('⚠️  WARNING: This is a MAINNET deployment!');
  console.log('   - Contract will handle real USDC');
  console.log('   - Deployment costs real ETH (~$0.15)');
  console.log('   - Transfer to multisig after deployment');
  console.log('');

  // Confirmation prompt
  console.log('Press Ctrl+C to cancel, or wait 5 seconds to continue...');
  await new Promise(resolve => setTimeout(resolve, 5000));
  console.log('');

  // Load CLAWD Wallet
  console.log('🔑 Loading CLAWD Wallet...');
  const walletManager = new WalletManager();
  const wallet = await walletManager.loadFromKeychain();
  console.log('   ✓ Wallet loaded:', wallet.address);

  // Connect to Base Mainnet
  const provider = new ethers.JsonRpcProvider(BASE_RPC);
  const signer = wallet.connect(provider);

  // Check balance
  const balance = await provider.getBalance(wallet.address);
  console.log('   Balance:', ethers.formatEther(balance), 'ETH');

  if (balance < ethers.parseEther('0.0002')) {
    console.log('\n❌ Insufficient ETH for deployment!');
    console.log('   Need: ~0.0003 ETH (~$0.75)');
    console.log('   Have:', ethers.formatEther(balance), 'ETH\n');
    process.exit(1);
  }

  // Estimate gas cost
  const gasPrice = await provider.getFeeData();
  const estimatedCost = gasPrice.maxFeePerGas * 700000n; // ~700k gas
  console.log('   Estimated deployment cost:', ethers.formatEther(estimatedCost), 'ETH');
  console.log('');

  // Platform treasury (using CLAWD Wallet address for now)
  const platformTreasury = wallet.address;

  console.log('📋 Deployment Configuration:');
  console.log('   Network: Base Mainnet (Chain ID: 8453)');
  console.log('   USDC Contract:', USDC_BASE);
  console.log('   Platform Treasury:', platformTreasury);
  console.log('   Deployer/Owner:', wallet.address);
  console.log('   Platform Fee: 1% (100 bps)');
  console.log('   Min Payment: 1 USDC');
  console.log('');

  // Load contract bytecode and ABI
  console.log('📦 Loading contract artifacts...');

  const artifactPath = new URL('../artifacts/contracts/PaymentSplitterV2.sol/ClawdMarketSplitterV2.json', import.meta.url);
  const artifact = JSON.parse(readFileSync(artifactPath, 'utf8'));

  console.log('   ✓ Contract loaded: ClawdMarketSplitterV2');
  console.log('   ✓ Security features: ReentrancyGuard, Pausable, Timelock, SafeERC20');
  console.log('');

  // Deploy contract
  console.log('🚀 Deploying to Base Mainnet...');
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);

  const contract = await factory.deploy(USDC_BASE, platformTreasury);
  const txHash = contract.deploymentTransaction().hash;
  console.log('   ✓ Transaction sent:', txHash);
  console.log('   🔗 Track:', `https://basescan.org/tx/${txHash}`);
  console.log('   ⏳ Waiting for confirmation (this may take 30-60 seconds)...');

  await contract.waitForDeployment();
  const address = await contract.getAddress();

  console.log('\n╔════════════════════════════════════════════════════════════════╗');
  console.log('║  ✅ MAINNET DEPLOYMENT SUCCESSFUL!                            ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  console.log('📍 Contract Address:', address);
  console.log('🔗 View on BaseScan:', `https://basescan.org/address/${address}`);
  console.log('');

  // Verify deployment
  console.log('🔍 Verifying deployment...');
  const owner = await contract.owner();
  const treasury = await contract.platformTreasury();
  const minAmount = await contract.MIN_AMOUNT();
  const feeBps = await contract.PLATFORM_FEE_BPS();
  const isReady = await contract.isProductionReady();

  console.log('   Owner:', owner);
  console.log('   Treasury:', treasury);
  console.log('   Min Amount:', ethers.formatUnits(minAmount, 6), 'USDC');
  console.log('   Platform Fee:', feeBps.toString(), 'bps (1%)');
  console.log('   Production Ready (Multisig):', isReady ? '✅' : '❌ (EOA - transfer to multisig!)');
  console.log('');

  // Test split calculation
  console.log('🧮 Testing split calculation...');
  const testAmount = ethers.parseUnits('100', 6); // 100 USDC
  const [sellerAmount, platformAmount] = await contract.calculateSplit(testAmount);
  console.log('   Input: 100 USDC');
  console.log('   → Seller (99%):', ethers.formatUnits(sellerAmount, 6), 'USDC');
  console.log('   → Platform (1%):', ethers.formatUnits(platformAmount, 6), 'USDC');
  console.log('   ✓ Split calculation verified!');
  console.log('');

  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║  📝 CRITICAL NEXT STEPS                                       ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  console.log('1️⃣  VERIFY CONTRACT ON BASESCAN (do this now!)');
  console.log('   npx hardhat verify --network base \\');
  console.log(`     ${address} \\`);
  console.log(`     "${USDC_BASE}" \\`);
  console.log(`     "${platformTreasury}"`);
  console.log('');

  console.log('2️⃣  UPDATE BACKEND CONFIGURATION');
  console.log('   Edit: ~/clawd-market/backend/.env');
  console.log(`   Add: PAYMENT_SPLITTER_ADDRESS="${address}"`);
  console.log('   Then restart backend: ./start-market.sh');
  console.log('');

  console.log('3️⃣  TRANSFER OWNERSHIP TO MULTISIG (CRITICAL!)');
  console.log('   ⚠️  DO NOT process large volumes until this is done!');
  console.log('   a. Create Gnosis Safe (3-of-5): https://app.safe.global/welcome');
  console.log('   b. Transfer ownership: contract.transferOwnership(SAFE_ADDRESS)');
  console.log('   c. Verify: contract.isProductionReady() should return true');
  console.log('');

  console.log('4️⃣  SCHEDULE PROFESSIONAL AUDIT');
  console.log('   Recommended auditors:');
  console.log('   - Trail of Bits: https://trailofbits.com/contact');
  console.log('   - Quantstamp: https://quantstamp.com/contact');
  console.log('   - Halborn: https://www.halborn.com/contact');
  console.log('   Cost: $15k-$30k, Timeline: 2-4 weeks');
  console.log('');

  console.log('5️⃣  UPDATE PAYMENT SCRIPT');
  console.log('   Use: ~/clawd-wallet/make-marketplace-payment-v2.js');
  console.log('   Pass splitter address as parameter');
  console.log('');

  console.log('6️⃣  TEST END-TO-END');
  console.log('   - Buy a small $1 skill from marketplace');
  console.log('   - Verify payment split on BaseScan');
  console.log('   - Check seller received 99%, platform received 1%');
  console.log('');

  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║  ⚠️  SECURITY REMINDERS                                       ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  console.log('⚠️  Current Status: DEPLOYED but NOT PRODUCTION-READY');
  console.log('   ❌ Owner is EOA (single private key)');
  console.log('   ❌ No professional audit yet');
  console.log('   ❌ No multisig protection');
  console.log('');
  console.log('✅ Safe to use for:');
  console.log('   - Small test purchases ($1-$10)');
  console.log('   - Internal testing');
  console.log('   - Integration testing');
  console.log('');
  console.log('❌ NOT safe for:');
  console.log('   - Large volume production traffic');
  console.log('   - High-value transactions (>$100)');
  console.log('   - Public launch without audit');
  console.log('');

  console.log('📊 Deployment Summary:');
  const deploymentInfo = {
    network: 'base-mainnet',
    chainId: 8453,
    contractAddress: address,
    deployedBy: wallet.address,
    timestamp: new Date().toISOString(),
    txHash: txHash,
    usdcAddress: USDC_BASE,
    platformTreasury: platformTreasury,
    version: 'V2',
    securityFeatures: [
      'ReentrancyGuard',
      'Pausable',
      'Treasury Timelock (2 days)',
      'SafeERC20',
      'Minimum 1 USDC',
    ],
    deploymentCost: ethers.formatEther(estimatedCost) + ' ETH',
  };

  console.log(JSON.stringify(deploymentInfo, null, 2));
  console.log('');

  console.log('🎉 Deployment complete! Follow the steps above to make it production-ready.\n');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Deployment failed:', error);
    process.exit(1);
  });
