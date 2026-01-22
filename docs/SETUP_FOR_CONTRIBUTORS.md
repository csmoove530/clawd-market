# Setup Guide for Contributors

Complete guide to setting up CLAWD Market for local development.

## Prerequisites

- **Node.js** 18+ and npm
- **PostgreSQL** 14+ with pgvector
- **Git**
- **OpenRouter API key** - Get one at https://openrouter.ai

## Quick Setup

### 1. Fork and Clone

```bash
git clone https://github.com/YOUR_USERNAME/clawd-market.git
cd clawd-market
npm install
```

### 2. Set Up PostgreSQL

```bash
# macOS
brew install postgresql@14 pgvector
brew services start postgresql@14
createdb clawdmarket
psql -d clawdmarket -c "CREATE EXTENSION vector;"

# Ubuntu
sudo apt install postgresql postgresql-14-pgvector
createdb clawdmarket
psql -d clawdmarket -c "CREATE EXTENSION vector;"
```

### 3. Configure Environment

```bash
cp backend/.env.example backend/.env

# Generate secrets
openssl rand -hex 32  # Use for JWT_SECRET
openssl rand -hex 32  # Use for GITHUB_TOKEN_ENCRYPTION_KEY

# Edit backend/.env with your values
```

### 4. Initialize Database

```bash
cd backend
npm run db:push
npm run dev
```

Visit http://localhost:3000/health to verify.

See full documentation for troubleshooting and advanced setup.
