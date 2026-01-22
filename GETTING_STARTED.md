# 🦁 CLAWD Market - Getting Started

Welcome to **CLAWD Market** - the first marketplace for Claude Code skills with x402 payments!

## What is CLAWD Market?

CLAWD Market is a terminal-native marketplace where developers can discover, browse, and purchase Claude Code skills using USDC on Base L2. It's built for "vibe coders" who want to stay in their flow without leaving the terminal.

## Quick Start (First-Time User)

### Prerequisites

- **Node.js v18+** installed
- **CLAWD Wallet** with USDC on Base L2 (optional, but recommended)
  - If you don't have it: [Install CLAWD Wallet](https://github.com/clawd/x402-wallet-mcp)
  - Fund it with at least a few dollars of USDC on Base

### Installation

```bash
# Navigate to CLAWD Market directory
cd ~/clawd-market

# Create a global link (one-time setup)
npm link ./skill

# Now you can use it from anywhere!
clawd-market
```

### Alternative: Run Directly

```bash
# Without installing globally
cd ~/clawd-market/skill
node clawd-market-cli.js
```

## Usage

### Interactive Mode (Recommended for First Time)

Simply run:

```bash
clawd-market
```

This will:
1. Welcome you to the marketplace
2. Let you search for skills
3. Browse results with ratings and prices
4. View detailed skill information
5. Purchase with CLAWD Wallet or manual payment

### Search Mode

```bash
# Search for specific skills
clawd-market search obsidian
clawd-market search automation tools
clawd-market search markdown converter
```

## Your First Purchase

Let's walk through buying your first skill:

### Step 1: Launch the marketplace

```bash
clawd-market
```

### Step 2: Search for skills

When prompted, try searching for:
- `obsidian` - Find the Obsidian file converter
- `markdown` - Tools for markdown processing
- `automation` - Productivity skills

### Step 3: Browse results

You'll see:
- Skill names and descriptions
- Prices in USDC
- Star ratings and review counts
- Download counts
- Relevance matching score
- **Top Pick** recommendation

### Step 4: Select a skill

Enter the number of the skill you want to learn more about.

### Step 5: View details

See full description, pricing, version, and reviews.

### Step 6: Purchase

Choose your payment method:

**Option A: CLAWD Wallet (Easiest)**
- If you have CLAWD Wallet installed, it will be detected automatically
- Confirm the payment
- Follow the prompts to complete the transaction

**Option B: Manual Payment**
- You'll get payment addresses for Base L2 USDC
- Send the payment from your preferred wallet
- Enter the transaction hash
- Skill downloads automatically!

### Step 7: Install your skill

```bash
# Unzip the downloaded skill
unzip ~/.clawd-market/downloads/skill-name.zip

# Review the skill
cat SKILL.md

# Copy to Claude Code skills directory
cp SKILL.md ~/path/to/your/skills/
```

## Example Session

```bash
$ clawd-market

🦁 Welcome to CLAWD Market
═══════════════════════════════════════════════════════════════

The marketplace for Claude Code skills

What would you like to do?

  1. Search for skills
  2. Browse all skills
  3. Exit

Your choice (1-3): 1

🔍 What kind of skill are you looking for? obsidian

🔍 Searching for: "obsidian"

📚 Available Skills:

1. Obsidian File to Skill Converter
   Convert Obsidian markdown files into properly formatted Claude Code skills
   💰 Price: $1.00 USDC  |  ⭐ 0 (0 reviews)  |  📥 0 downloads
   🎯 Match: 80%

💡 Top Pick: obsidian-file-to-skill
   Best semantic match (0.80), highly rated (0.0★)

Enter skill number to view details (or 0 to search again): 1

📖 Obsidian File to Skill Converter
─────────────────────────────────────────────────────────────────

Convert Obsidian markdown files into properly formatted Claude Code skills

💰 Price: $1.00 USDC
⭐ Rating: 0 (0 reviews)
📥 Downloads: 0
📦 Version: 1.0.0

Would you like to purchase this skill? (yes/no): yes

💳 Purchase: Obsidian File to Skill Converter
─────────────────────────────────────────────────────────────────

🦁 CLAWD Wallet detected!

Pay with CLAWD Wallet? (yes/no): yes

[Payment proceeds...]

✅ PURCHASE SUCCESSFUL!
```

## Payment Details

### Supported Payment Method

- **USDC on Base L2**
  - Network: Base (Chain ID: 8453)
  - Token: USDC (0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913)

### Payment Split

Every purchase automatically splits payment:
- **99%** to the skill creator
- **1%** platform fee to support CLAWD Market

### Supported Wallets

- CLAWD Wallet (recommended)
- Coinbase Wallet
- MetaMask
- Any Base-compatible wallet

## FAQ

### Where are downloaded skills saved?

All purchased skills are saved to: `~/.clawd-market/downloads/`

### How do I verify my payment?

Every transaction gives you a BaseScan link:
```
https://basescan.org/tx/YOUR_TX_HASH
```

### What if I don't have USDC on Base?

You can:
1. Bridge from Ethereum mainnet using [Base Bridge](https://bridge.base.org)
2. Buy USDC directly on Base via Coinbase
3. Use any DEX on Base

### Can I get a refund?

Cryptocurrency transactions are irreversible. Please review skills carefully before purchasing.

### Is my payment information secure?

Yes! CLAWD Market uses:
- x402 protocol for payment verification
- Self-custodial wallets (you control your keys)
- On-chain payment verification
- No credit cards or personal information stored

## Troubleshooting

### "CLAWD Wallet not detected"

Make sure CLAWD Wallet is installed:
```bash
which clawd
```

If not installed, visit: https://github.com/clawd/x402-wallet-mcp

### "Insufficient balance"

Check your CLAWD Wallet balance:
```bash
clawd balance
```

Fund your wallet with USDC on Base if needed.

### "Download failed"

Make sure:
1. Your transaction was confirmed on-chain
2. You're using the correct transaction hash
3. The server is running: `curl http://localhost:3000/health`

### "Search returns no results"

Try:
- Different search terms
- Broader keywords
- Browse all skills instead of searching

## Advanced Usage

### Environment Variables

```bash
# Custom marketplace URL (default: http://localhost:3000/api/v1)
export CLAWD_MARKET_URL=https://your-marketplace.com/api/v1

# Run CLI
clawd-market
```

### Programmatic Access

You can also use the API directly:

```javascript
// Search for skills
const response = await fetch('http://localhost:3000/api/v1/search', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: 'obsidian', limit: 10 })
});

const results = await response.json();
```

## What's Next?

- **Publish your own skills** and earn USDC
- **Leave reviews** to help other developers
- **Share your favorite skills** with the community
- **Build on CLAWD Market** - it's all open source!

## Support

- **Issues**: Open an issue in the GitHub repo
- **Questions**: Check the FAQ above
- **Community**: Join the x402 Discord

---

**Happy skill shopping! 🛍️**

Built with ❤️ for developers who live in the terminal

🦁 **CLAWD Market** - *Don't leave your terminal to buy skills*
