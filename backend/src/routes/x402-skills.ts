import { Hono } from 'hono';
import { readFile, stat } from 'fs/promises';
import { join } from 'path';
import { createReadStream } from 'fs';
import { prisma } from '../db/client.js';
import { CONFIG } from '../config.js';
import { createPaymentRequest, calculatePlatformFee } from '../x402/payment-request.js';
import { paymentVerifier } from '../x402/payment-verifier.js';
import { SkillPackager } from '../services/skill-packager.js';
import { EncryptionService } from '../services/encryption.js';

const app = new Hono();
const packager = new SkillPackager();

/**
 * x402 Payment-gated skill download endpoint
 * Returns 402 if no payment, serves skill file if payment is verified
 */
app.get('/skills/:slug', async (c) => {
  const { slug } = c.req.param();

  // Fetch skill from database
  const skill = await prisma.skill.findUnique({
    where: { slug, isActive: true },
    include: {
      seller: {
        include: {
          githubAccounts: true,
        },
      },
    },
  });

  if (!skill) {
    return c.json({ error: 'Skill not found' }, 404);
  }

  // Check for payment proof header
  const paymentProof = c.req.header('x-payment-proof');

  if (!paymentProof) {
    // No payment - return 402 with payment requirements
    const paymentRequest = createPaymentRequest({
      skillId: skill.id,
      skillSlug: skill.slug,
      priceUSDC: skill.priceUSDC.toString(),
      sellerWallet: skill.sellerWallet,
      treasuryWallet: CONFIG.treasuryWallet,
      platformFeeBps: CONFIG.platformFeeBps,
    });

    return c.json(paymentRequest, 402);
  }

  // Verify payment on-chain
  const verification = await paymentVerifier.verifyPayment(
    paymentProof,
    skill.priceUSDC.toString(),
    [skill.sellerWallet, CONFIG.treasuryWallet]
  );

  if (!verification.valid) {
    return c.json(
      {
        error: 'Invalid payment',
        details: verification.reason,
      },
      402
    );
  }

  // Get or create user
  const buyer = await prisma.user.upsert({
    where: { walletAddress: verification.sender! },
    create: { walletAddress: verification.sender! },
    update: {},
  });

  // Check if already purchased (prevent duplicate purchases)
  const existingPurchase = await prisma.purchase.findUnique({
    where: {
      skillId_buyerId: {
        skillId: skill.id,
        buyerId: buyer.id,
      },
    },
  });

  if (!existingPurchase) {
    // Record purchase
    await prisma.purchase.create({
      data: {
        skillId: skill.id,
        buyerId: buyer.id,
        txHash: paymentProof,
        priceAtPurchase: skill.priceUSDC,
        platformFee: calculatePlatformFee(skill.priceUSDC.toString(), CONFIG.platformFeeBps),
      },
    });

    // Increment download count
    await prisma.skill.update({
      where: { id: skill.id },
      data: { downloadCount: { increment: 1 } },
    });
  }

  // Prepare file for download based on source type
  try {
    let filePath: string;
    let fileHash: string | null = skill.fileHash;

    if (skill.sourceType === 'ZIP' && skill.fileUrl) {
      // Legacy ZIP-based skill
      filePath = join(CONFIG.skillsStoragePath, skill.fileUrl);
    } else if (skill.sourceType === 'GITHUB') {
      // GitHub-based skill
      let accessToken: string | undefined;

      // For private repos, get seller's access token
      if (skill.isPrivateRepo && skill.seller.githubAccounts.length > 0) {
        const primaryAccount = skill.seller.githubAccounts.find((acc) => acc.isPrimary);
        if (primaryAccount) {
          accessToken = EncryptionService.decryptToken(
            primaryAccount.accessToken,
            CONFIG.githubTokenEncryptionKey
          );
        }

        // Create repo access grant for buyer
        await prisma.repoAccessGrant.upsert({
          where: {
            skillId_buyerId: {
              skillId: skill.id,
              buyerId: buyer.id,
            },
          },
          create: {
            skillId: skill.id,
            buyerId: buyer.id,
          },
          update: {},
        });
      }

      filePath = await packager.prepareForDownload(
        skill.sourceType,
        skill.fileUrl,
        skill.githubRepoOwner,
        skill.githubRepoName,
        skill.githubBranch,
        skill.slug,
        accessToken
      );

      // Calculate hash if not cached
      if (!fileHash) {
        fileHash = await packager.calculateFileHash(filePath);
      }
    } else {
      return c.json({ error: 'Invalid skill configuration' }, 500);
    }

    // Get file stats
    const fileStats = await stat(filePath);

    // Stream file to response
    c.header('Content-Type', 'application/zip');
    c.header('Content-Disposition', `attachment; filename="${skill.slug}.zip"`);
    c.header('Content-Length', fileStats.size.toString());
    c.header('X-Skill-Version', skill.version);
    if (fileHash) {
      c.header('X-File-Hash', fileHash);
    }

    const fileStream = createReadStream(filePath);
    return c.body(fileStream as any);
  } catch (error) {
    console.error('Error reading skill file:', error);
    return c.json({ error: 'Failed to retrieve skill file' }, 500);
  }
});

export default app;
