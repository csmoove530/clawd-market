#!/usr/bin/env node

/**
 * Real Payment Test - Buy obsidian-file-to-skill with actual USDC on Base L2
 *
 * This script helps you make a real payment and download your skill.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_BASE = 'http://localhost:3000/api/v1';

// Colors for output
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

// Prompt user for input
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
    log('\n🛒 Real Payment Test - Buy obsidian-file-to-skill\n', colors.bright + colors.blue);
    log('=================================================================\n', colors.blue);

    // Step 1: Search for the skill
    log('🔍 Step 1: Searching for skill...', colors.cyan);
    const searchResponse = await fetch(`${API_BASE}/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'obsidian markdown converter', limit: 1 }),
    });

    if (!searchResponse.ok) {
      throw new Error('Search failed');
    }

    const searchResults = await searchResponse.json();
    if (searchResults.results.length === 0) {
      throw new Error('Skill not found! Make sure it is published first.');
    }

    const skill = searchResults.results[0];
    log(`   ✓ Found: ${skill.name}`, colors.green);
    log(`   💰 Price: $${skill.price_usdc} USDC`);
    log(`   🎯 Relevance: ${skill.relevance_score}\n`);

    // Step 2: Get payment requirements (x402)
    log('💳 Step 2: Getting payment requirements...', colors.cyan);
    const x402Response = await fetch(`${API_BASE}/x402/skills/${skill.slug}`, {
      method: 'GET',
    });

    if (x402Response.status !== 402) {
      throw new Error(`Expected 402, got ${x402Response.status}`);
    }

    const paymentRequest = await x402Response.json();
    log(`   ✓ 402 Payment Required`, colors.green);
    log(`   💵 Total Amount: $${paymentRequest.price} USDC`);
    log(`   📊 Payment Split:`);

    for (const recipient of paymentRequest.recipients) {
      const recipientAmount = (parseFloat(paymentRequest.price) * recipient.bps / 10000).toFixed(2);
      const percentage = (recipient.bps / 100).toFixed(1);
      log(`      • ${recipient.address.slice(0, 10)}... → $${recipientAmount} (${percentage}%)`);
    }
    log('');

    // Step 3: Show payment instructions
    log('⚡ Step 3: Make Payment on Base L2', colors.bright + colors.yellow);
    log('─────────────────────────────────────────────────────────────────', colors.yellow);
    log('\nYou need to send USDC on Base L2 to the following addresses:\n');

    const recipientsWithAmounts = paymentRequest.recipients.map(r => ({
      address: r.address,
      amount: (parseFloat(paymentRequest.price) * r.bps / 10000).toFixed(2)
    }));

    for (const recipient of recipientsWithAmounts) {
      log(`   ${recipient.address}`, colors.bright);
      log(`   Amount: ${recipient.amount} USDC\n`);
    }

    log('You can use:', colors.yellow);
    log('  • Coinbase Wallet');
    log('  • MetaMask');
    log('  • Any Base-compatible wallet\n');

    log('IMPORTANT:', colors.bright + colors.red);
    log('  • Network: Base (Chain ID: 8453)');
    log('  • Token: USDC (0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913)');
    log('  • Send the EXACT amount shown above');
    log('  • You need to make TWO transactions (seller + platform fee)\n', colors.reset);

    const proceed = await prompt(`${colors.green}Have you made the payment? (yes/no): ${colors.reset}`);

    if (proceed.toLowerCase() !== 'yes' && proceed.toLowerCase() !== 'y') {
      log('\n❌ Payment cancelled. Come back when you have made the payment!\n', colors.red);
      process.exit(0);
    }

    // Step 4: Get transaction hash
    log('\n📝 Step 4: Enter transaction hash', colors.cyan);
    const txHash = await prompt('Transaction hash (0x...): ');

    if (!txHash.startsWith('0x') || txHash.length !== 66) {
      throw new Error('Invalid transaction hash format');
    }

    log(`\n   ✓ Transaction hash received: ${txHash.slice(0, 20)}...`, colors.green);

    // Step 5: Download with payment proof
    log('\n📥 Step 5: Downloading skill with payment proof...', colors.cyan);
    const downloadResponse = await fetch(`${API_BASE}/x402/skills/${skill.slug}`, {
      method: 'GET',
      headers: {
        'x-payment-proof': txHash,
      },
    });

    if (!downloadResponse.ok) {
      const error = await downloadResponse.json();
      throw new Error(`Download failed: ${JSON.stringify(error, null, 2)}`);
    }

    // Save the skill file
    const installDir = path.join(__dirname, 'real-installation');
    if (!fs.existsSync(installDir)) {
      fs.mkdirSync(installDir, { recursive: true });
    }

    const skillBuffer = Buffer.from(await downloadResponse.arrayBuffer());
    const fileName = `${skill.slug}.zip`;
    const filePath = path.join(installDir, fileName);
    fs.writeFileSync(filePath, skillBuffer);

    const sizeKB = (skillBuffer.length / 1024).toFixed(2);
    log(`   ✓ Downloaded ${sizeKB} KB`, colors.green);
    log(`   ✓ Saved to: ${filePath}\n`);

    // Success!
    log('=================================================================', colors.bright + colors.green);
    log('✅ REAL PAYMENT TEST SUCCESSFUL!', colors.bright + colors.green);
    log('=================================================================\n', colors.bright + colors.green);

    log('🎉 You successfully purchased obsidian-file-to-skill!', colors.green);
    log(`   • Paid: $${skill.price_usdc} USDC on Base L2`);
    log(`   • Transaction: ${txHash}`);
    log(`   • File: ${filePath}\n`);

    log('Next steps:', colors.cyan);
    log(`   • Unzip the file: unzip ${filePath}`);
    log('   • Install the skill in Claude Code');
    log(`   • View transaction on BaseScan: https://basescan.org/tx/${txHash}\n`);

  } catch (error) {
    log(`\n❌ Error: ${error.message}\n`, colors.red);
    if (error.stack) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

main();
