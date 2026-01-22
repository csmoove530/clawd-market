/**
 * Publish obsidian-file-to-skill to CLAWD Market
 */

import { readFileSync } from 'fs';
import fetch from 'node-fetch';

const API_BASE = process.env.API_BASE || 'http://localhost:3000/api/v1';
const SELLER_WALLET = '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1'; // Your wallet

console.log('📤 Publishing obsidian-file-to-skill to CLAWD Market\n');
console.log('='.repeat(60));

async function publishSkill() {
  try {
    // Read and encode ZIP file
    console.log('\n📦 Step 1: Encoding skill file...');
    const fileBuffer = readFileSync('/tmp/obsidian-file-to-skill.zip');
    const fileData = fileBuffer.toString('base64');
    const sizeKB = (fileBuffer.length / 1024).toFixed(2);
    console.log(`   ✓ Encoded ${sizeKB} KB to base64`);

    // Prepare skill metadata
    console.log('\n📋 Step 2: Preparing metadata...');
    const payload = {
      slug: 'obsidian-file-to-skill',
      name: 'Obsidian File to Skill Converter',
      description: 'Convert Obsidian markdown files into properly formatted Claude Code skills with automatic metadata generation, deduplication, and formatting',
      tags: ['obsidian', 'skill-generator', 'markdown', 'automation', 'development'],
      version: '1.0.0',
      priceUSDC: '1.00', // $1 for this useful tool
      sellerWallet: SELLER_WALLET,
      fileData: fileData,
    };

    console.log(`   ✓ Metadata prepared:`);
    console.log(`     - Name: ${payload.name}`);
    console.log(`     - Slug: ${payload.slug}`);
    console.log(`     - Price: $${payload.priceUSDC} USDC`);
    console.log(`     - Tags: ${payload.tags.join(', ')}`);

    // Publish to API
    console.log('\n🚀 Step 3: Publishing to CLAWD Market...');
    console.log(`   → POST ${API_BASE}/skills`);

    const response = await fetch(`${API_BASE}/skills`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Publish failed: ${JSON.stringify(error, null, 2)}`);
    }

    const result = await response.json();

    console.log(`   ✓ Skill published successfully!`);
    console.log(`     - Skill ID: ${result.skillId}`);
    console.log(`     - Slug: ${result.slug}`);

    // Verify it's retrievable
    console.log('\n🔍 Step 4: Verifying skill is live...');
    const verifyResponse = await fetch(`${API_BASE}/skills/${result.slug}`);

    if (!verifyResponse.ok) {
      throw new Error('Skill not found after publishing!');
    }

    const skill = await verifyResponse.json();

    console.log(`   ✓ Skill is live and retrievable`);
    console.log(`     - Name: ${skill.name}`);
    console.log(`     - Price: $${skill.priceUSDC} USDC`);
    console.log(`     - Rating: ${skill.rating}⭐ (${skill.reviewCount} reviews)`);
    console.log(`     - Downloads: ${skill.downloadCount}`);

    console.log('\n' + '='.repeat(60));
    console.log('✅ OBSIDIAN-FILE-TO-SKILL PUBLISHED!');
    console.log('='.repeat(60));
    console.log('\nNow you can buy it with:');
    console.log('  "I need the obsidian file to skill converter"');
    console.log('  or');
    console.log('  "I want to convert markdown to Claude skills"');
    console.log();

    return result;
  } catch (error) {
    console.error('\n❌ PUBLISH FAILED');
    console.error(error);
    process.exit(1);
  }
}

// Check if server is running first
async function checkServer() {
  try {
    const response = await fetch(`${API_BASE.replace('/api/v1', '')}/health`);
    if (!response.ok) throw new Error('Server not healthy');
    console.log('✓ Server is running\n');
    return true;
  } catch (error) {
    console.error('❌ Backend server is not running!');
    console.error('Please start it with: cd backend && npm run dev');
    process.exit(1);
  }
}

// Run
await checkServer();
await publishSkill();
