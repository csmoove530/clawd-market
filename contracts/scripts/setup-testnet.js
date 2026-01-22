#!/usr/bin/env node

/**
 * Generate a temporary testnet wallet for contract deployment
 */

const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');

async function main() {
  console.log('🔑 Generating testnet deployment wallet...\n');

  // Create a random wallet
  const wallet = ethers.Wallet.createRandom();

  console.log('Testnet Deployment Wallet:');
  console.log('  Address:', wallet.address);
  console.log('  Private Key:', wallet.privateKey);
  console.log('');

  // For testnet, we can use the same address as treasury
  const treasuryAddress = '0xE3E6604323Ea5d0bF926255a72daC8c04FDc6891'; // CLAWD Wallet

  console.log('Platform Treasury:');
  console.log('  Address:', treasuryAddress);
  console.log('');

  // Create .env file
  const envPath = path.join(__dirname, '..', '.env');
  const envContent = `# Testnet Deployment Configuration
# Generated: ${new Date().toISOString()}

# Deployer wallet (testnet only - DO NOT use in production!)
DEPLOYER_PRIVATE_KEY="${wallet.privateKey}"

# Platform treasury address (receives 1% fees)
PLATFORM_TREASURY_ADDRESS="${treasuryAddress}"

# Base Sepolia RPC
BASE_RPC_URL="https://sepolia.base.org"

# IMPORTANT: Get testnet ETH for the deployer address:
# https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet
# Send to: ${wallet.address}
`;

  fs.writeFileSync(envPath, envContent);

  console.log('✅ Configuration saved to .env\n');
  console.log('📝 Next steps:\n');
  console.log('1. Get testnet ETH from faucet:');
  console.log('   https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet');
  console.log('');
  console.log('2. Send testnet ETH to deployer address:');
  console.log(`   ${wallet.address}`);
  console.log('');
  console.log('3. Deploy contract:');
  console.log('   npm run deploy:testnet');
  console.log('');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
