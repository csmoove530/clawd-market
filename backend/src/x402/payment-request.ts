import type { PaymentRequest, SkillPaymentInfo } from './types.js';

/**
 * Creates an x402 payment request object
 * Splits payment between seller (99%) and platform treasury (1%)
 */
export function createPaymentRequest(paymentInfo: SkillPaymentInfo): PaymentRequest {
  const { priceUSDC, sellerWallet, treasuryWallet, platformFeeBps, skillSlug } = paymentInfo;

  return {
    price: priceUSDC,
    token: 'USDC',
    network: 'base',
    recipients: [
      {
        address: sellerWallet,
        bps: 10000 - platformFeeBps, // 99% = 9900 bps
      },
      {
        address: treasuryWallet,
        bps: platformFeeBps, // 1% = 100 bps
      },
    ],
    memo: `CLAWD Market: ${skillSlug}`,
  };
}

/**
 * Calculate platform fee from price
 */
export function calculatePlatformFee(priceUSDC: string, platformFeeBps: number): string {
  const price = parseFloat(priceUSDC);
  const fee = (price * platformFeeBps) / 10000;
  return fee.toFixed(2);
}
