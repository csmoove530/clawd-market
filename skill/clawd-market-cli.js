#!/usr/bin/env node

/**
 * CLAWD Market CLI - Browse and purchase Claude Code skills
 */

import readline from 'readline';
import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_BASE = process.env.CLAWD_MARKET_URL || 'http://localhost:3000/api/v1';

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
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

async function searchSkills(query) {
  log(`\n🔍 Searching for: "${query}"\n`, colors.cyan);

  const response = await fetch(`${API_BASE}/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, limit: 10 })
  });

  if (!response.ok) {
    throw new Error('Search failed');
  }

  const data = await response.json();

  if (data.results.length === 0) {
    log('No skills found. Try a different search term.\n', colors.yellow);
    return null;
  }

  // Display results
  log('📚 Available Skills:\n', colors.bright);

  data.results.forEach((skill, index) => {
    log(`${index + 1}. ${skill.name}`, colors.bright + colors.cyan);
    log(`   ${skill.description}`, colors.dim);
    log(`   💰 Price: $${skill.price_usdc} USDC  |  ⭐ ${skill.rating} (${skill.review_count} reviews)  |  📥 ${skill.download_count} downloads`);
    log(`   🎯 Match: ${(skill.relevance_score * 100).toFixed(0)}%\n`);
  });

  if (data.recommendation) {
    log(`💡 Top Pick: ${data.recommendation}`, colors.green);
    if (data.recommendation_reason) {
      log(`   ${data.recommendation_reason}`, colors.dim);
    }
    log('');
  }

  return data.results;
}

async function getSkillDetails(slug) {
  const response = await fetch(`${API_BASE}/skills/${slug}`);

  if (!response.ok) {
    throw new Error('Failed to get skill details');
  }

  return await response.json();
}

async function purchaseSkill(slug, skillName, price) {
  log(`\n💳 Purchase: ${skillName}\n`, colors.bright + colors.cyan);
  log('─────────────────────────────────────────────────────────────────', colors.cyan);

  // Step 1: Get payment requirements (x402)
  log('\n📋 Getting payment details...', colors.cyan);
  const x402Response = await fetch(`${API_BASE}/x402/skills/${slug}`);

  if (x402Response.status !== 402) {
    throw new Error(`Expected 402, got ${x402Response.status}`);
  }

  const paymentRequest = await x402Response.json();

  log(`   ✓ 402 Payment Required`, colors.green);
  log(`   💵 Total: $${paymentRequest.price} USDC on Base L2\n`);

  log('Payment Split:', colors.yellow);
  for (const recipient of paymentRequest.recipients) {
    const recipientAmount = (parseFloat(paymentRequest.price) * recipient.bps / 10000).toFixed(2);
    const percentage = (recipient.bps / 100).toFixed(1);
    const label = recipient.bps === 9900 ? 'Seller' : 'Platform Fee';
    log(`   • ${label} (${percentage}%): $${recipientAmount}`);
    log(`     → ${recipient.address}`, colors.dim);
  }
  log('');

  // Step 2: Check if CLAWD wallet is available
  const hasClawdWallet = await checkClawdWallet();

  if (hasClawdWallet) {
    log('🦁 CLAWD Wallet detected!\n', colors.bright + colors.green);
    log('Payment Options:\n', colors.cyan);
    log('  1. Pay with CLAWD Wallet (recommended)', colors.green);
    log('  2. Pay manually with another wallet\n');

    const choice = await prompt('Choose payment method (1 or 2): ');

    if (choice === '1') {
      return await payWithClawdWallet(slug, skillName, paymentRequest);
    } else if (choice !== '2') {
      log('\n❌ Invalid choice. Defaulting to manual payment.\n', colors.yellow);
    }
  } else {
    log('ℹ️  CLAWD Wallet not detected. Using manual payment.\n', colors.yellow);
    log('   💡 Tip: Install CLAWD Wallet for easier payments!\n', colors.dim);
  }

  // Manual payment flow
  log('📝 Manual Payment Instructions:\n', colors.yellow);
  log('To complete your purchase, send USDC on Base L2 to:');
  log('');

  for (const recipient of paymentRequest.recipients) {
    const recipientAmount = (parseFloat(paymentRequest.price) * recipient.bps / 10000).toFixed(2);
    log(`   ${recipient.address}`, colors.bright);
    log(`   Amount: ${recipientAmount} USDC\n`);
  }

  log('Network Details:', colors.cyan);
  log(`   • Network: Base (Chain ID: 8453)`);
  log(`   • Token: USDC (0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913)`);
  log(`   • You can use: Coinbase Wallet, MetaMask, or any Base-compatible wallet\n`);

  const txHash = await prompt('Enter transaction hash after payment (0x...): ');

  if (!txHash.startsWith('0x')) {
    throw new Error('Invalid transaction hash');
  }

  // Download with payment proof
  return await downloadSkill(slug, skillName, txHash);
}

async function checkClawdWallet() {
  try {
    const { execSync } = await import('child_process');
    const homeDir = process.env.HOME;
    const walletDir = `${homeDir}/clawd-wallet`;

    // Check if clawd-wallet directory exists
    execSync(`test -d ${walletDir}`, { stdio: 'ignore', shell: '/bin/bash' });

    // Try to run clawd status
    execSync(`node ${walletDir}/dist/cli/index.js status > /dev/null 2>&1`, {
      stdio: 'ignore',
      shell: '/bin/bash',
      timeout: 5000
    });

    return true;
  } catch {
    return false;
  }
}

async function payWithClawdWallet(slug, skillName, paymentRequest) {
  log('🦁 Using CLAWD Wallet\n', colors.bright + colors.cyan);
  log('─────────────────────────────────────────────────────────────────', colors.cyan);

  const { execSync } = await import('child_process');

  // Get wallet info
  log('\n📋 Wallet Information:', colors.cyan);
  log('   Loading from CLAWD Wallet...', colors.dim);

  try {
    const homeDir = process.env.HOME;
    const nodePath = '/usr/local/bin/node';
    const walletCliPath = `${homeDir}/clawd-wallet/dist/cli/index.js`;

    // Get status info (includes address)
    let statusOutput;
    try {
      statusOutput = execSync(`${nodePath} ${walletCliPath} status 2>&1`, {
        encoding: 'utf-8',
        shell: '/bin/bash',
        timeout: 15000,
        env: { ...process.env, PATH: '/usr/local/bin:/usr/bin:/bin' }
      });
    } catch (execError) {
      // execSync can throw but still have output
      statusOutput = execError.stdout || execError.stderr || '';
      if (!statusOutput) {
        throw new Error('Could not execute status command');
      }
    }

    // Extract address (handles both single line and multi-line format)
    const addressMatch = statusOutput.match(/Address:\s*(0x[a-fA-F0-9]{40})/);
    const address = addressMatch ? addressMatch[1] : null;

    if (!address) {
      throw new Error('Could not find wallet address in status output');
    }

    log(`\r   Wallet: ${address}`, colors.dim);

    // Wait a moment before balance call to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Get balance with retry logic
    let balance = null;
    let attempts = 0;
    const maxAttempts = 3;

    while (!balance && attempts < maxAttempts) {
      attempts++;

      try {
        let balanceOutput;
        try {
          balanceOutput = execSync(`${nodePath} ${walletCliPath} balance 2>&1`, {
            encoding: 'utf-8',
            shell: '/bin/bash',
            timeout: 20000,
            env: { ...process.env, PATH: '/usr/local/bin:/usr/bin:/bin' }
          });
        } catch (execError) {
          // execSync can throw but still have output - check stdout/stderr
          balanceOutput = execError.stdout || execError.stderr || '';
          if (!balanceOutput) {
            throw execError;
          }
        }

        // Check if there was an error in the output
        if (balanceOutput.includes('Failed to') || balanceOutput.includes('Error:')) {
          if (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 2000));
            continue;
          }
          throw new Error('Blockchain RPC error - try again in a moment');
        }

        // Extract balance
        const balanceMatch = balanceOutput.match(/\$([0-9]+\.[0-9]+)\s+USDC/);
        balance = balanceMatch ? balanceMatch[1] : null;

        if (!balance) {
          if (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 2000));
            continue;
          }
          throw new Error('Could not parse balance from output');
        }
      } catch (cmdError) {
        if (attempts < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, 2000));
          continue;
        }
        throw new Error(`Failed to get balance: ${cmdError.message}`);
      }
    }

    if (!balance) {
      throw new Error('Could not fetch balance after multiple attempts');
    }

    log(`   Balance: $${balance} USDC`, colors.dim);
    log(`   Network: Base L2\n`, colors.dim);

    if (parseFloat(balance) < parseFloat(paymentRequest.price)) {
      throw new Error(`Insufficient balance. Need $${paymentRequest.price} USDC but have $${balance} USDC`);
    }
  } catch (error) {
    log(`\n⚠️  Could not load CLAWD Wallet info automatically`, colors.yellow);
    log(`   ${error.message}\n`, colors.dim);

    // Fallback: ask user to verify manually
    log(`Please verify your CLAWD Wallet status manually:`, colors.cyan);
    log(`   Run: clawd status`, colors.dim);
    log(`   Run: clawd balance\n`, colors.dim);

    const proceed = await prompt('Do you have sufficient balance to continue? (yes/no): ');
    if (proceed.toLowerCase() !== 'yes' && proceed.toLowerCase() !== 'y') {
      throw new Error('Payment cancelled - please check your wallet balance');
    }
  }

  // Show payment preview
  log('💳 Payment Preview:', colors.yellow);
  log(`   Skill: ${skillName}`);
  log(`   Total: $${paymentRequest.price} USDC\n`);

  for (const recipient of paymentRequest.recipients) {
    const recipientAmount = (parseFloat(paymentRequest.price) * recipient.bps / 10000).toFixed(2);
    const percentage = (recipient.bps / 100).toFixed(1);
    const label = recipient.bps === 9900 ? 'Seller' : 'Platform';
    log(`   • ${label} (${percentage}%): $${recipientAmount}`);
  }
  log('');

  const confirm = await prompt(`Confirm payment of $${paymentRequest.price} USDC? (yes/no): `);

  if (confirm.toLowerCase() !== 'yes' && confirm.toLowerCase() !== 'y') {
    log('\n❌ Purchase cancelled.\n', colors.red);
    process.exit(0);
  }

  // Execute payment
  log('\n⚡ Sending payment on Base L2...', colors.cyan);
  log('   This may take a few moments...\n', colors.dim);

  try {
    const { spawn } = await import('child_process');
    const { readFileSync, unlinkSync } = await import('fs');
    const { tmpdir } = await import('os');
    const { join } = await import('path');

    const homeDir = process.env.HOME;
    const paymentScriptPath = `${homeDir}/clawd-wallet/make-marketplace-payment-v2.js`;

    // Create temporary file for payment result
    const resultFile = join(tmpdir(), `clawd-payment-${Date.now()}.json`);

    // Extract seller address from payment request
    const sellerRecipient = paymentRequest.recipients.find(r => r.bps === 9900);

    if (!sellerRecipient) {
      throw new Error('Invalid payment request format - no seller found');
    }

    // Payment Splitter V2 contract address (deployed on Base mainnet)
    const splitterAddress = '0x13c1dF4a5E480923023F234a00f40195f5958dD3';

    // Prepare arguments for payment script V2
    const scriptArgs = [
      paymentScriptPath,
      slug,  // skill name/slug
      paymentRequest.price,  // total price
      sellerRecipient.address,  // seller address
      splitterAddress,  // payment splitter contract address
      resultFile  // output file for transaction hash
    ];

    // Run the payment script with arguments
    const paymentProcess = spawn('node', scriptArgs, {
      cwd: homeDir,
      shell: false,
      stdio: 'inherit'
    });

    await new Promise((resolve, reject) => {
      paymentProcess.on('close', (code) => {
        resolve();
      });
    });

    // Read payment result from temporary file
    let paymentResult;
    try {
      const resultData = readFileSync(resultFile, 'utf-8');
      paymentResult = JSON.parse(resultData);
      unlinkSync(resultFile); // Clean up temp file
    } catch (err) {
      throw new Error('Could not read payment result. Payment may have failed or been cancelled.');
    }

    if (!paymentResult.success) {
      throw new Error(paymentResult.error || 'Payment failed');
    }

    const txHash = paymentResult.txHash; // V2 uses single txHash instead of sellerTxHash

    if (!txHash || !txHash.startsWith('0x')) {
      throw new Error('Invalid transaction hash received from payment');
    }

    // Automatically proceed to download
    log('\n');
    log('✅ Payment Confirmed!', colors.green);
    log(`   Transaction: ${txHash}`, colors.dim);
    log('\n📥 Starting download...\n', colors.cyan);

    return await downloadSkill(slug, skillName, txHash);
  } catch (error) {
    log(`\n❌ Error: ${error.message}\n`, colors.red);

    // Offer manual transaction hash entry as fallback
    const retry = await prompt('Do you have a transaction hash to try manually? (yes/no): ');
    if (retry.toLowerCase() === 'yes' || retry.toLowerCase() === 'y') {
      const txHash = await prompt('Transaction hash (0x...): ');
      if (txHash.startsWith('0x') && txHash.length === 66) {
        return await downloadSkill(slug, skillName, txHash);
      }
    }

    throw new Error('Purchase cancelled or failed');
  }
}

async function downloadSkill(slug, skillName, txHash) {
  log('\n📥 Downloading skill with payment proof...', colors.cyan);
  log(`   Transaction: ${txHash.slice(0, 20)}...`, colors.dim);

  const response = await fetch(`${API_BASE}/x402/skills/${slug}`, {
    method: 'GET',
    headers: {
      'x-payment-proof': txHash
    }
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Download failed: ${error.error} - ${error.details || ''}`);
  }

  // Save to downloads directory
  const downloadsDir = path.join(process.env.HOME, '.clawd-market', 'downloads');
  if (!fs.existsSync(downloadsDir)) {
    fs.mkdirSync(downloadsDir, { recursive: true });
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  const fileName = `${slug}.zip`;
  const filePath = path.join(downloadsDir, fileName);

  fs.writeFileSync(filePath, buffer);

  const sizeKB = (buffer.length / 1024).toFixed(2);
  const version = response.headers.get('x-skill-version');
  const hash = response.headers.get('x-file-hash');

  log(`   ✓ Downloaded ${sizeKB} KB`, colors.green);
  log(`   ✓ Version: ${version}`, colors.dim);
  log(`   ✓ Hash: ${hash?.slice(0, 16)}...`, colors.dim);

  // Automatically extract and install
  log('\n📦 Installing skill...', colors.cyan);

  const { execSync } = await import('child_process');
  const claudeSkillsDir = path.join(process.env.HOME, '.claude', 'skills');

  // Create skills directory if it doesn't exist
  if (!fs.existsSync(claudeSkillsDir)) {
    fs.mkdirSync(claudeSkillsDir, { recursive: true });
  }

  const skillInstallPath = path.join(claudeSkillsDir, slug);

  // Remove existing installation if present
  if (fs.existsSync(skillInstallPath)) {
    fs.rmSync(skillInstallPath, { recursive: true });
  }

  // Extract ZIP to skills directory
  try {
    execSync(`unzip -q "${filePath}" -d "${skillInstallPath}"`, {
      stdio: 'pipe'
    });
    log(`   ✓ Extracted to: ${skillInstallPath}`, colors.green);
  } catch (error) {
    throw new Error(`Failed to extract skill: ${error.message}`);
  }

  // Check for SKILL.md
  const skillMdPath = path.join(skillInstallPath, 'SKILL.md');
  const hasSkillMd = fs.existsSync(skillMdPath);

  // Success message
  log('\n═══════════════════════════════════════════════════════════════', colors.bright + colors.green);
  log('✅ PURCHASE SUCCESSFUL!', colors.bright + colors.green);
  log('═══════════════════════════════════════════════════════════════\n', colors.bright + colors.green);

  log(`🎉 Skill: ${skillName}`, colors.green);
  log(`📂 Installed to: ${skillInstallPath}`);
  log(`🔗 Transaction: https://basescan.org/tx/${txHash}\n`);

  log('✨ Your skill is ready to use!', colors.cyan);
  log('\nTo use this skill in Claude Code:', colors.cyan);
  log(`   1. Open a new Claude Code session`, colors.dim);
  log(`   2. Type: /${slug}`, colors.bright);
  if (hasSkillMd) {
    log(`   3. View documentation: cat ${skillMdPath}`, colors.dim);
  }
  log('');

  return skillInstallPath;
}

