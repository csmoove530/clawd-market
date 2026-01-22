import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db/client.js';

const app = new Hono();

const SubmitReviewSchema = z.object({
  skillSlug: z.string(),
  reviewerWallet: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  rating: z.number().int().min(1).max(5),
  content: z.string().min(10).max(1000).optional(),
});

/**
 * Submit a review for a purchased skill
 */
app.post('/reviews', async (c) => {
  try {
    const body = await c.req.json();
    const reviewData = SubmitReviewSchema.parse(body);

    // Get skill
    const skill = await prisma.skill.findUnique({
      where: { slug: reviewData.skillSlug },
    });

    if (!skill) {
      return c.json({ error: 'Skill not found' }, 404);
    }

    // Get or create reviewer
    const reviewer = await prisma.user.upsert({
      where: { walletAddress: reviewData.reviewerWallet },
      create: { walletAddress: reviewData.reviewerWallet },
      update: {},
    });

    // Verify user purchased the skill
    const purchase = await prisma.purchase.findUnique({
      where: {
        skillId_buyerId: {
          skillId: skill.id,
          buyerId: reviewer.id,
        },
      },
      include: { review: true },
    });

    if (!purchase) {
      return c.json({ error: 'You must purchase the skill before reviewing it' }, 403);
    }

    if (purchase.review) {
      return c.json({ error: 'You have already reviewed this skill' }, 409);
    }

    // Create review
    const review = await prisma.review.create({
      data: {
        purchaseId: purchase.id,
        skillId: skill.id,
        reviewerId: reviewer.id,
        rating: reviewData.rating,
        content: reviewData.content,
      },
    });

    return c.json(
      {
        success: true,
        reviewId: review.id,
        message: 'Review submitted successfully',
      },
      201
    );
  } catch (error) {
    console.error('Submit review error:', error);
    return c.json(
      {
        error: 'Failed to submit review',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      500
    );
  }
});

/**
 * Get reviews for a skill
 */
app.get('/skills/:slug/reviews', async (c) => {
  const { slug } = c.req.param();

  const skill = await prisma.skill.findUnique({
    where: { slug },
  });

  if (!skill) {
    return c.json({ error: 'Skill not found' }, 404);
  }

  const reviews = await prisma.review.findMany({
    where: { skillId: skill.id },
    include: {
      reviewer: {
        select: {
          walletAddress: true,
          displayName: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Calculate rating distribution
  const ratingCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  reviews.forEach((r) => {
    ratingCounts[r.rating as keyof typeof ratingCounts]++;
  });

  const avgRating =
    reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;

  return c.json({
    skillSlug: slug,
    avgRating: Number(avgRating.toFixed(1)),
    totalReviews: reviews.length,
    ratingDistribution: ratingCounts,
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      content: r.content,
      reviewer: r.reviewer,
      createdAt: r.createdAt,
    })),
  });
});

export default app;
