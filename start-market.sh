#!/bin/bash

# CLAWD Market Server Startup Script
# Ensures the correct server is running on port 3000

echo "🦁 Starting CLAWD Market Server..."
echo ""

# Kill any existing processes on port 3000
echo "🧹 Cleaning up port 3000..."
lsof -ti:3000 | xargs kill -9 2>/dev/null
sleep 1

# Kill any clawd-pay processes that might interfere
pkill -f "clawd-pay" 2>/dev/null
sleep 1

# Start CLAWD Market backend
cd "$(dirname "$0")/backend"

echo "🚀 Starting CLAWD Market backend..."
npm run dev > /tmp/clawd-market-server.log 2>&1 &
SERVER_PID=$!

# Wait for server to start
echo "⏳ Waiting for server to initialize..."
sleep 3

# Verify server is running
if curl -s http://localhost:3000/health | grep -q "ok"; then
    echo "✅ CLAWD Market server is running!"
    echo "   • Health: http://localhost:3000/health"
    echo "   • API: http://localhost:3000/api/v1"
    echo "   • Logs: tail -f /tmp/clawd-market-server.log"
    echo "   • PID: $SERVER_PID"
    echo ""
    echo "📚 Ready to browse skills! Run: ./clawd-market"
    echo ""
else
    echo "❌ Failed to start server. Check logs:"
    echo "   tail -f /tmp/clawd-market-server.log"
    exit 1
fi
