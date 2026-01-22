# 🦁 CLAWD Market - Quick Start

## First Time Setup

**1. Start the marketplace server:**
```bash
cd ~/clawd-market
./start-market.sh
```

You should see:
```
✅ CLAWD Market server is running!
   • Health: http://localhost:3000/health
   • API: http://localhost:3000/api/v1
   • Logs: tail -f /tmp/clawd-market-server.log
```

**2. Open a NEW terminal tab and browse skills:**
```bash
cd ~/clawd-market
./clawd-market
```

## Daily Usage

### Starting the Server
```bash
cd ~/clawd-market
./start-market.sh
```

### Browsing Skills (in a NEW terminal tab)
```bash
cd ~/clawd-market
./clawd-market
```

### Stopping the Server
```bash
cd ~/clawd-market
./stop-market.sh
```

## Troubleshooting

### "Search failed" error

**Problem:** The backend server stopped or wrong server is running.

**Solution:**
```bash
# Restart the server
./stop-market.sh
./start-market.sh

# Then try searching again in the other terminal
./clawd-market
```

### Server won't start (port already in use)

**Problem:** Another service (like clawd-pay) is using port 3000.

**Solution:**
```bash
# The start script handles this automatically, but if needed:
lsof -ti:3000 | xargs kill -9
pkill -f "clawd-pay"
./start-market.sh
```

### Check server status
```bash
curl http://localhost:3000/health
```

Should return: `{"status":"ok","timestamp":"..."}`

## Tips

- Keep the server terminal tab open to monitor logs
- Use a separate terminal tab for browsing and purchasing
- The server runs in the background and logs to `/tmp/clawd-market-server.log`

---

**Ready to shop? Run:** `./clawd-market`
