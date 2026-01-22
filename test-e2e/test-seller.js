/**
 * E2E Test - Seller Flow
 * Tests publishing a skill to CLAWD Market
 */

import { readFileSync, createReadStream } from 'fs';
import { createWriteStream } from 'fs';
import archiver from 'archiver';
import { promisify } from 'util';
import { pipeline } from 'stream';
import fetch from 'node-fetch';

const pipelineAsync = promisify(pipeline);

const API_BASE = process.env.API_BASE || 'http://localhost:3000/api/v1';
const SELLER_WALLET = '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1'; // Test wallet

console.log('🧪 CLAWD Market E2E Test - SELLER FLOW\n');
console.log('=' .repeat(60));

/**
 * Step 1: Package the skill into a ZIP file
 */
async function packageSkill() {
  console.log('\n📦 Step 1: Packaging skill...');

  return new Promise((resolve, reject) => {
    const output = createWriteStream('./test-e2e/commit-wizard.zip');
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', () => {
      const sizeKB = (archive.pointer() / 1024).toFixed(2);
      console.log(`   ✓ Packaged commit-wizard.zip (${sizeKB} KB)`);
      resolve();
    });

    archive.on('error', reject);
    archive.pipe(output);

    // Add all files from sample-skill directory
    archive.directory('./test-e2e/sample-skill/', false);
    archive.finalize();
  });
}

/**
 * Step 2: Parse SKILL.md for metadata
 */
function parseSkillMetadata() {
  console.log('\n📋 Step 2: Parsing SKILL.md metadata...');

  const skillMd = readFileSync('./test-e2e/sample-skill/SKILL.md', 'utf-8');

  // Extract frontmatter
  const frontmatterMatch = skillMd.match(/---\n([\s\S]*?)\n---/);
  if (!frontmatterMatch) {
    throw new Error('Invalid SKILL.md: missing frontmatter');
  }

  const frontmatter = frontmatterMatch[1];
  const lines = frontmatter.split('\n');
  const metadata = {};

  lines.forEach((line) => {
    const [key, ...valueParts] = line.split(':');
    if (key && valueParts.length > 0) {
      const value = valueParts.join(':').trim();
      metadata[key.trim()] = value;
    }
  });

  // Parse tags (they're in an array format)
  if (metadata.tags) {
    metadata.tags = metadata.tags
      .replace(/[\[\]]/g, '')
      .split(',')
      .map((t) => t.trim());
  }

  console.log('   ✓ Parsed metadata:');
  console.log(`     - Name: ${metadata.name}`);
  console.log(`     - Version: ${metadata.version}`);
  console.log(`     - Description: ${metadata.description.substring(0, 50)}...`);
  console.log(`     - Tags: ${metadata.tags.join(', ')}`);

  return metadata;
}

/**
 * Step 3: Encode ZIP as base64
 */
function encodeSkillFile() {
  console.log('\n🔐 Step 3: Encoding skill file...');

  const fileBuffer = readFileSync('./test-e2e/commit-wizard.zip');
  const base64 = fileBuffer.toString('base64');

  console.log(`   ✓ Encoded to base64 (${base64.length} chars)`);

  return base64;
}

/**
 * Step 4: Publish to CLAWD Market API
 */
async function publishSkill(metadata, fileData) {
  console.log('\n🚀 Step 4: Publishing to CLAWD Market...');

  const payload = {
    slug: metadata.name,
    name: metadata.name
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' '),
    description: metadata.description,
    tags: metadata.tags,
    version: metadata.version,
    priceUSDC: '3.00', // $3 for testing
    sellerWallet: SELLER_WALLET,
    fileData: fileData,
  };

  console.log(`   → POST ${API_BASE}/skills`);
  console.log(`   → Slug: ${payload.slug}`);
  console.log(`   → Price: $${payload.priceUSDC} USDC`);
  console.log(`   → Seller: ${SELLER_WALLET.slice(0, 10)}...`);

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

  return result;
}

/**
 * Step 5: Verify skill is retrievable
 */
async function verifySkill(slug) {
  console.log('\n🔍 Step 5: Verifying skill is live...');

  const response = await fetch(`${API_BASE}/skills/${slug}`);

  if (!response.ok) {
    throw new Error('Skill not found after publishing!');
  }

  const skill = await response.json();

  console.log(`   ✓ Skill is live and retrievable`);
  console.log(`     - Name: ${skill.name}`);
  console.log(`     - Price: $${skill.priceUSDC} USDC`);
  console.log(`     - Rating: ${skill.rating}⭐ (${skill.reviewCount} reviews)`);
  console.log(`     - Downloads: ${skill.downloadCount}`);

  return skill;
}

/**
 * Main test runner
 */
async function runSellerTest() {
  try {
    console.log('Starting seller flow test...\n');

    await packageSkill();
    const metadata = parseSkillMetadata();
    const fileData = encodeSkillFile();
    const result = await publishSkill(metadata, fileData);
    await verifySkill(result.slug);

    console.log('\n' + '='.repeat(60));
    console.log('✅ SELLER FLOW TEST PASSED');
    console.log('='.repeat(60));
    console.log('\nNext: Run buyer flow test with:');
    console.log('  npm run test:buyer');
    console.log();

    // Save result for buyer test
    await import('fs').then(fs =>
      fs.promises.writeFile(
        './test-e2e/published-skill.json',
        JSON.stringify(result, null, 2)
      )
    );

    return true;
  } catch (error) {
    console.error('\n❌ SELLER FLOW TEST FAILED');
    console.error(error);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runSellerTest();
}

export { runSellerTest };
