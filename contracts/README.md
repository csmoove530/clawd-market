# CLAWD Market Payment Splitter Contract

Smart contract that automatically splits skill payments between seller (99%) and platform (1%) in a **single atomic transaction**.

## Why Use a Payment Splitter?

**Before (2 transactions):**
- ❌ User sends 99% to seller
- ❌ User sends 1% to platform
- ❌ Higher gas costs
- ❌ Can fail partially (seller paid but platform not)

**After (1 transaction):**
- ✅ User sends 100% to splitter contract
- ✅ Contract automatically splits: 99% seller + 1% platform
- ✅ Lower gas costs
- ✅ Atomic (all or nothing)
- ✅ Transparent and auditable

## Setup Instructions

### 1. Set Up Platform Treasury Wallet

First, you need a wallet address to receive the 1% platform fees:

```bash
# Option A: Use CLAWD Wallet as platform treasury
cd ~/clawd-wallet
node dist/cli/index.js status
# Copy the address

# Option B: Use a dedicated multi-sig (recommended for production)
# Set up a Gnosis Safe or similar multi-sig wallet on Base
```

### 2. Configure Environment

Create `.env` file in the `contracts/` directory:

```bash
# Deployer wallet private key (needs ETH on Base for gas)
DEPLOYER_PRIVATE_KEY="0x..."

# Platform treasury address (receives 1% fees)
PLATFORM_TREASURY_ADDRESS="0x..."

# Base RPC URL (optional, defaults to public RPC)
BASE_RPC_URL="https://mainnet.base.org"
```

**Security Note:** Never commit the `.env` file or share your private key!

### 3. Install Dependencies

```bash
cd ~/clawd-market/contracts
npm install
```

### 4. Deploy to Base Mainnet

```bash
# Make sure you have ETH on Base for deployment gas (~$0.50)
npm run deploy

# Save the deployed contract address - you'll see output like:
# ✅ ClawdMarketSplitter deployed to: 0x...
```

### 5. Verify Contract on BaseScan

```bash
# Replace ADDRESS with your deployed contract address
npx hardhat verify --network base ADDRESS \
  "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" \
  "YOUR_PLATFORM_TREASURY_ADDRESS"
```

### 6. Update Backend Configuration

Edit `~/clawd-market/backend/.env`:

```bash
# Replace the dummy treasury address with your splitter contract
TREASURY_WALLET_ADDRESS="0x..."  # Your deployed splitter contract address

# Add this new line
PAYMENT_SPLITTER_ADDRESS="0x..."  # Same address
```

### 7. Update Payment Flow

The backend payment-request.ts needs to be updated to return the splitter address instead of two separate recipients.

Edit `~/clawd-market/backend/src/x402/payment-request.ts`:

```typescript
export function createPaymentRequest(paymentInfo: SkillPaymentInfo): PaymentRequest {
  const { priceUSDC, sellerWallet, skillSlug } = paymentInfo;

  return {
    price: priceUSDC,
    token: 'USDC',
    network: 'base',
    splitter: CONFIG.paymentSplitterAddress,  // NEW: Single splitter address
    seller: sellerWallet,  // NEW: Pass seller separately for contract call
    memo: `CLAWD Market: ${skillSlug}`,
  };
}
```

### 8. Update CLI to Use New Payment Script

The CLI needs to use `make-marketplace-payment-v2.js` which calls the splitter contract:

```bash
cd ~/clawd-market/skill
# Update clawd-market-cli.js to use make-marketplace-payment-v2.js
```

## Testing

### Test on Base Sepolia (Testnet) First

```bash
# Get testnet ETH and USDC from faucets
# Deploy to testnet
npx hardhat run scripts/deploy.ts --network baseSepolia

# Test a purchase with testnet USDC
```

### Test on Base Mainnet

```bash
# Start with a small test purchase ($1)
node ~/clawd-market/skill/clawd-market-cli.js
# Search for a $1 skill and complete purchase
# Verify on BaseScan that both seller and treasury received funds
```

## Contract Functions

### `payForSkill(address seller, uint256 amount, string skillSlug)`

Main function called by buyers. Automatically splits payment:
- Transfers USDC from buyer to contract
- Forwards 99% to seller
- Forwards 1% to platform treasury
- Emits `PaymentSplit` event

### `calculateSplit(uint256 amount)`

View function to preview how a payment will be split.

### `updateTreasury(address newTreasury)` (Owner only)

Update the platform treasury address if needed.

## Monitoring

View all skill purchases on BaseScan:

```
https://basescan.org/address/YOUR_SPLITTER_ADDRESS
```

Filter by `PaymentSplit` events to see:
- Buyer address
- Seller address
- Amount split
- Skill purchased

## Security Considerations

1. **Immutable USDC address**: Cannot be changed after deployment
2. **Owner controls**: Only owner can update treasury address
3. **No stuck funds**: Contract immediately forwards all received USDC
4. **Reentrancy safe**: Uses standard ERC20 transfers (no callbacks)
5. **Transparent**: All transactions public on BaseScan

## Upgrading

If you need to upgrade the contract:

1. Deploy new version
2. Update `PAYMENT_SPLITTER_ADDRESS` in backend
3. Old contract remains functional for any pending transactions
4. New purchases use new contract

## Cost Analysis

**Gas costs (approximate):**
- Old method (2 tx): ~100k gas each = 200k total
- New method (1 tx): ~150k gas total
- **Savings: ~25% lower gas costs**

At current Base gas prices (~0.01 gwei), this saves ~$0.001 per purchase.

## Support

If you encounter issues:
1. Check contract is verified on BaseScan
2. Ensure buyer has USDC approval for splitter
3. Verify seller address is valid
4. Check platform treasury address is set correctly
