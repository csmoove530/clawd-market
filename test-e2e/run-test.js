/**
 * CLAWD Market - Complete End-to-End Test Runner
 * Orchestrates both seller and buyer flows
 */

import { runSellerTest } from './test-seller.js';
import { runBuyerTest } from './test-buyer.js';

const COLORS = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m',
};

function banner(text) {
  console.log('\n' + COLORS.bright + COLORS.blue + '='.repeat(70) + COLORS.reset);
  console.log(COLORS.bright + COLORS.blue + text.padStart((70 + text.length) / 2) + COLORS.reset);
  console.log(COLORS.bright + COLORS.blue + '='.repeat(70) + COLORS.reset + '\n');
}

function section(text) {
  console.log('\n' + COLORS.bright + text + COLORS.reset);
  console.log(COLORS.yellow + '-'.repeat(70) + COLORS.reset);
}

async function checkServerHealth() {
  console.log('Checking server health...');

  const API_BASE = process.env.API_BASE || 'http://localhost:3000';

  try {
    const response = await fetch(`${API_BASE}/health`);
    if (!response.ok) {
      throw new Error('Server not healthy');
    }
    const data = await response.json();
    console.log(`✓ Server is ${data.status} (${data.timestamp})\n`);
    return true;
  } catch (error) {
    console.error('❌ Server is not running!');
    console.error('Please start the backend server:');
    console.error('  cd backend && npm run dev\n');
    return false;
  }
}

async function runFullTest() {
  banner('CLAWD MARKET - END-TO-END TEST SUITE');

  console.log('This test will:');
  console.log('  1. 👤 Act as a SELLER and publish a skill');
  console.log('  2. 🛒 Act as a BUYER and purchase that skill');
  console.log('  3. ✅ Verify the complete marketplace flow\n');

  // Check if server is running
  section('Pre-flight Checks');
  const serverOk = await checkServerHealth();
  if (!serverOk) {
    process.exit(1);
  }

  const startTime = Date.now();

  try {
    // Run seller flow
    section('PART 1: SELLER FLOW');
    console.log('Publishing a skill to CLAWD Market...\n');
    await runSellerTest();

    // Wait a moment for database to settle
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Run buyer flow
    section('PART 2: BUYER FLOW');
    console.log('Searching for and purchasing the skill...\n');
    await runBuyerTest();

    // Success summary
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    banner('🎉 ALL TESTS PASSED! 🎉');

    console.log(COLORS.green + COLORS.bright);
    console.log('✅ Seller Flow:');
    console.log('   • Skill packaged and encoded');
    console.log('   • Metadata parsed correctly');
    console.log('   • Skill published to marketplace');
    console.log('   • Skill retrievable via API');
    console.log('');
    console.log('✅ Buyer Flow:');
    console.log('   • Semantic search working');
    console.log('   • x402 payment protocol correct');
    console.log('   • Payment verification (mocked)');
    console.log('   • Skill download successful');
    console.log('   • File integrity verified');
    console.log('   • Installation completed');
    console.log('   • Review system functional');
    console.log('');
    console.log(`✅ Total execution time: ${duration}s`);
    console.log(COLORS.reset);

    console.log('\n' + COLORS.bright + 'Next Steps:' + COLORS.reset);
    console.log('  1. Check test-e2e/test-installation/ for downloaded skill');
    console.log('  2. View database with: npm run db:studio');
    console.log('  3. Deploy to production!');
    console.log('');

    return true;
  } catch (error) {
    console.error('\n' + COLORS.bright + '❌ TEST SUITE FAILED' + COLORS.reset);
    console.error(error);
    process.exit(1);
  }
}

// Add fetch polyfill if needed
if (!globalThis.fetch) {
  const fetch = await import('node-fetch');
  globalThis.fetch = fetch.default;
}

// Run the test
runFullTest();
