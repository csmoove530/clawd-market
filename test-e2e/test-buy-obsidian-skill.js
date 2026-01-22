/**
 * Test buying the obsidian-file-to-skill
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import fetch from 'node-fetch';
import { createHash } from 'crypto';

const API_BASE = 'http://localhost:3000/api/v1';
const BUYER_WALLET = '0x9876543210fedcba9876543210fedcba98765432';
const TEST_INSTALL_DIR = './test-installation';

console.log('\n🛒 Testing Purchase of obsidian-file-to-skill\n');

async function searchForSkill() {
    console.log('🔍 Searching for skill...');
    const response = await fetch(`${API_BASE}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            query: 'convert obsidian markdown files to claude code skills',
            limit: 10
        })
    });

    const results = await response.json();

    if (results.results.length === 0) {
        throw new Error('Skill not found! Was it published?');
    }

    const skill = results.results[0];
    console.log(`   ✓ Found: ${skill.name}`);
    console.log(`   💰 Price: $${skill.price_usdc} USDC`);
    console.log(`   🎯 Relevance: ${skill.relevance_score}\n`);

    return skill;
}

async function getPaymentRequirements(skill) {
    console.log('💳 Getting payment requirements...');
    const response = await fetch(skill.x402_url);

    if (response.status !== 402) {
        throw new Error(`Expected 402, got ${response.status}`);
    }

    const paymentReq = await response.json();
    console.log(`   ✓ 402 Payment Required`);
    console.log(`   Price: $${paymentReq.price} ${paymentReq.token}`);
    console.log(`   Recipients:`);
    paymentReq.recipients.forEach(r => {
        const amount = (parseFloat(paymentReq.price) * r.bps) / 10000;
        console.log(`     - ${r.address.slice(0,10)}... → $${amount.toFixed(2)} (${r.bps/100}%)`);
    });
    console.log();

    return paymentReq;
}

async function purchaseSkill(skill) {
    console.log('⚡ Simulating payment...');
    const txHash = '0x' + createHash('sha256')
        .update(Date.now() + Math.random().toString())
        .digest('hex');

    console.log(`   ✓ Mock payment: ${txHash.slice(0,20)}...\n`);

    console.log('📥 Downloading skill...');
    const response = await fetch(skill.x402_url, {
        headers: { 'X-Payment-Proof': txHash }
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(`Download failed: ${JSON.stringify(error)}`);
    }

    const buffer = await response.arrayBuffer();
    const fileHash = response.headers.get('x-file-hash');
    const version = response.headers.get('x-skill-version');

    console.log(`   ✓ Downloaded ${(buffer.byteLength / 1024).toFixed(2)} KB`);
    console.log(`   Version: ${version}`);
    console.log(`   Hash: ${fileHash?.slice(0,16)}...\n`);

    return { buffer: Buffer.from(buffer), fileHash };
}

async function installSkill(skill, skillData) {
    console.log('📦 Installing skill...');

    if (!existsSync(TEST_INSTALL_DIR)) {
        mkdirSync(TEST_INSTALL_DIR, { recursive: true });
    }

    const zipPath = `${TEST_INSTALL_DIR}/${skill.slug}.zip`;
    writeFileSync(zipPath, skillData.buffer);

    console.log(`   ✓ Installed to: ${zipPath}\n`);

    return zipPath;
}

async function run() {
    try {
        const skill = await searchForSkill();
        const paymentReq = await getPaymentRequirements(skill);
        const skillData = await purchaseSkill(skill);
        await installSkill(skill, skillData);

        console.log('='.repeat(65));
        console.log('✅ PURCHASE TEST SUCCESSFUL!');
        console.log('='.repeat(65));
        console.log('\n🎉 You successfully "bought" your own skill!');
        console.log(`   • Searched and found it`);
        console.log(`   • Got x402 payment requirements`);
        console.log(`   • Simulated USDC payment`);
        console.log(`   • Downloaded and installed`);
        console.log(`\nCheck: ${TEST_INSTALL_DIR}/${skill.slug}.zip\n`);

        return true;
    } catch (error) {
        console.error('\n❌ TEST FAILED:', error.message);
        throw error;
    }
}

run();
