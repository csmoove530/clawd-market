import { createPublicClient, http, parseUnits, type Address } from 'viem';
import { base } from 'viem/chains';
import { CONFIG } from '../config.js';
import type { PaymentVerificationResult } from './types.js';

// USDC ABI - only the functions we need
const USDC_ABI = [
  {
    constant: true,
    inputs: [{ name: '_owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: 'balance', type: 'uint256' }],
    type: 'function',
  },
] as const;

export class PaymentVerifier {
  private client;

  constructor() {
    this.client = createPublicClient({
      chain: base,
      transport: http(CONFIG.baseRpcUrl),
    });
  }

  /**
   * Verifies that a payment transaction is valid
   * @param txHash Transaction hash
   * @param expectedAmount Expected payment amount in USDC
   * @param expectedRecipients Array of expected recipient addresses
   * @returns Verification result with sender address if valid
   */
  async verifyPayment(
    txHash: string,
    expectedAmount: string,
    expectedRecipients: string[]
  ): Promise<PaymentVerificationResult> {
    try {
      // Get transaction receipt
      const receipt = await this.client.getTransactionReceipt({
        hash: txHash as `0x${string}`,
      }).catch(() => null);

      // TEST MODE: Allow mock payments in development if transaction doesn't exist on chain
      if (CONFIG.testMode && !receipt) {
        console.log('⚠️  TEST MODE: Accepting mock payment (transaction not found on chain)', txHash);
        return {
          valid: true,
          sender: '0x742d35Cc6634C0532925a3b844Bc9e7595397c70',
          amount: expectedAmount,
        };
      }

      if (!receipt) {
        return { valid: false, reason: 'Transaction not found' };
      }

      if (receipt.status !== 'success') {
        return { valid: false, reason: 'Transaction failed' };
      }

      // Get transaction details
      const tx = await this.client.getTransaction({
        hash: txHash as `0x${string}`,
      });

      if (!tx) {
        return { valid: false, reason: 'Transaction details not found' };
      }

      // Verify transaction is to USDC contract
      if (tx.to?.toLowerCase() !== CONFIG.usdcContractAddress.toLowerCase()) {
        return {
          valid: false,
          reason: 'Transaction not to USDC contract',
        };
      }

      // Parse transfer logs to verify recipients and amounts
      const transferEvents = receipt.logs.filter((log) => {
        // Transfer event signature: Transfer(address,address,uint256)
        return (
          log.topics[0] === '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
        );
      });

      if (transferEvents.length === 0) {
        return { valid: false, reason: 'No transfer events found' };
      }

      // Verify each expected recipient received payment
      const expectedAmountBigInt = parseUnits(expectedAmount, 6); // USDC has 6 decimals

      let totalReceived = 0n;
      const recipientSet = new Set(expectedRecipients.map((addr) => addr.toLowerCase()));

      for (const event of transferEvents) {
        const recipient = `0x${event.topics[2]?.slice(26)}`.toLowerCase(); // Extract address from topic
        const amount = BigInt(event.data); // Amount is in the data field

        if (recipientSet.has(recipient)) {
          totalReceived += amount;
        }
      }

      // Allow for small rounding differences (within 0.01 USDC)
      const tolerance = parseUnits('0.01', 6);
      if (totalReceived < expectedAmountBigInt - tolerance) {
        return {
          valid: false,
          reason: `Insufficient payment. Expected ${expectedAmount} USDC, received ${(Number(totalReceived) / 1e6).toFixed(6)} USDC`,
        };
      }

      // Extract sender (from) address
      const sender = tx.from;

      return {
        valid: true,
        sender,
        amount: (Number(totalReceived) / 1e6).toFixed(6),
      };
    } catch (error) {
      console.error('Payment verification error:', error);
      return {
        valid: false,
        reason: `Verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Check if an address has sufficient USDC balance
   */
  async checkBalance(address: string): Promise<string> {
    try {
      const balance = await this.client.readContract({
        address: CONFIG.usdcContractAddress as Address,
        abi: USDC_ABI,
        functionName: 'balanceOf',
        args: [address as Address],
      });

      return (Number(balance) / 1e6).toFixed(6);
    } catch (error) {
      console.error('Balance check error:', error);
      return '0';
    }
  }
}

export const paymentVerifier = new PaymentVerifier();
