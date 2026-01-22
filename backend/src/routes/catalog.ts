import { Hono } from 'hono';
import { z } from 'zod';
import { createHash } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { prisma } from '../db/client.js';
import { CONFIG } from '../config.js';
import { generateEmbedding, getSkillSearchText } from '../services/embeddings.js';

const app = new Hono();

const PublishSkillSchema = z.object({
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(200),
  description: z.string().min(10).max(5000),
  tags: z.array(z.string()).min(1).max(10),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  priceUSDC: z.string().regex(/^\d+(\.\d{1,2})?$/),
  sellerWallet: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  fileData: z.string(), // Base64 encoded ZIP file
});

/**
 * Publish a new skill
 */
app.post('/skills', async (c) => {
  try {
    const body = await c.req.json();
    const skillData = PublishSkillSchema.parse(body);

    // Check if slug already exists
    const existing = await prisma.skill.findUnique({
      where: { slug: skillData.slug },
    });

    if (existing) {
      return c.json({ error: 'Skill slug already exists' }, 409);
    }

    // Get or create seller user
    const seller = await prisma.user.upsert({
      where: { walletAddress: skillData.sellerWallet },
      create: { walletAddress: skillData.sellerWallet },
      update: {},
    });

    // Decode and save file
    const fileBuffer = Buffer.from(skillData.fileData, 'base64');
    const fileHash = createHash('sha256').update(fileBuffer).digest('hex');
    const fileName = `${skillData.slug}-${skillData.version}.zip`;
    const filePath = join(CONFIG.skillsStoragePath, fileName);

    // Ensure storage directory exists
    await mkdir(CONFIG.skillsStoragePath, { recursive: true });
    await writeFile(filePath, fileBuffer);

    // Generate embedding for semantic search
    const searchText = getSkillSearchText(skillData);
    const embedding = await generateEmbedding(searchText);
    const embeddingString = `[${embedding.join(',')}]`;

    // Create skill in database
    const skill = await prisma.$queryRaw<
      Array<{ id: string }>
    >`
      INSERT INTO "Skill" (
        id, slug, "sellerId", "sellerWallet", name, description,
        tags, version, "priceUSDC", "fileUrl", "fileHash", "fileSizeBytes",
        embedding, "isActive", "createdAt", "updatedAt"
      ) VALUES (
        gen_random_uuid()::text,
        ${skillData.slug},
        ${seller.id},
        ${skillData.sellerWallet},
        ${skillData.name},
        ${skillData.description},
        ARRAY[${skillData.tags.join(',')}]::text[],
        ${skillData.version},
        ${parseFloat(skillData.priceUSDC)},
        ${fileName},
        ${fileHash},
        ${fileBuffer.length},
        ${embeddingString}::vector,
        true,
        NOW(),
        NOW()
      )
      RETURNING id
    `;

    return c.json(
      {
        success: true,
        skillId: skill[0].id,
        slug: skillData.slug,
        message: 'Skill published successfully',
      },
      201
    );
  } catch (error) {
    console.error('Publish skill error:', error);
    return c.json(
      {
        error: 'Failed to publish skill',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      500
    );
  }
});

/**
 * Get skill details
 */
app.get('/skills/:slug', async (c) => {
  const { slug } = c.req.param();

  const skill = await prisma.skill.findUnique({
    where: { slug, isActive: true },
    include: {
      seller: {
        select: {
          walletAddress: true,
          displayName: true,
          githubLogin: true,
          githubAvatar: true,
          githubName: true,
        },
      },
      reviews: {
        select: {
          rating: true,
          content: true,
          createdAt: true,
          reviewer: {
            select: {
              walletAddress: true,
              displayName: true,
              githubLogin: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });

  if (!skill) {
    return c.json({ error: 'Skill not found' }, 404);
  }

  // Calculate average rating
  const avgRating =
    skill.reviews.length > 0
      ? skill.reviews.reduce((sum, r) => sum + r.rating, 0) / skill.reviews.length
      : 0;

  return c.json({
    id: skill.id,
    slug: skill.slug,
    name: skill.name,
    description: skill.description,
    tags: skill.tags,
    version: skill.version,
    isFree: skill.isFree,
    priceUSDC: skill.priceUSDC.toString(),
    sourceType: skill.sourceType,
    ...(skill.sourceType === 'GITHUB' && {
      repository: {
        url: skill.githubRepoUrl,
        owner: skill.githubRepoOwner,
        name: skill.githubRepoName,
        branch: skill.githubBranch,
        private: skill.isPrivateRepo,
      },
    }),
    seller: skill.seller,
    downloadCount: skill.downloadCount,
    rating: Number(avgRating.toFixed(1)),
    reviewCount: skill.reviews.length,
    reviews: skill.reviews,
    createdAt: skill.createdAt,
    updatedAt: skill.updatedAt,
  });
});

/**
 * List seller's skills
 */
app.get('/sellers/:walletAddress/skills', async (c) => {
  const { walletAddress } = c.req.param();

  const seller = await prisma.user.findUnique({
    where: { walletAddress },
    include: {
      skills: {
        where: { isActive: true },
        include: {
          _count: {
            select: { reviews: true, purchases: true },
          },
        },
      },
    },
  });

  if (!seller) {
    return c.json({ error: 'Seller not found' }, 404);
  }

  // Calculate total earnings
  const purchases = await prisma.purchase.findMany({
    where: {
      skill: {
        sellerId: seller.id,
      },
    },
    select: {
      priceAtPurchase: true,
      platformFee: true,
    },
  });

  const totalEarnings = purchases.reduce(
    (sum, p) => sum + (parseFloat(p.priceAtPurchase.toString()) - parseFloat(p.platformFee.toString())),
    0
  );

  return c.json({
    seller: {
      walletAddress: seller.walletAddress,
      displayName: seller.displayName,
    },
    skills: seller.skills.map((skill) => ({
      slug: skill.slug,
      name: skill.name,
      priceUSDC: skill.priceUSDC.toString(),
      downloadCount: skill.downloadCount,
      reviewCount: skill._count.reviews,
      purchaseCount: skill._count.purchases,
    })),
    totalEarnings: totalEarnings.toFixed(2),
  });
});

export default app;
