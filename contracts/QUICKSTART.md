# Quick Start: Deploy CLAWD Market Splitter V2

**Estimated time:** 30 minutes (excluding audit wait time)

## What's Been Fixed?

✅ **Critical:** Reentrancy vulnerability
✅ **High:** Precision loss on small payments
✅ **Medium:** Treasury manipulation, event coverage
✅ **Low:** Input validation, gas optimization docs
✅ **Enhanced:** SafeERC20, Pausable, multisig checks

Full details: [SECURITY_FIXES.md](./SECURITY_FIXES.md)

---

## Prerequisites

```bash
# 1. ETH on Base mainnet (for gas, ~$0.50)
# 2. Platform treasury wallet address
# 3. Node.js 18+ installed
# 4. Git repository access
```

---

## Step 1: Environment Setup (5 min)

```bash
cd ~/clawd-market/contracts

# Install dependencies
npm install

# Create .env file
cat > .env << 'EOF'
# Deployer wallet (needs ETH for gas)
DEPLOYER_PRIVATE_KEY="0xYOUR_PRIVATE_KEY_HERE"

# Platform treasury (receives 1% fees)
PLATFORM_TREASURY_ADDRESS="0xYOUR_TREASURY_ADDRESS_HERE"

# RPC URL (optional, uses public by default)
BASE_RPC_URL="https://mainnet.base.org"
EOF

# IMPORTANT: Never commit .env!
echo ".env" >> .gitignore
```

**Security Note:** Use a dedicated deployment wallet, not your main wallet!

---

## Step 2: Compile Contract (2 min)

```bash
npm run compile
```

Expected output:
```
Compiled 15 Solidity files successfully
```

---

## Step 3: Deploy to Testnet First (5 min)

**Always test on Base Sepolia before mainnet!**

```bash
# Get testnet ETH from Base Sepolia faucet:
# https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet

# Deploy to testnet
npm run deploy:testnet
```

Expected output:
```
✅ ClawdMarketSplitterV2 deployed to: 0x...
```

**Test the deployment:**
```bash
# Try a test payment on testnet
# Use testnet USDC from faucet
```

---

## Step 4: Deploy to Mainnet (3 min)

**Only after successful testnet deployment!**

```bash
npm run deploy

# Or explicitly:
npm run deploy:v2
```

Save the output! You'll see:
```
📍 Contract Address: 0xYOUR_DEPLOYED_ADDRESS
```

---

## Step 5: Verify on BaseScan (2 min)

```bash
# Replace with your deployed address
export CONTRACT_ADDRESS="0xYOUR_DEPLOYED_ADDRESS"
export USDC_ADDRESS="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
export TREASURY="0xYOUR_TREASURY_ADDRESS"

npx hardhat verify --network base \
  $CONTRACT_ADDRESS \
  "$USDC_ADDRESS" \
  "$TREASURY"
```

Check verification at:
```
https://basescan.org/address/YOUR_DEPLOYED_ADDRESS#code
```

---

## Step 6: Update Backend (2 min)

```bash
cd ~/clawd-market/backend

# Edit .env
nano .env
```

Add this line:
```bash
PAYMENT_SPLITTER_ADDRESS="0xYOUR_DEPLOYED_ADDRESS"
```

Update payment request generation:
```bash
# Edit src/x402/payment-request.ts
# Change from two recipients to single splitter address
```

Restart backend:
```bash
cd ~/clawd-market
./start-market.sh
```

---

## Step 7: Setup Multisig (10 min)

**CRITICAL: Do not use in production without multisig!**

### A. Create Gnosis Safe

1. Go to https://app.safe.global/welcome
2. Connect wallet
3. Click "Create new Safe"
4. Select "Base" network
5. Add signers (recommend 3-of-5):
   - Signer 1: [Name/Role]
   - Signer 2: [Name/Role]
   - Signer 3: [Name/Role]
   - Signer 4: [Name/Role]
   - Signer 5: [Name/Role]
6. Set threshold: 3
7. Deploy Safe

### B. Transfer Ownership

```bash
# Using cast (foundry)
cast send $CONTRACT_ADDRESS \
  "transferOwnership(address)" \
  $GNOSIS_SAFE_ADDRESS \
  --private-key $DEPLOYER_PRIVATE_KEY \
  --rpc-url https://mainnet.base.org

# Verify production readiness
cast call $CONTRACT_ADDRESS \
  "isProductionReady()" \
  --rpc-url https://mainnet.base.org

# Should return: true (0x0000...0001)
```

### C. Verify Multisig Control

```bash
# Check owner
cast call $CONTRACT_ADDRESS "owner()" --rpc-url https://mainnet.base.org

# Should match your Gnosis Safe address
```

---

## Step 8: Test End-to-End (5 min)

```bash
# Test a real purchase
node ~/clawd-market/skill/clawd-market-cli.js

# Search for a skill
# Select and purchase
# Verify payment on BaseScan
```

Check transaction on BaseScan:
```
https://basescan.org/tx/TRANSACTION_HASH
```

Verify:
- ✅ One transaction (not two)
- ✅ 99% went to seller
- ✅ 1% went to treasury
- ✅ PaymentSplit event emitted

---

## Step 9: Setup Monitoring (Optional but Recommended)

### A. Event Monitoring

