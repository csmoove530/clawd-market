#!/bin/bash

# CLAWD Market Server Stop Script

echo "🛑 Stopping CLAWD Market Server..."

# Kill processes on port 3000
lsof -ti:3000 | xargs kill -9 2>/dev/null

if [ $? -eq 0 ]; then
    echo "✅ Server stopped"
else
    echo "ℹ️  No server was running on port 3000"
fi