async function interactiveMode() {
  log('\n🦁 Welcome to CLAWD Market', colors.bright + colors.blue);
  log('═══════════════════════════════════════════════════════════════\n', colors.blue);
  log('The marketplace for Claude Code skills\n');
  log('What would you like to do?\n');
  log('  1. Search for skills');
  log('  2. Browse all skills');
  log('  3. Exit\n');

  const choice = await prompt('Your choice (1-3): ');

  if (choice === '3') {
    log('\n👋 Thanks for visiting CLAWD Market!\n', colors.cyan);
    process.exit(0);
  }

  let query;
  if (choice === '1') {
    query = await prompt('\n🔍 What kind of skill are you looking for? ');
  } else {
    query = 'Claude Code skills';
  }

  const results = await searchSkills(query);

  if (!results || results.length === 0) {
    return interactiveMode();
  }

  const selection = await prompt('\nEnter skill number to view details (or 0 to search again): ');

  if (selection === '0') {
    return interactiveMode();
  }

  const skillIndex = parseInt(selection) - 1;
  if (skillIndex < 0 || skillIndex >= results.length) {
    log('\n❌ Invalid selection\n', colors.red);
    return interactiveMode();
  }

  const selectedSkill = results[skillIndex];

  // Show detailed info
  log(`\n📖 ${selectedSkill.name}\n`, colors.bright + colors.cyan);
  log('─────────────────────────────────────────────────────────────────', colors.cyan);
  log(`\n${selectedSkill.description}\n`);
  log(`💰 Price: $${selectedSkill.price_usdc} USDC`);
  log(`⭐ Rating: ${selectedSkill.rating} (${selectedSkill.review_count} reviews)`);
  log(`📥 Downloads: ${selectedSkill.download_count}`);
  log(`📦 Version: ${selectedSkill.version}\n`);

  const action = await prompt('Would you like to purchase this skill? (yes/no): ');

  if (action.toLowerCase() === 'yes' || action.toLowerCase() === 'y') {
    await purchaseSkill(selectedSkill.slug, selectedSkill.name, selectedSkill.price_usdc);
  } else {
    log('\n👍 No problem! Returning to search...\n', colors.cyan);
    return interactiveMode();
  }
}

async function main() {
  try {
    const args = process.argv.slice(2);

    if (args.length === 0) {
      // Interactive mode
      await interactiveMode();
    } else if (args[0] === 'search') {
      const query = args.slice(1).join(' ');
      await searchSkills(query || 'Claude Code');
    } else {
      log('\nUsage:', colors.cyan);
      log('  clawd-market              # Interactive mode');
      log('  clawd-market search <query>  # Search for skills\n');
    }
  } catch (error) {
    log(`\n❌ Error: ${error.message}\n`, colors.red);
    console.error(error);
    process.exit(1);
  }
}

main();
