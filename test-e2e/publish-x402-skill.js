#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import fetch from 'node-fetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_BASE = 'http://localhost:3000/api/v1';
const SELLER_WALLET = '0x742d35cC6634c0532925A3b844bc9E7595F0beB1';

async function publishSkill() {
  try {
    console.log('\n📤 Publishing x402 skill to CLAWD Market\n');
    console.log('============================================================');

    // Check if server is running
    const healthResponse = await fetch(`${API_BASE.replace('/api/v1', '')}/health`);
    if (!healthResponse.ok) {
      throw new Error('Server is not running');
    }
    console.log('✓ Server is running\n');

    // Read skill file
    const skillPath = path.join(__dirname, 'x402-skill.zip');
    const fileBuffer = fs.readFileSync(skillPath);
    const fileData = fileBuffer.toString('base64');

    console.log('📦 Step 1: Encoding skill file...');
    const sizeKB = (fileBuffer.length / 1024).toFixed(2);
    console.log(`   ✓ Encoded ${sizeKB} KB to base64\n`);

    // Prepare metadata
    console.log('📋 Step 2: Preparing metadata...');
    const payload = {
      slug: 'x402-developer-skill',
      name: 'x402 Development Skill',
      description: 'Expert guidance for building x402-based payment servers, paid APIs, and AI agent commerce applications. Includes comprehensive documentation, middleware recommendations, and production examples.',
      tags: ['x402', 'payments', 'micropayments', 'api', 'monetization', 'agent-commerce'],
      version: '1.0.0',
      priceUSDC: '1.00',
      sellerWallet: SELLER_WALLET,
      fileData: fileData,
    };

    console.log(`   ✓ Metadata prepared:`);
    console.log(`     - Name: ${payload.name}`);
    console.log(`     - Slug: ${payload.slug}`);
    console.log(`     - Price: $${payload.priceUSDC} USDC`);
    console.log(`     - Tags: ${payload.tags.join(', ')}\n`);

    // Publish to API
    console.log('🚀 Step 3: Publishing to CLAWD Market...');
    console.log(`   → POST ${API_BASE}/skills\n`);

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

    console.log('   ✓ Skill published successfully!');
    console.log(`     - Skill ID: ${result.id}`);
    console.log(`     - Slug: ${result.slug}\n`);

    // Verify it's live
    console.log('🔍 Step 4: Verifying skill is live...');
    const verifyResponse = await fetch(`${API_BASE}/skills/${result.slug}`);

    if (!verifyResponse.ok) {
      throw new Error('Skill verification failed');
    }

    const skill = await verifyResponse.json();
    console.log('   ✓ Skill is live and retrievable');
    console.log(`     - Name: ${skill.name}`);
    console.log(`     - Price: $${skill.priceUSDC} USDC`);
    console.log(`     - Rating: ${skill.rating}⭐ (${skill.reviewCount} reviews)`);
    console.log(`     - Downloads: ${skill.downloadCount}\n`);

    console.log('============================================================');
    console.log('✅ X402-DEVELOPER-SKILL PUBLISHED!');
    console.log('============================================================\n');

    console.log('Now you can buy it with:');
    console.log('  "I need the x402 development skill"');
    console.log('  or');
    console.log('  "I want to build paid APIs with x402"\n');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  }
}

publishSkill();
