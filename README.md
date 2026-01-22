# CLAWD Market

**The WinZip for Claude Code Skills** - An agent-native marketplace enabling skill discovery and purchase through natural conversation, powered by x402 payments.

## 🎯 Overview

CLAWD Market is a terminal-native marketplace for Claude Code skills. No web interface, no browsing - just describe what you need and Claude handles discovery, purchase (via x402 + CLAWD wallet), and installation.

### Key Features

- 🔍 **Natural Language Discovery** - "I need help with database migrations"
- 🤖 **AI-Curated Recommendations** - Claude picks the best match
- ⚡ **Instant Payments** - x402 protocol with USDC on Base L2
- 📦 **Auto-Installation** - Skills ready immediately after purchase
- 💰 **99% to Creators** - Only 1% platform fee

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    User's Terminal                           │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ Claude Code + CLAWD Market Skill                       │ │
│  │  • Natural language processing                         │ │
│  │  • Recommendation display                              │ │
│  │  • x402 payment flow                                   │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ HTTPS + x402
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   CLAWD Market Backend                       │
│  • Search API (semantic embeddings + vector search)         │
│  • x402 Payment Server (payment splitting)                  │
│  • Catalog API (skill CRUD)                                 │
│  • Reviews API (ratings & feedback)                         │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ x402 Payment
                            ▼
┌─────────────────────────────────────────────────────────────┐
│            Seller Wallets (Base L2 USDC)                    │
│  99% of sale price goes directly to skill creators          │
└─────────────────────────────────────────────────────────────┘
```

## 🧪 Testing

**Want to see it work?** We have complete end-to-end tests!

### Option 1: Test with Sample Skill (commit-wizard)
```bash
cd test-e2e
./setup-test.sh  # One-time setup
npm test         # Run full test
```

### Option 2: Test with Your Own Skill (obsidian-file-to-skill)
```bash
cd test-e2e
./test-obsidian-skill-full.sh  # Does everything automatically!
```

This will publish YOUR obsidian-file-to-skill to the marketplace and test buying it!

See [TEST_YOUR_SKILL.md](TEST_YOUR_SKILL.md) for your skill test or [RUN_TEST.md](RUN_TEST.md) for the sample skill test.

## 📋 Prerequisites

- **Node.js** 18+ and npm
- **PostgreSQL** 14+ with pgvector extension
- **OpenAI API Key** (for embeddings)
- **Base L2 RPC** access (for payment verification)
- **CLAWD Wallet** with USDC (for buyers)

## 🚀 Quick Start

### 1. Clone and Install

```bash
cd ~/clawd-market
npm install
```

### 2. Set Up Database

```bash
# Install pgvector extension in PostgreSQL
psql -d clawdmarket -c "CREATE EXTENSION IF NOT EXISTS vector;"

# Configure database URL
cp backend/.env.example backend/.env
# Edit backend/.env with your DATABASE_URL

# Push schema
npm run db:push
```

### 3. Configure Environment

Edit `backend/.env`:

```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/clawdmarket"

# x402 Payment
TREASURY_WALLET_ADDRESS="0xYourTreasuryWallet"
PLATFORM_FEE_BPS=100  # 1%
BASE_RPC_URL="https://mainnet.base.org"
USDC_CONTRACT_ADDRESS="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"

# Storage
SKILLS_STORAGE_PATH="./skills-storage"

# OpenAI (for embeddings)
OPENAI_API_KEY="sk-..."

# Server
PORT=3000
```

### 4. Start Backend

```bash
cd backend
npm run dev
```

Server will start on `http://localhost:3000`

### 5. Install CLAWD Market Skill

```bash
# Copy skill to Claude Code skills directory
cp -r skill ~/.claude/skills/clawd-market

# Configure API endpoint
echo '{"apiEndpoint": "http://localhost:3000/api/v1"}' > ~/.clawd-market
```

## 💡 Usage

### For Buyers

Natural language skill discovery:

```
User: I need a skill that helps me write better tests

Claude: I found 12 skills matching your request. Based on relevance and
        community ratings, I recommend:

  📦 test-master by 0x7a3f...
  ⭐ 4.8 (89 reviews) | 💰 $8 USDC | 📥 456 downloads

  Generates comprehensive test suites with mocks, fixtures, and assertions.

  Reviewer highlights:
  • "Saved me hours on every project"
  • "The mock generation is incredible"

  Why this one: Highest relevance match (0.94) for "tests", top-rated
  in Testing category.

  Ready to purchase and install for $8 USDC?

User: Yes

Claude: ✓ Payment sent via x402 ($8.00 USDC → seller, $0.08 fee)
        ✓ Skill downloaded and verified
        ✓ Installed to ~/.claude/skills/test-master

        test-master is ready! Try: "Generate tests for my API"
```

View your library:

```
User: Show my CLAWD Market library

Claude: Your CLAWD Market library (3 skills):

        📦 test-master ......... $8.00  purchased Jan 15
        📦 api-forge ........... $5.00  purchased Jan 12
        📦 commit-craft ........ $3.00  purchased Jan 10

        Total spent: $16.00 USDC
```

