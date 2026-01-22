#!/bin/bash

# Complete automated test: Start server → Publish obsidian skill → Buy it
# This script does everything in one go!

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
BACKEND_DIR="$PROJECT_ROOT/backend"
BACKEND_LOG="/tmp/clawd-market-backend.log"
BACKEND_PID_FILE="/tmp/clawd-market-backend.pid"

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m' # No Color

banner() {
    echo ""
    echo -e "${BOLD}${BLUE}=================================================================${NC}"
    echo -e "${BOLD}${BLUE}$1${NC}"
    echo -e "${BOLD}${BLUE}=================================================================${NC}"
    echo ""
}

section() {
    echo ""
    echo -e "${BOLD}${GREEN}$1${NC}"
    echo -e "${YELLOW}─────────────────────────────────────────────────────────────────${NC}"
}

error() {
    echo -e "${RED}❌ $1${NC}"
}

success() {
    echo -e "${GREEN}✓ $1${NC}"
}

info() {
    echo -e "${BLUE}→ $1${NC}"
}

# Cleanup function
cleanup() {
    if [ -f "$BACKEND_PID_FILE" ]; then
        BACKEND_PID=$(cat "$BACKEND_PID_FILE")
        if ps -p $BACKEND_PID > /dev/null 2>&1; then
            info "Stopping backend server (PID: $BACKEND_PID)..."
            kill $BACKEND_PID 2>/dev/null || true
            sleep 2
            # Force kill if still running
            if ps -p $BACKEND_PID > /dev/null 2>&1; then
                kill -9 $BACKEND_PID 2>/dev/null || true
            fi
            success "Backend stopped"
        fi
        rm -f "$BACKEND_PID_FILE"
    fi
}

# Set trap to cleanup on exit
trap cleanup EXIT INT TERM

banner "CLAWD MARKET - OBSIDIAN SKILL E2E TEST"

echo "This will:"
echo "  1. 🚀 Start the backend server"
echo "  2. 📤 Publish your obsidian-file-to-skill ($5 USDC)"
echo "  3. 🛒 Test buying the skill"
echo "  4. ✅ Verify everything works end-to-end"
echo ""

# Check prerequisites
section "Checking Prerequisites"

# Check Node.js
if ! command -v node &> /dev/null; then
    error "Node.js not found. Please install Node.js 18+"
    exit 1
fi
success "Node.js $(node --version)"

# Check PostgreSQL
if ! command -v psql &> /dev/null; then
    error "PostgreSQL not found. Please install PostgreSQL 14+"
    exit 1
fi
success "PostgreSQL found"

# Check if skill ZIP exists
if [ ! -f "/tmp/obsidian-file-to-skill.zip" ]; then
    info "Creating skill ZIP..."
    cd ~/.claude/skills/obsidian-file-to-skill
    zip -q -r /tmp/obsidian-file-to-skill.zip . -x "*.git*"
    success "Skill ZIP created"
fi
success "Skill ZIP ready ($(ls -lh /tmp/obsidian-file-to-skill.zip | awk '{print $5}'))"

# Check dependencies
section "Installing Dependencies"

cd "$PROJECT_ROOT"
if [ ! -d "node_modules" ]; then
    info "Installing root dependencies..."
    npm install --silent
fi

cd "$BACKEND_DIR"
if [ ! -d "node_modules" ]; then
    info "Installing backend dependencies..."
    npm install --silent
fi

cd "$SCRIPT_DIR"
if [ ! -d "node_modules" ]; then
    info "Installing test dependencies..."
    npm install --silent
fi

success "All dependencies installed"

# Check database
section "Checking Database"

DB_NAME="clawdmarket"
if psql -lqt 2>/dev/null | cut -d \| -f 1 | grep -qw $DB_NAME; then
    success "Database '$DB_NAME' exists"
else
    info "Creating database '$DB_NAME'..."
    createdb $DB_NAME
    success "Database created"
fi

