# Test Your Obsidian-File-To-Skill on CLAWD Market

This guide will help you publish and test buying your **obsidian-file-to-skill** on CLAWD Market!

## One-Command Test

We've created a script that does everything automatically:

```bash
cd ~/clawd-market/test-e2e
./test-obsidian-skill-full.sh
```

That's it! The script will:
1. ✅ Check all prerequisites
2. ✅ Install dependencies
3. ✅ Setup database
4. ✅ Start backend server
5. ✅ Publish your skill ($5 USDC)
6. ✅ Search for it via semantic search
7. ✅ Test the x402 payment flow
8. ✅ Download and install it
9. ✅ Clean up and stop server

## What to Expect

### Output Preview

```
=================================================================
CLAWD MARKET - OBSIDIAN SKILL E2E TEST
=================================================================

This will:
  1. 🚀 Start the backend server
  2. 📤 Publish your obsidian-file-to-skill ($5 USDC)
  3. 🛒 Test buying the skill
  4. ✅ Verify everything works end-to-end

Checking Prerequisites
─────────────────────────────────────────────────────────────────
✓ Node.js v20.x.x
✓ PostgreSQL found
✓ Skill ZIP ready (9.8K)

Installing Dependencies
─────────────────────────────────────────────────────────────────
✓ All dependencies installed

Checking Database
─────────────────────────────────────────────────────────────────
✓ Database 'clawdmarket' exists
✓ pgvector enabled

Database Schema
─────────────────────────────────────────────────────────────────
→ Pushing Prisma schema...
✓ Database schema up to date

Checking Configuration
─────────────────────────────────────────────────────────────────
✓ Configuration looks good

Starting Backend Server
─────────────────────────────────────────────────────────────────
→ Starting server in background...
→ Server PID: 12345
→ Server logs: /tmp/clawd-market-backend.log
→ Waiting for server to start...
..
✓ Server is ready! (took 2s)

Publishing Obsidian-File-To-Skill
─────────────────────────────────────────────────────────────────
→ Running publish script...

📤 Publishing obsidian-file-to-skill to CLAWD Market

✓ Server is running

📦 Step 1: Encoding skill file...
   ✓ Encoded 9.80 KB to base64

📋 Step 2: Preparing metadata...
   ✓ Metadata prepared:
     - Name: Obsidian File to Skill Converter
     - Slug: obsidian-file-to-skill
     - Price: $5.00 USDC
     - Tags: obsidian, skill-generator, markdown, automation, development

🚀 Step 3: Publishing to CLAWD Market...
   → POST http://localhost:3000/api/v1/skills
   ✓ Skill published successfully!
     - Skill ID: clk1x2y3z4...
     - Slug: obsidian-file-to-skill

🔍 Step 4: Verifying skill is live...
   ✓ Skill is live and retrievable
     - Name: Obsidian File to Skill Converter
     - Price: $5.00 USDC
     - Rating: 0⭐ (0 reviews)
     - Downloads: 0

============================================================
✅ OBSIDIAN-FILE-TO-SKILL PUBLISHED!
============================================================

Now you can buy it with:
  "I need the obsidian file to skill converter"
  or
  "I want to convert markdown to Claude skills"

✓ Skill published successfully!

Testing Skill Purchase Flow
─────────────────────────────────────────────────────────────────
→ Creating custom buyer test...
→ Running buyer test...

🛒 Testing Purchase of obsidian-file-to-skill

🔍 Searching for skill...
   ✓ Found: Obsidian File to Skill Converter
   💰 Price: $5.00 USDC
   🎯 Relevance: 0.96

💳 Getting payment requirements...
   ✓ 402 Payment Required
   Price: $5.00 USDC
   Recipients:
     - 0x742d35Cc... → $4.95 (99%)
     - 0x00000000... → $0.05 (1%)

⚡ Simulating payment...
   ✓ Mock payment: 0x8f3a2c1b9e4d7f6a...

📥 Downloading skill...
   ✓ Downloaded 9.80 KB
   Version: 1.0.0
   Hash: b7c9d1e2f3a4b8c7...

📦 Installing skill...
   ✓ Installed to: ./test-installation/obsidian-file-to-skill.zip

=================================================================
✅ PURCHASE TEST SUCCESSFUL!
=================================================================

🎉 You successfully "bought" your own skill!
   • Searched and found it
   • Got x402 payment requirements
   • Simulated USDC payment
   • Downloaded and installed

Check: test-installation/obsidian-file-to-skill.zip

=================================================================
🎉 ALL TESTS PASSED!
=================================================================

Summary:
  ✅ Backend server started
  ✅ obsidian-file-to-skill published ($5 USDC)
  ✅ Skill discovered via semantic search
  ✅ x402 payment flow tested
  ✅ Skill downloaded and installed

Your skill is now live on CLAWD Market!

Next steps:
  • View database: npm run db:studio
  • Check server logs: tail -f /tmp/clawd-market-backend.log
  • Test installation: ls -la test-installation/

Server will stop when you exit this script.
Press Ctrl+C to stop everything, or wait...

→ Cleaning up...
→ Stopping backend server (PID: 12345)...
✓ Backend stopped

✓ Done! Server stopped.
```

