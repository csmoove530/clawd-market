# CLAWD Market - End-to-End Tests

Complete end-to-end testing suite that simulates both seller and buyer flows.

## What This Tests

### Seller Flow
1. **Package Skill** - Creates ZIP from skill directory
2. **Parse Metadata** - Extracts info from SKILL.md
3. **Encode File** - Converts to base64 for API
4. **Publish Skill** - Posts to marketplace API
5. **Verify Listing** - Confirms skill is retrievable

### Buyer Flow
1. **Search Skills** - Semantic search with natural language
2. **Get Payment Requirements** - Fetch x402 402 response
3. **Simulate Payment** - Mock USDC transaction (with CLAWD wallet integration in production)
4. **Download Skill** - Retrieve skill file with payment proof
5. **Verify Integrity** - Check SHA256 hash
6. **Install Skill** - Save to local directory
7. **Submit Review** - Post rating and feedback
8. **Update Library** - Record purchase in library

## Prerequisites

1. **PostgreSQL 14+** with pgvector extension
2. **Node.js 18+**
3. **Backend server** running on http://localhost:3000

## Quick Start

### 1. Setup Test Environment

```bash
# Make setup script executable
chmod +x setup-test.sh

# Run setup
./setup-test.sh
```

This will:
- Check PostgreSQL is installed
- Create `clawdmarket` database if needed
- Enable pgvector extension
- Push database schema
- Install test dependencies

### 2. Configure Backend

Edit `backend/.env`:
```bash
# Make sure these are set:
OPENAI_API_KEY="sk-your-real-key"
TREASURY_WALLET_ADDRESS="0xYourWalletAddress"
DATABASE_URL="postgresql://user:pass@localhost:5432/clawdmarket"
```

### 3. Start Backend Server

```bash
cd backend
npm run dev
```

Wait for:
```
✅ Server running at http://localhost:3000
```

### 4. Run Tests

In a new terminal:

```bash
cd test-e2e

# Run complete test suite
npm test

# Or run individually:
npm run test:seller  # Just seller flow
npm run test:buyer   # Just buyer flow
```

## Test Output

### Successful Test Output

```
🧪 CLAWD Market E2E Test - SELLER FLOW

====================================================================

📦 Step 1: Packaging skill...
   ✓ Packaged commit-wizard.zip (8.42 KB)

📋 Step 2: Parsing SKILL.md metadata...
   ✓ Parsed metadata:
     - Name: commit-wizard
     - Version: 1.0.0
     - Description: AI-powered commit message generator...
     - Tags: git, commits, automation, productivity

🔐 Step 3: Encoding skill file...
   ✓ Encoded to base64 (11234 chars)

🚀 Step 4: Publishing to CLAWD Market...
   → POST http://localhost:3000/api/v1/skills
   → Slug: commit-wizard
   → Price: $3.00 USDC
   → Seller: 0x742d35Cc...
   ✓ Skill published successfully!
     - Skill ID: clk1x2y3z4...
     - Slug: commit-wizard

🔍 Step 5: Verifying skill is live...
   ✓ Skill is live and retrievable
     - Name: Commit Wizard
     - Price: $3.00 USDC
     - Rating: 0⭐ (0 reviews)
     - Downloads: 0

====================================================================
✅ SELLER FLOW TEST PASSED
====================================================================

[Then buyer flow runs...]

====================================================================
🎉 ALL TESTS PASSED! 🎉
====================================================================
```

## Test Artifacts

After running tests, check these locations:

- `test-e2e/commit-wizard.zip` - Packaged skill
- `test-e2e/published-skill.json` - Publish result
- `test-e2e/test-installation/` - Downloaded skill
- `test-e2e/test-installation/library.json` - Mock library file

## Inspecting Results

### View Database

```bash
npm run db:studio
```

Opens Prisma Studio at http://localhost:5555

You'll see:
- **Skills** - Published commit-wizard skill
- **Users** - Seller and buyer users created
- **Purchases** - Mock purchase record
- **Reviews** - Submitted review

### Check API Directly

```bash
# Get skill details
curl http://localhost:3000/api/v1/skills/commit-wizard | jq

# Search for skills
curl -X POST http://localhost:3000/api/v1/search \
  -H "Content-Type: application/json" \
  -d '{"query": "commit messages"}' | jq

# Get x402 payment requirements (expect 402)
curl -i http://localhost:3000/api/v1/x402/skills/commit-wizard
```

## Troubleshooting

### Database Connection Error

```bash
# Check PostgreSQL is running
psql -l

# Verify DATABASE_URL in backend/.env
cat ../backend/.env | grep DATABASE_URL
```

### pgvector Not Found

```bash
# Install pgvector
brew install pgvector  # macOS

# Enable extension
psql -d clawdmarket -c "CREATE EXTENSION vector;"
```

### Server Not Running

Make sure backend is running on port 3000:

```bash
cd backend
npm run dev
```

### OpenAI API Error

The search test requires OpenAI for embeddings:

```bash
# Set your API key
export OPENAI_API_KEY="sk-..."

# Or add to backend/.env
echo 'OPENAI_API_KEY="sk-..."' >> backend/.env
```

### Test Hangs or Times Out

- Check server logs for errors
- Verify database connection
- Ensure no other process is using port 3000

## Cleanup

To reset test data:

```bash
# Drop and recreate database
dropdb clawdmarket
./setup-test.sh

# Remove test artifacts
rm -rf test-installation/
rm commit-wizard.zip
rm published-skill.json
```

## Production Considerations

This test uses **mock payments**. In production:

1. **CLAWD Wallet Integration**
   - Replace `simulatePayment()` with actual CLAWD wallet calls
   - Send real USDC on Base L2

2. **Payment Verification**
   - Backend verifies real on-chain transactions
   - Uses viem to check Base L2

3. **File Storage**
   - Production uses Cloudflare R2
   - Test uses local filesystem

4. **Skill Installation**
   - Production installs to `~/.claude/skills/`
   - Test installs to `test-installation/`

## Next Steps

Once tests pass:

1. ✅ Core marketplace functionality working
2. 🔄 Add real CLAWD wallet integration
3. ☁️ Deploy backend to Fly.io
4. 🗄️ Use managed PostgreSQL (Supabase/Neon)
5. 📦 Upload skills to Cloudflare R2
6. 🌐 Set up custom domain
7. 🚀 Launch to public!

## Support

Issues with tests? Check:
- Server logs in backend terminal
- Database content in Prisma Studio
- Test artifacts in test-e2e/

For bugs, open an issue at: github.com/clawd-market/issues