```javascript
// monitor.js
const { ethers } = require('ethers');

const provider = new ethers.JsonRpcProvider('https://mainnet.base.org');
const splitter = new ethers.Contract(
  process.env.CONTRACT_ADDRESS,
  ABI,
  provider
);

// Listen for payments
splitter.on("PaymentSplit", (seller, buyer, sellerAmt, platformAmt, total, skill) => {
  console.log(`💰 Payment: ${ethers.formatUnits(total, 6)} USDC for ${skill}`);
  // Send to analytics, Discord, etc.
});

// Listen for emergency pause
splitter.on("Paused", () => {
  console.error("🚨 EMERGENCY: Contract paused!");
  // Alert team immediately
});

// Listen for treasury changes
splitter.on("TreasuryProposed", (old, new, time) => {
  console.warn(`⚠️ Treasury change proposed: ${old} → ${new}`);
  // Review proposal
});
```

### B. Run Monitor

```bash
node monitor.js
```

---

## Step 10: Professional Audit (2-4 weeks)

**Do not launch without audit!**

### Recommended Auditors

1. **Trail of Bits**
   - Contact: https://trailofbits.com/contact/
   - Cost: $20k-$30k
   - Timeline: 2-3 weeks

2. **Quantstamp**
   - Contact: https://quantstamp.com/contact
   - Cost: $15k-$25k
   - Timeline: 2-4 weeks

3. **Halborn**
   - Contact: https://www.halborn.com/contact
   - Cost: $15k-$30k
   - Timeline: 2-3 weeks

### What to Send Auditors

- [ ] Contract source: `PaymentSplitterV2.sol`
- [ ] Test suite: `test/PaymentSplitterV2.test.ts`
- [ ] Deployment scripts
- [ ] README and documentation
- [ ] Deployment address (if already deployed)
- [ ] Scope: Single contract, ~220 lines

---

## Troubleshooting

### "Insufficient funds for gas"
```bash
# Get ETH on Base
# Use Coinbase or bridge from mainnet
```

### "Invalid treasury address"
```bash
# Verify PLATFORM_TREASURY_ADDRESS in .env is set
# Must be checksummed (0xABC... not 0xabc...)
```

### "Contract verification failed"
```bash
# Ensure compiler version matches
# Check constructor arguments are correct
# Try manual verification on BaseScan
```

### "isProductionReady() returns false"
```bash
# Owner is still EOA (not multisig)
# Transfer ownership to Gnosis Safe first
```

---

## Emergency Procedures

### If Exploit Discovered

1. **Pause immediately** (requires multisig signatures):
   ```bash
   # Via Gnosis Safe UI
   # Call: pause()
   ```

2. **Assess damage**:
   - Check recent transactions
   - Calculate losses
   - Identify vulnerability

3. **Fix and redeploy**:
   - Deploy patched contract
   - Update backend configuration
   - Resume operations

4. **Post-mortem**:
   - Document incident
   - Notify affected users
   - Publish transparency report

---

## Post-Deployment Checklist

- [ ] Contract deployed to Base mainnet
- [ ] Contract verified on BaseScan
- [ ] Ownership transferred to multisig
- [ ] `isProductionReady()` returns true
- [ ] Backend updated with new address
- [ ] End-to-end purchase tested
- [ ] Monitoring setup (optional)
- [ ] Professional audit scheduled
- [ ] Bug bounty program planned
- [ ] Incident response plan documented
- [ ] Team trained on emergency procedures

---

## Configuration Reference

### Contract Constants

| Constant | Value | Description |
|----------|-------|-------------|
| PLATFORM_FEE_BPS | 100 | 1% = 100 basis points |
| BPS_DENOMINATOR | 10000 | 100% = 10000 bps |
| MIN_AMOUNT | 1e6 | 1 USDC minimum (6 decimals) |
| TREASURY_DELAY | 172800 | 2 days in seconds |

### Gas Costs (Approximate)

| Operation | Gas | Cost @ 0.01 gwei |
|-----------|-----|------------------|
| Deploy | ~700k | ~$0.15 |
| Payment | ~110k | ~$0.02 |
| Pause | ~30k | ~$0.006 |
| Propose Treasury | ~60k | ~$0.012 |
| Execute Treasury | ~40k | ~$0.008 |

---

## Next Steps After Deployment

1. **Week 1-2:** Test on mainnet with small payments
2. **Week 2-4:** Professional security audit
3. **Week 4-5:** Address audit findings (if any)
4. **Week 5-6:** Launch bug bounty program
5. **Week 6+:** Full production launch

---

## Support

- **Documentation:** [README.md](./README.md)
- **Security Fixes:** [SECURITY_FIXES.md](./SECURITY_FIXES.md)
- **Audit Report:** Contact for full report
- **Questions:** security@clawdmarket.xyz

---

## Summary

**What You Get with V2:**

✅ Reentrancy protection
✅ SafeERC20 transfers
✅ Emergency pause
✅ 2-day treasury timelock
✅ Minimum payment enforcement
✅ Complete input validation
✅ Production readiness checks
✅ Comprehensive test coverage

**Production Ready:** After multisig setup + professional audit

**Total Cost:** ~$0.50 deployment + $15k-$30k audit

**Time to Production:** 3-5 weeks (including audit)

Ready to deploy? Start with Step 1! 🚀