## What Gets Tested

### Seller Flow (Publishing)
- ✅ Package skill ZIP from ~/.claude/skills/obsidian-file-to-skill
- ✅ Parse SKILL.md metadata
- ✅ Encode to base64
- ✅ POST to /api/v1/skills
- ✅ Verify skill is retrievable

### Buyer Flow (Purchasing)
- ✅ Semantic search: "convert obsidian markdown to claude skills"
- ✅ Find your skill via vector similarity
- ✅ GET x402 payment requirements (402 response)
- ✅ Simulate USDC payment on Base L2
- ✅ Download with payment proof
- ✅ Verify file integrity
- ✅ Install to test-installation/

### Database Verification
After the test, check the database:

```bash
cd ~/clawd-market
npm run db:studio
```

Opens at http://localhost:5555 - you'll see:
- **Skill**: obsidian-file-to-skill ($5 USDC)
- **User**: Your seller wallet
- **Purchase**: Mock transaction record

## Files Created

After running, check:
```
test-e2e/
├── test-installation/
│   └── obsidian-file-to-skill.zip  # Downloaded skill
├── test-buy-obsidian-skill.js       # Auto-generated buyer test
└── /tmp/
    ├── obsidian-file-to-skill.zip   # Original packaged skill
    └── clawd-market-backend.log     # Server logs
```

## Troubleshooting

### Missing OpenAI API Key

```
❌ OPENAI_API_KEY not set in backend/.env
```

**Fix:** Edit `backend/.env` and add:
```bash
OPENAI_API_KEY="sk-your-real-key-here"
```

### Database Issues

```
❌ Database connection failed
```

**Fix:**
```bash
# Check PostgreSQL is running
psql -l

# Recreate database
dropdb clawdmarket
./setup-test.sh
```

### Port 3000 Already in Use

```
❌ Server failed to start
```

**Fix:**
```bash
# Kill existing process
lsof -ti:3000 | xargs kill -9

# Run test again
./test-obsidian-skill-full.sh
```

### Skill Not Found

If search doesn't find your skill, check:
```bash
# View server logs
tail -f /tmp/clawd-market-backend.log

# Check database
npm run db:studio
# Look in Skills table for obsidian-file-to-skill
```

## Manual Testing (Alternative)

If you prefer to run steps manually:

### 1. Start Server
```bash
cd ~/clawd-market/backend
npm run dev
```

### 2. Publish Skill
```bash
cd ~/clawd-market/test-e2e
node publish-obsidian-skill.js
```

### 3. Search & Buy
```bash
# Edit test-buyer.js to search for your skill
# Change line with searchForSkill() to:
const skill = await searchForSkill('obsidian markdown to claude skills');

# Then run:
node test-buyer.js
```

## Next Steps

Once your test passes:

1. **View Database**
   ```bash
   npm run db:studio
   ```
   See your published skill, purchase record, etc.

2. **Check Downloaded Skill**
   ```bash
   ls -la test-installation/
   unzip -l test-installation/obsidian-file-to-skill.zip
   ```

3. **Test API Directly**
   ```bash
   # Search
   curl -X POST http://localhost:3000/api/v1/search \
     -H "Content-Type: application/json" \
     -d '{"query": "obsidian to skill"}' | jq

   # Get skill details
   curl http://localhost:3000/api/v1/skills/obsidian-file-to-skill | jq
   ```

4. **Deploy to Production**
   - See main README.md for deployment instructions
   - Integrate real CLAWD wallet for payments
   - Use managed PostgreSQL (Supabase/Neon)
   - Deploy backend to Fly.io

## Success Criteria

Your test is successful when:
- ✅ Skill publishes without errors
- ✅ Search finds it with high relevance score
- ✅ x402 payment flow returns correct amounts (99%/1% split)
- ✅ Skill downloads successfully
- ✅ File integrity matches (SHA256)
- ✅ Installation completes

Enjoy testing your skill! 🚀
