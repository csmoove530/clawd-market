#!/usr/bin/env node

/**
 * Generate secure keys for CLAWD Market GitHub OAuth integration
 *
 * Run this script to generate:
 * - JWT_SECRET (64 character random string)
 * - GITHUB_TOKEN_ENCRYPTION_KEY (64 character hex string = 32 bytes)
 *
 * Usage: node generate-keys.js
 */

import { randomBytes } from 'crypto';

console.log('🔐 Generating secure keys for CLAWD Market...\n');

// Generate JWT secret (64 random characters)
const jwtSecret = randomBytes(32).toString('hex');

// Generate encryption key (64 hex characters = 32 bytes)
const encryptionKey = randomBytes(32).toString('hex');

console.log('✅ Keys generated successfully!\n');
console.log('Add these to your .env file:\n');
console.log('─'.repeat(80));
console.log(`JWT_SECRET="${jwtSecret}"`);
console.log(`GITHUB_TOKEN_ENCRYPTION_KEY="${encryptionKey}"`);
console.log('─'.repeat(80));
console.log('\n⚠️  IMPORTANT:');
console.log('   - Keep these keys secret and secure');
console.log('   - Never commit them to version control');
console.log('   - Use different keys for production');
console.log('   - If you rotate keys, all existing sessions will be invalidated\n');
