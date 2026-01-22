import { z } from 'zod';

export const PaymentRequestSchema = z.object({
  price: z.string(),
  token: z.literal('USDC'),
  network: z.literal('base'),
  recipients: z.array(
    z.object({
      address: z.string(),
      bps: z.number(), // basis points (10000 = 100%)
    })
  ),
  memo: z.string().optional(),
});

export type PaymentRequest = z.infer<typeof PaymentRequestSchema>;

export interface PaymentVerificationResult {
  valid: boolean;
  sender?: string;
  amount?: string;
  reason?: string;
}

export interface SkillPaymentInfo {
  skillId: string;
  skillSlug: string;
  priceUSDC: string;
  sellerWallet: string;
  treasuryWallet: string;
  platformFeeBps: number;
}
