import { Hono } from 'hono';
import { prisma } from '../db/client.js';
import { optionalAuth, type SessionPayload } from '../middleware/auth.js';

const developersRouter = new Hono();

/**
 * GET /developers/:githubLogin
 * Get developer profile and their published skills
 */
developersRouter.get('/:githubLogin', optionalAuth, async (c) => {
  try {
    const { githubLogin } = c.req.param();

    // Find developer by GitHub login
    const developer = await prisma.user.findUnique({
      where: { githubLogin },
      include: {
        skills: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!developer || !developer.githubLogin) {
      return c.json({ error: 'Developer not found' }, 404);
    }

    // Calculate stats
    const totalDownloads = developer.skills.reduce(
      (sum, skill) => sum + skill.downloadCount,
      0
    );

    // Get review stats
    const reviews = await prisma.review.findMany({
      where: {
        skill: {
          sellerId: developer.id,
        },
      },
      select: {
        rating: true,
      },
    });

    const averageRating =
      reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : null;

    return c.json({
      developer: {
        id: developer.id,
        githubLogin: developer.githubLogin,
        githubName: developer.githubName,
        githubAvatar: developer.githubAvatar,
        githubBio: developer.githubBio,
        githubFollowers: developer.githubFollowers,
        githubPublicRepos: developer.githubPublicRepos,
        displayName: developer.displayName,
        createdAt: developer.createdAt,
      },
      stats: {
        totalSkills: developer.skills.length,
        totalDownloads,
        averageRating,
        totalReviews: reviews.length,
      },
      skills: developer.skills.map((skill) => ({
        id: skill.id,
        slug: skill.slug,
        name: skill.name,
        description: skill.description,
        version: skill.version,
        tags: skill.tags,
        isFree: skill.isFree,
        priceUSDC: skill.priceUSDC.toString(),
        downloadCount: skill.downloadCount,
        sourceType: skill.sourceType,
        githubRepoUrl: skill.githubRepoUrl,
        createdAt: skill.createdAt,
        updatedAt: skill.updatedAt,
      })),
    });
  } catch (error) {
    console.error('Get developer error:', error);
    return c.json({ error: 'Failed to fetch developer profile' }, 500);
  }
});

/**
 * GET /developers/:githubLogin/skills
 * Get only skills for a developer (paginated)
 */
developersRouter.get('/:githubLogin/skills', async (c) => {
  try {
    const { githubLogin } = c.req.param();
    const page = parseInt(c.req.query('page') || '1');
    const limit = parseInt(c.req.query('limit') || '20');
    const offset = (page - 1) * limit;

    // Find developer
    const developer = await prisma.user.findUnique({
      where: { githubLogin },
    });

    if (!developer) {
      return c.json({ error: 'Developer not found' }, 404);
    }

    // Get skills with pagination
    const [skills, total] = await Promise.all([
      prisma.skill.findMany({
        where: {
          sellerId: developer.id,
          isActive: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limit,
      }),
      prisma.skill.count({
        where: {
          sellerId: developer.id,
          isActive: true,
        },
      }),
    ]);

    return c.json({
      skills: skills.map((skill) => ({
        id: skill.id,
        slug: skill.slug,
        name: skill.name,
        description: skill.description,
        version: skill.version,
        tags: skill.tags,
        isFree: skill.isFree,
        priceUSDC: skill.priceUSDC.toString(),
        downloadCount: skill.downloadCount,
        sourceType: skill.sourceType,
        githubRepoUrl: skill.githubRepoUrl,
        createdAt: skill.createdAt,
        updatedAt: skill.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get developer skills error:', error);
    return c.json({ error: 'Failed to fetch developer skills' }, 500);
  }
});

/**
 * GET /developers/:githubLogin/stats
 * Get developer statistics (earnings, downloads, ratings)
 */
developersRouter.get('/:githubLogin/stats', optionalAuth, async (c) => {
  try {
    const { githubLogin } = c.req.param();
    // @ts-expect-error - user is optionally set by optionalAuth middleware
    const currentUser = c.get('user') as SessionPayload | undefined;

    // Find developer
    const developer = await prisma.user.findUnique({
      where: { githubLogin },
      include: {
        skills: {
          where: { isActive: true },
        },
      },
    });

    if (!developer) {
      return c.json({ error: 'Developer not found' }, 404);
    }

    // Only allow developers to see their own earnings
    const isOwnProfile = currentUser?.userId === developer.id;

    // Get download stats
    const totalDownloads = developer.skills.reduce(
      (sum, skill) => sum + skill.downloadCount,
      0
    );

    // Get review stats
    const reviews = await prisma.review.findMany({
      where: {
        skill: {
          sellerId: developer.id,
        },
      },
      select: {
        rating: true,
      },
    });

    const averageRating =
      reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : 0;

    // Rating distribution
    const ratingDistribution = {
      5: reviews.filter((r) => r.rating === 5).length,
      4: reviews.filter((r) => r.rating === 4).length,
      3: reviews.filter((r) => r.rating === 3).length,
      2: reviews.filter((r) => r.rating === 2).length,
      1: reviews.filter((r) => r.rating === 1).length,
    };

    const stats: any = {
      totalSkills: developer.skills.length,
      freeSkills: developer.skills.filter((s) => s.isFree).length,
      paidSkills: developer.skills.filter((s) => !s.isFree).length,
      totalDownloads,
      averageRating: parseFloat(averageRating.toFixed(2)),
      totalReviews: reviews.length,
      ratingDistribution,
    };

    // Include earnings only for own profile
    if (isOwnProfile) {
      const purchases = await prisma.purchase.findMany({
        where: {
          skill: {
            sellerId: developer.id,
          },
        },
        select: {
          priceAtPurchase: true,
          platformFee: true,
        },
      });

      const totalRevenue = purchases.reduce(
        (sum, p) => sum + parseFloat(p.priceAtPurchase.toString()),
        0
      );

      const totalFees = purchases.reduce(
        (sum, p) => sum + parseFloat(p.platformFee.toString()),
        0
      );

      stats.earnings = {
        totalRevenue: totalRevenue.toFixed(2),
        platformFees: totalFees.toFixed(2),
        netEarnings: (totalRevenue - totalFees).toFixed(2),
        totalPurchases: purchases.length,
      };
    }

    return c.json({ stats });
  } catch (error) {
    console.error('Get developer stats error:', error);
    return c.json({ error: 'Failed to fetch developer statistics' }, 500);
  }
});

export default developersRouter;