# Enable pgvector
psql -d $DB_NAME -c "CREATE EXTENSION IF NOT EXISTS vector;" > /dev/null 2>&1
success "pgvector enabled"

# Push schema
section "Database Schema"

cd "$BACKEND_DIR"
info "Pushing Prisma schema..."
npm run db:push > /dev/null 2>&1
success "Database schema up to date"

# Check backend .env
section "Checking Configuration"

if [ ! -f "$BACKEND_DIR/.env" ]; then
    error ".env file not found!"
    error "Please create backend/.env with required configuration"
    exit 1
fi

# Check required env vars
if ! grep -q "OPENAI_API_KEY" "$BACKEND_DIR/.env" || grep -q "OPENAI_API_KEY=\"sk-placeholder" "$BACKEND_DIR/.env"; then
    error "OPENAI_API_KEY not set in backend/.env"
    error "Please add your OpenAI API key for embeddings"
    exit 1
fi

success "Configuration looks good"

# Start backend server
section "Starting Backend Server"

cd "$BACKEND_DIR"

# Kill any existing server on port 3000
if lsof -ti:3000 > /dev/null 2>&1; then
    info "Killing existing process on port 3000..."
    kill $(lsof -ti:3000) 2>/dev/null || true
    sleep 2
fi

info "Starting server in background..."
npm run dev > "$BACKEND_LOG" 2>&1 &
BACKEND_PID=$!
echo $BACKEND_PID > "$BACKEND_PID_FILE"

info "Server PID: $BACKEND_PID"
info "Server logs: $BACKEND_LOG"

# Wait for server to be ready
info "Waiting for server to start..."
MAX_WAIT=30
WAITED=0
while [ $WAITED -lt $MAX_WAIT ]; do
    if curl -s http://localhost:3000/health > /dev/null 2>&1; then
        success "Server is ready! (took ${WAITED}s)"
        break
    fi
    sleep 1
    WAITED=$((WAITED + 1))
    echo -n "."
done
echo ""

if [ $WAITED -ge $MAX_WAIT ]; then
    error "Server failed to start within ${MAX_WAIT}s"
    error "Check logs: tail -f $BACKEND_LOG"
    exit 1
fi

# Give it one more second to settle
sleep 1

# Publish obsidian skill
section "Publishing Obsidian-File-To-Skill"

cd "$SCRIPT_DIR"
info "Running publish script..."
echo ""

if ! node publish-obsidian-skill.js; then
    error "Failed to publish skill"
    error "Check logs: tail -f $BACKEND_LOG"
    exit 1
fi

echo ""
success "Skill published successfully!"

# Wait a moment for database to settle
sleep 2

# Create custom buyer test for obsidian skill
section "Testing Skill Purchase Flow"

cd "$SCRIPT_DIR"
info "Creating custom buyer test..."

cat > test-buy-obsidian-skill.js << 'EOF'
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
EOF

info "Running buyer test..."
echo ""

if ! node test-buy-obsidian-skill.js; then
    error "Buyer test failed"
    exit 1
fi

# Final summary
banner "🎉 ALL TESTS PASSED!"

echo -e "${GREEN}${BOLD}Summary:${NC}"
echo "  ✅ Backend server started"
echo "  ✅ obsidian-file-to-skill published ($5 USDC)"
echo "  ✅ Skill discovered via semantic search"
echo "  ✅ x402 payment flow tested"
echo "  ✅ Skill downloaded and installed"
echo ""
echo -e "${BOLD}Your skill is now live on CLAWD Market!${NC}"
echo ""
echo "Next steps:"
echo "  • View database: npm run db:studio"
echo "  • Check server logs: tail -f $BACKEND_LOG"
echo "  • Test installation: ls -la test-installation/"
echo ""
echo -e "${YELLOW}Server will stop when you exit this script.${NC}"
echo -e "${YELLOW}Press Ctrl+C to stop everything, or wait...${NC}"
echo ""

# Keep server running for a bit so user can inspect
sleep 5

echo ""
info "Cleaning up..."
cleanup

echo ""
success "Done! Server stopped."
echo ""
