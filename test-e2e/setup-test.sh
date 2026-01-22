#!/bin/bash

# CLAWD Market - Test Setup Script
# Prepares the environment for end-to-end testing

set -e

echo "🧪 CLAWD Market - Test Setup"
echo "=============================="
echo ""

# Check if PostgreSQL is running
echo "Checking PostgreSQL..."
if ! command -v psql &> /dev/null; then
    echo "❌ PostgreSQL not found. Please install PostgreSQL 14+"
    exit 1
fi
echo "✓ PostgreSQL found"

# Check if database exists, create if not
DB_NAME="clawdmarket"
echo ""
echo "Checking database '$DB_NAME'..."
if psql -lqt | cut -d \| -f 1 | grep -qw $DB_NAME; then
    echo "✓ Database '$DB_NAME' exists"
else
    echo "Creating database '$DB_NAME'..."
    createdb $DB_NAME
    echo "✓ Database created"
fi

# Enable pgvector extension
echo ""
echo "Enabling pgvector extension..."
psql -d $DB_NAME -c "CREATE EXTENSION IF NOT EXISTS vector;" > /dev/null 2>&1
echo "✓ pgvector enabled"

# Check if backend .env exists
echo ""
echo "Checking backend configuration..."
if [ ! -f "../backend/.env" ]; then
    echo "⚠️  No .env file found, copying from .env.example..."
    cp ../backend/.env.example ../backend/.env
    echo "✓ .env file created"
    echo ""
    echo "⚠️  IMPORTANT: Edit backend/.env with your:"
    echo "   - OpenAI API key (OPENAI_API_KEY)"
    echo "   - Treasury wallet address (TREASURY_WALLET_ADDRESS)"
    echo ""
else
    echo "✓ .env file exists"
fi

# Push database schema
echo ""
echo "Pushing database schema..."
cd ../backend
npm run db:push > /dev/null 2>&1
cd ../test-e2e
echo "✓ Database schema up to date"

# Install test dependencies
echo ""
echo "Installing test dependencies..."
npm install > /dev/null 2>&1
echo "✓ Dependencies installed"

# Create test directories
echo ""
echo "Creating test directories..."
mkdir -p test-installation
echo "✓ Test directories created"

echo ""
echo "=============================="
echo "✅ Test setup complete!"
echo ""
echo "Next steps:"
echo "  1. Start the backend server:"
echo "     cd backend && npm run dev"
echo ""
echo "  2. Run the end-to-end test:"
echo "     cd test-e2e && npm test"
echo ""
