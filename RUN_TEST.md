# Quick Test Guide

Run the complete end-to-end test to verify CLAWD Market works!

## Prerequisites

- PostgreSQL 14+ installed
- Node.js 18+ installed
- 5 minutes of your time

## Step-by-Step

### 1. Setup Test Environment

```bash
cd ~/clawd-market/test-e2e
./setup-test.sh
```

This prepares the database and installs dependencies.

### 2. Configure OpenAI API Key

Edit `backend/.env` and add your OpenAI key:

```bash
OPENAI_API_KEY="sk-your-actual-key-here"
```

(Required for semantic search embeddings)

### 3. Start Backend Server

Open a terminal:

```bash
cd ~/clawd-market/backend
npm run dev
```

Wait for: `✅ Server running at http://localhost:3000`

### 4. Run Test (New Terminal)

Open another terminal:

```bash
cd ~/clawd-market/test-e2e
npm test
```

## What Happens

The test will:

**As a SELLER:**
1. ✅ Package a sample skill (commit-wizard)
2. ✅ Publish it to the marketplace for $3 USDC
3. ✅ Verify it's retrievable

**As a BUYER:**
1. ✅ Search for skills with natural language
2. ✅ Get x402 payment requirements (402 response)
3. ✅ Simulate USDC payment on Base L2
4. ✅ Download skill with payment proof
5. ✅ Verify file integrity (SHA256)
6. ✅ Install skill locally
7. ✅ Submit a 5-star review

## Success Output

```
====================================================================
🎉 ALL TESTS PASSED! 🎉
====================================================================

✅ Seller Flow:
   • Skill packaged and encoded
   • Metadata parsed correctly
   • Skill published to marketplace
   • Skill retrievable via API

✅ Buyer Flow:
   • Semantic search working
   • x402 payment protocol correct
   • Payment verification (mocked)
   • Skill download successful
   • File integrity verified
   • Installation completed
   • Review system functional

✅ Total execution time: 3.42s

Next Steps:
  1. Check test-e2e/test-installation/ for downloaded skill
  2. View database with: npm run db:studio
  3. Deploy to production!
```

## Inspect Results

### View Database

```bash
cd ~/clawd-market
npm run db:studio
```

Opens at http://localhost:5555 - you'll see:
- Published skill (commit-wizard)
- Seller and buyer users
- Purchase record
- Review

### Check Downloaded Skill

```bash
ls -la ~/clawd-market/test-e2e/test-installation/
```

## Troubleshooting

### "Server not running"
Start backend: `cd backend && npm run dev`

### "Database error"
Run setup again: `cd test-e2e && ./setup-test.sh`

### "OpenAI API error"
Add your key to `backend/.env`

## What's Next?

Once tests pass, you're ready to:
1. ✅ Deploy the backend
2. ✅ Integrate real CLAWD wallet payments
3. ✅ Launch to production!

See `README.md` for full deployment guide.