### For Sellers

Publish a skill:

```
User: /clawd publish ./my-skill.zip --price 10

Claude: Publishing my-skill to CLAWD Market...

        Parsing SKILL.md...
        ├── Name: my-skill
        ├── Description: "Database migration automation"
        ├── Tags: database, migrations, postgresql
        └── Version: 1.0.0

        Validating files...
        ├── SKILL.md ✓
        ├── README.md ✓
        └── Total size: 24 KB

        Payment setup...
        ├── x402 wallet: 0x7a3f...
        └── Price: $10.00 USDC (you receive: $9.90)

        ✓ Skill published successfully!
```

Check analytics:

```
User: /clawd analytics

Claude: Analytics for 0x7a3f...

        Revenue: $124.50 USDC
        Skills: 2

        Top Skills:
        • my-skill - $10.00 (15 sales, 8 reviews)
        • db-tools - $3.00 (25 sales, 12 reviews)
```

## 🔧 API Endpoints

### Search

```bash
POST /api/v1/search
{
  "query": "TypeScript types from database",
  "limit": 10
}
```

### x402 Payment (Skill Download)

```bash
# Without payment - returns 402
GET /api/v1/x402/skills/:slug

# With payment proof - returns skill ZIP
GET /api/v1/x402/skills/:slug
X-Payment-Proof: 0x<transaction-hash>
```

### Publish Skill

```bash
POST /api/v1/skills
{
  "slug": "my-skill",
  "name": "My Awesome Skill",
  "description": "Does amazing things",
  "tags": ["utility", "automation"],
  "version": "1.0.0",
  "priceUSDC": "5.00",
  "sellerWallet": "0x...",
  "fileData": "<base64-encoded-zip>"
}
```

### Submit Review

```bash
POST /api/v1/reviews
{
  "skillSlug": "my-skill",
  "reviewerWallet": "0x...",
  "rating": 5,
  "content": "Amazing skill!"
}
```

## 🛠️ Development

### Project Structure

```
clawd-market/
├── backend/              # x402 payment server + APIs
│   ├── src/
│   │   ├── routes/      # API routes
│   │   ├── x402/        # Payment verification
│   │   ├── services/    # Embeddings, etc.
│   │   └── db/          # Prisma client
│   ├── prisma/
│   │   └── schema.prisma
│   └── package.json
├── skill/               # CLAWD Market Claude Code skill
│   ├── src/
│   │   ├── cli.ts       # Command handlers
│   │   ├── api-client.ts
│   │   ├── installer.ts
│   │   └── config.ts
│   ├── SKILL.md
│   └── package.json
└── packages/
    └── shared/          # Shared types
```

### Running Tests

```bash
# Backend tests
cd backend
npm test

# Skill tests
cd skill
npm test
```

### Database Management

```bash
# Push schema changes
npm run db:push

# Open Prisma Studio
npm run db:studio

# Generate Prisma Client
cd backend && npm run db:generate
```

## 🔐 Security

### Payment Verification

All payments are verified on-chain via Base L2:
- Transaction hash validated
- USDC transfer amounts confirmed
- Recipient addresses verified
- No trust in client-provided data

### Skill Security

- SHA256 file hashing for integrity
- Malware scanning (TODO)
- Community reporting
- Optional code review for "Verified" badge

### Wallet Security

- CLAWD wallet handles all payment signing
- No private keys in skill code
- Transaction logs for audit

## 📊 Payment Flow

```
User confirms purchase ($10 USDC)
       │
       ↓
CLAWD Wallet signs USDC transfer
       │
       ↓
Base L2 Transaction:
  • $9.90 USDC → Seller wallet (99%)
  • $0.10 USDC → Treasury wallet (1%)
       │
       ↓
Server verifies on-chain
       │
       ↓
Skill ZIP served to buyer
```

## 🎯 Roadmap

### Phase 1: MVP (Complete)
- ✅ x402 payment server
- ✅ Semantic search
- ✅ Basic skill installation
- ✅ Reviews system

### Phase 2: Enhancement (In Progress)
- ⏳ Skill updates (free for owners)
- ⏳ Bulk operations for sellers
- ⏳ Advanced analytics
- ⏳ Skill bundles

### Phase 3: Scale
- 🔲 Verified badge program
- 🔲 Referral system
- 🔲 Organization accounts
- 🔲 Skill composition tools

## 🤝 Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🙏 Acknowledgments

Built with:
- [x402 Protocol](https://x402.org) - HTTP 402 payments
- [Hono](https://hono.dev) - Fast web framework
- [Prisma](https://prisma.io) - Database ORM
- [pgvector](https://github.com/pgvector/pgvector) - Vector similarity search
- [Viem](https://viem.sh) - Ethereum library
- [OpenAI](https://openai.com) - Embeddings API

## 📞 Support

- GitHub Issues: [github.com/clawd-market/issues](https://github.com/clawd-market/issues)
- Discord: [discord.gg/clawd-market](https://discord.gg/clawd-market)
- Twitter: [@clawdmarket](https://twitter.com/clawdmarket)

---

**Made with ❤️ for the Claude Code community**
