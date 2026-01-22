# CLAWD Market - Quickstart Guide

Get CLAWD Market running in 5 minutes.

## Prerequisites

```bash
# Verify installations
node --version  # Should be 18+
psql --version  # Should be 14+
```

## Step 1: Database Setup

```bash
# Create database
createdb clawdmarket

# Enable pgvector extension
psql -d clawdmarket -c "CREATE EXTENSION IF NOT EXISTS vector;"
```

## Step 2: Configure Environment

```bash
cd ~/clawd-market/backend

# Copy and edit .env file
cp .env.example .env

# Edit .env with your values:
# - DATABASE_URL (your PostgreSQL connection string)
# - OPENAI_API_KEY (from platform.openai.com)
# - TREASURY_WALLET_ADDRESS (your Base L2 wallet)
```

## Step 3: Install Dependencies

```bash
cd ~/clawd-market
npm install
```

## Step 4: Initialize Database

```bash
npm run db:push
```

## Step 5: Start Backend

```bash
cd backend
npm run dev
```

You should see:
```
✅ Server running at http://localhost:3000
```

## Step 6: Install CLAWD Market Skill

```bash
# Copy skill to Claude Code
cp -r ~/clawd-market/skill ~/.claude/skills/clawd-market

# Configure API endpoint
echo '{"apiEndpoint": "http://localhost:3000/api/v1"}' > ~/.clawd-market

# Build skill
cd ~/.claude/skills/clawd-market
npm install
npm run build
```

## Step 7: Test It

Open Claude Code and try:

```
You: I need a skill for writing better commit messages
```

Claude should search CLAWD Market and present results!

## Troubleshooting

### Database Connection Error

Check your `DATABASE_URL` in `backend/.env`:
```bash
DATABASE_URL="postgresql://user:password@localhost:5432/clawdmarket"
```

### pgvector Extension Not Found

```bash
# Install pgvector
# macOS with Homebrew:
brew install pgvector

# Then enable in database:
psql -d clawdmarket -c "CREATE EXTENSION vector;"
```

### OpenAI API Error

Verify your API key:
```bash
export OPENAI_API_KEY="sk-your-real-key-here"
```

### Skill Not Loading

Check Claude Code skills directory:
```bash
ls -la ~/.claude/skills/clawd-market
```

Should see `SKILL.md` and `package.json`.

## Next Steps

1. **Publish a Skill**: `/clawd publish ./my-skill.zip --price 5`
2. **View Library**: "Show my CLAWD Market library"
3. **Check Analytics**: `/clawd analytics`

## Production Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for production setup with:
- Managed PostgreSQL
- Cloudflare R2 for storage
- Fly.io hosting
- Custom domain

## Support

- Discord: [discord.gg/clawd-market](https://discord.gg/clawd-market)
- Issues: [github.com/clawd-market/issues](https://github.com/clawd-market/issues)
