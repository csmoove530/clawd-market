import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db/client.js';
import { generateEmbedding } from '../services/embeddings.js';

const app = new Hono();

const SearchRequestSchema = z.object({
  query: z.string().min(1),
  limit: z.number().int().positive().max(50).default(10),
  min_rating: z.number().min(0).max(5).optional(),
});

/**
 * Semantic search endpoint using vector similarity
 */
app.post('/search', async (c) => {
  try {
    const body = await c.req.json();
    const { query, limit, min_rating } = SearchRequestSchema.parse(body);

    // Generate embedding for search query
    const queryEmbedding = await generateEmbedding(query);
    const embeddingString = `[${queryEmbedding.join(',')}]`;

    // Perform vector similarity search with pgvector
    // Using cosine distance (1 - cosine_similarity)
    // Build the complete SQL query as a string to avoid Prisma template literal issues
    const sqlQuery = `
      SELECT
        s.id,
        s.slug,
        s.name,
        s.description,
        s."priceUSDC"::text as price_usdc,
        s."sellerWallet" as seller_wallet,
        s.version,
        s."downloadCount" as download_count,
        COALESCE(AVG(r.rating), 0) as avg_rating,
        COUNT(r.id)::int as review_count,
        1 - (s.embedding <=> '${embeddingString}'::vector) as relevance_score,
        s."updatedAt" as updated_at
      FROM "Skill" s
      LEFT JOIN "Review" r ON r."skillId" = s.id
      WHERE s."isActive" = true
        ${min_rating ? `AND (SELECT AVG(rating) FROM "Review" WHERE "skillId" = s.id) >= ${min_rating}` : ''}
      GROUP BY s.id
      HAVING s.embedding IS NOT NULL
      ORDER BY relevance_score DESC
      LIMIT ${limit}
    `;

    const results = await prisma.$queryRawUnsafe<
      Array<{
        id: string;
        slug: string;
        name: string;
        description: string;
        price_usdc: string;
        seller_wallet: string;
        version: string;
        download_count: number;
        avg_rating: number | null;
        review_count: number;
        relevance_score: number;
        updated_at: Date;
      }>
    >(sqlQuery);

    // Re-rank results using weighted scoring
    const rankedResults = results.map((skill) => {
      const relevance = skill.relevance_score; // 40%
      const rating = (skill.avg_rating || 0) / 5; // 25%
      const socialProof = Math.min(skill.review_count / 100, 1); // 15%
      const recency = Math.max(0, 1 - (Date.now() - skill.updated_at.getTime()) / (365 * 24 * 60 * 60 * 1000)); // 10%
      const value = Math.max(0, 1 - parseFloat(skill.price_usdc) / 100); // 10%

      const finalScore =
        relevance * 0.4 + rating * 0.25 + socialProof * 0.15 + recency * 0.1 + value * 0.1;

      return {
        ...skill,
        final_score: finalScore,
        avg_rating: skill.avg_rating || 0,
      };
    });

    // Sort by final score
    rankedResults.sort((a, b) => b.final_score - a.final_score);

    // Get top recommendation
    const recommendation = rankedResults[0];

    // Fetch review highlights for top result
    let highlights: string[] = [];
    if (recommendation) {
      const topReviews = await prisma.review.findMany({
        where: {
          skillId: recommendation.id,
          rating: { gte: 4 },
          content: { not: null },
        },
        take: 3,
        orderBy: { createdAt: 'desc' },
        select: { content: true },
      });

      highlights = topReviews.map((r) => r.content!).filter((c) => c.length < 150);
    }

    return c.json({
      results: rankedResults.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        description: r.description,
        price_usdc: r.price_usdc,
        seller_wallet: r.seller_wallet,
        version: r.version,
        download_count: r.download_count,
        rating: Number(r.avg_rating.toFixed(1)),
        review_count: r.review_count,
        relevance_score: Number(r.relevance_score.toFixed(2)),
        final_score: Number(r.final_score.toFixed(2)),
        x402_url: `${c.req.url.split('/api')[0]}/api/v1/x402/skills/${r.slug}`,
      })),
      total: results.length,
      recommendation: recommendation?.slug,
      recommendation_reason: recommendation
        ? `Best semantic match (${recommendation.relevance_score.toFixed(2)}), ${
            recommendation.avg_rating >= 4.5 ? 'top-rated' : 'highly rated'
          } (${recommendation.avg_rating.toFixed(1)}★)`
        : undefined,
      highlights: highlights.slice(0, 2),
    });
  } catch (error) {
    console.error('Search error:', error);
    return c.json(
      {
        error: 'Search failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      500
    );
  }
});

export default app;
