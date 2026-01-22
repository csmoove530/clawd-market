#!/usr/bin/env node

/**
 * Send USDC Payment on Base L2
 *
 * This script sends USDC to the recipient addresses for skill purchase
 */

import { createWalletClient, createPublicClient, http, parseUnits, formatUnits } from 'viem';
import { base } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import readline from 'readline';

// USDC Contract on Base
const USDC_CONTRACT = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';

// USDC ABI for transfer
const USDC_ABI = [
  {
    constant: false,
    inputs: [
      { name: '_to', type: 'address' },
      { name: '_value', type: 'uint256' }
    ],
    name: 'transfer',
    outputs: [{ name: '', type: 'bool' }],
    type: 'function'
  },
  {
    constant: true,
    inputs: [{ name: '_owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: 'balance', type: 'uint256' }],
    type: 'function'
  }
];

// Colors
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function prompt(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function main() {
  try {
    log('\n💸 Send USDC Payment on Base L2\n', colors.bright + colors.blue);
    log('=================================================================\n', colors.blue);

    // Get payment details
    const recipients = [
      { address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1', amount: '0.99', label: 'Seller (99%)' },
      { address: '0x0000000000000000000000000000000000000001', amount: '0.01', label: 'Treasury (1%)' }
    ];

    log('📋 Payment Details:', colors.cyan);
    for (const recipient of recipients) {
      log(`   • ${recipient.label}: ${recipient.amount} USDC`);
      log(`     → ${recipient.address}`);
    }
    log('');

    // Get private key
    log('🔑 Wallet Setup', colors.yellow);
    log('─────────────────────────────────────────────────────────────────', colors.yellow);
    log('You need to provide your wallet private key to sign transactions.\n');
    log('⚠️  SECURITY WARNING:', colors.red);
    log('  • Never share your private key with anyone');
    log('  • Make sure you trust this script');
    log('  • Consider using a test wallet for development\n', colors.reset);

    const privateKey = await prompt('Enter your private key (0x...): ');

    if (!privateKey.startsWith('0x') || privateKey.length !== 66) {
      throw new Error('Invalid private key format. Should be 0x followed by 64 hex characters.');
    }

    // Create wallet client
    const account = privateKeyToAccount(privateKey);
    const walletClient = createWalletClient({
      account,
      chain: base,
      transport: http('https://mainnet.base.org')
    });

    const publicClient = createPublicClient({
      chain: base,
      transport: http('https://mainnet.base.org')
    });

    log(`\n✓ Wallet loaded: ${account.address}`, colors.green);

    // Check USDC balance
    log('\n💰 Checking USDC balance...', colors.cyan);
    const balance = await publicClient.readContract({
      address: USDC_CONTRACT,
      abi: USDC_ABI,
      functionName: 'balanceOf',
      args: [account.address]
    });

    const balanceFormatted = formatUnits(balance, 6);
    log(`   Balance: ${balanceFormatted} USDC`, colors.green);

    const totalNeeded = recipients.reduce((sum, r) => sum + parseFloat(r.amount), 0);
    if (parseFloat(balanceFormatted) < totalNeeded) {
      throw new Error(`Insufficient balance. You need ${totalNeeded} USDC but have ${balanceFormatted} USDC.`);
    }

    log(`   Required: ${totalNeeded} USDC`, colors.green);
    log(`   Remaining after: ${(parseFloat(balanceFormatted) - totalNeeded).toFixed(6)} USDC\n`);

    // Confirm before sending
    const confirm = await prompt(`${colors.yellow}Send payments? This will cost ~$${totalNeeded} + gas fees (yes/no): ${colors.reset}`);
    if (confirm.toLowerCase() !== 'yes' && confirm.toLowerCase() !== 'y') {
      log('\n❌ Payment cancelled.\n', colors.red);
      process.exit(0);
    }

    // Send transactions
    log('\n🚀 Sending Transactions...', colors.cyan);
    log('─────────────────────────────────────────────────────────────────', colors.cyan);

    const txHashes = [];

    for (const recipient of recipients) {
      log(`\n📤 Sending ${recipient.amount} USDC to ${recipient.label}...`, colors.cyan);
      log(`   Address: ${recipient.address}`);

      const amount = parseUnits(recipient.amount, 6);

      // Send transaction
      const hash = await walletClient.writeContract({
        address: USDC_CONTRACT,
        abi: USDC_ABI,
        functionName: 'transfer',
        args: [recipient.address, amount]
      });

      log(`   ✓ Transaction sent: ${hash}`, colors.green);
      log(`   🔗 View on BaseScan: https://basescan.org/tx/${hash}`);

      // Wait for confirmation
      log(`   ⏳ Waiting for confirmation...`);
      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      if (receipt.status === 'success') {
        log(`   ✓ Confirmed! Block: ${receipt.blockNumber}`, colors.green);
        txHashes.push(hash);
      } else {
        throw new Error(`Transaction failed: ${hash}`);
      }
    }

    // Success!
    log('\n=================================================================', colors.bright + colors.green);
    log('✅ PAYMENTS SENT SUCCESSFULLY!', colors.bright + colors.green);
    log('=================================================================\n', colors.bright + colors.green);

    log('Transaction Hashes:', colors.cyan);
    for (let i = 0; i < txHashes.length; i++) {
      log(`   ${i + 1}. ${txHashes[i]}`);
      log(`      https://basescan.org/tx/${txHashes[i]}\n`);
    }

    log('Next step:', colors.yellow);
    log('   Use this transaction hash in the real-payment-test.js script to download your skill!\n');
    log(`   Transaction hash to use: ${txHashes[0]}\n`, colors.bright);

  } catch (error) {
    log(`\n❌ Error: ${error.message}\n`, colors.red);
    if (error.stack) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

main();
