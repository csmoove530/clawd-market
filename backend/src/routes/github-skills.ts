import { Hono } from 'hono';
import { z } from 'zod';
import { requireAuth, type SessionPayload } from '../middleware/auth.js';
import { prisma } from '../db/client.js';
import { GitHubIntegrationService } from '../services/github-integration.js';
import { validateManifest, generateSlug } from '../services/manifest-validator.js';
import { SkillPackager } from '../services/skill-packager.js';
import { EncryptionService } from '../services/encryption.js';
import { CONFIG } from '../config.js';
import { createReadStream } from 'fs';
import { stat } from 'fs/promises';

const githubSkillsRouter = new Hono();
const githubService = new GitHubIntegrationService();
const packager = new SkillPackager();

/**
 * POST /skills/github/validate
 * Validate a GitHub repository's manifest without publishing
 */
const ValidateSchema = z.object({
  repoUrl: z.string().url('Invalid repository URL'),
  branch: z.string().optional().default('main'),
});

githubSkillsRouter.post('/validate', requireAuth, async (c) => {
  try {
    // @ts-expect-error - user is set by requireAuth middleware
    const user = c.get('user') as SessionPayload;
    const body = await c.req.json();
    const { repoUrl, branch } = ValidateSchema.parse(body);

    // Parse repository URL
    const parsed = githubService.parseRepoUrl(repoUrl);
    if (!parsed) {
      return c.json({ error: 'Invalid GitHub repository URL' }, 400);
    }

    const { owner, name } = parsed;

    // Get user's GitHub access token
    const userAccount = await prisma.gitHubAccount.findFirst({
      where: { userId: user.userId },
    });

    if (!userAccount) {
      return c.json(
        { error: 'GitHub account not linked. Please log in with GitHub first.' },
        403
      );
    }

    const accessToken = EncryptionService.decryptToken(
      userAccount.accessToken,
      CONFIG.githubTokenEncryptionKey
    );

    // Verify user has access to the repository
    const hasAccess = await githubService.validateRepoAccess(owner, name, accessToken);
    if (!hasAccess) {
      return c.json(
        {
          error: 'You do not have access to this repository',
          suggestion: 'Make sure the repository exists and you have permission to access it',
        },
        403
      );
    }

    // Fetch and validate manifest
    const manifest = await githubService.fetchManifest(owner, name, branch, accessToken);

    // Validate manifest schema
    const validation = validateManifest(manifest);
    if (!validation.success) {
      return c.json(
        {
          error: 'Invalid manifest',
          validationErrors: validation.errors,
        },
        400
      );
    }

    // Get repository info
    const repoInfo = await githubService.fetchRepoInfo(owner, name, accessToken);

    return c.json({
      valid: true,
      manifest: validation.data,
      repository: {
        owner: repoInfo.owner.login,
        name: repoInfo.name,
        private: repoInfo.private,
        defaultBranch: repoInfo.default_branch,
      },
      suggestedSlug: generateSlug(validation.data.name, owner),
    });
  } catch (error) {
    console.error('Validation error:', error);
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid request', details: error.errors }, 400);
    }
    return c.json(
      {
        error: 'Validation failed',
        details: CONFIG.nodeEnv === 'development' ? String(error) : undefined,
      },
      500
    );
  }
});

/**
 * POST /skills/github
 * Publish a skill from a GitHub repository
 */
const PublishSchema = z.object({
  repoUrl: z.string().url('Invalid repository URL'),
  branch: z.string().optional().default('main'),
  releaseTag: z.string().optional(),
  customSlug: z.string().optional(),
});

githubSkillsRouter.post('/', requireAuth, async (c) => {
  try {
    // @ts-expect-error - user is set by requireAuth middleware
    const user = c.get('user') as SessionPayload;
    const body = await c.req.json();
    const { repoUrl, branch, releaseTag, customSlug} = PublishSchema.parse(body);

    // Parse repository URL
    const parsed = githubService.parseRepoUrl(repoUrl);
    if (!parsed) {
      return c.json({ error: 'Invalid GitHub repository URL' }, 400);
    }

    const { owner, name } = parsed;

    // Get user's GitHub access token
    const userAccount = await prisma.gitHubAccount.findFirst({
      where: { userId: user.userId },
    });

    if (!userAccount) {
      return c.json(
        { error: 'GitHub account not linked. Please log in with GitHub first.' },
        403
      );
    }

    const accessToken = EncryptionService.decryptToken(
      userAccount.accessToken,
      CONFIG.githubTokenEncryptionKey
    );

    // Verify user has access to the repository
    const hasAccess = await githubService.validateRepoAccess(owner, name, accessToken);
    if (!hasAccess) {
      return c.json({ error: 'You do not have access to this repository' }, 403);
    }

    // Fetch repository info
    const repoInfo = await githubService.fetchRepoInfo(owner, name, accessToken);

    // Fetch and validate manifest
    const ref = releaseTag || branch;
    const manifest = await githubService.fetchManifest(owner, name, ref, accessToken);

    // Validate manifest schema
    const validation = validateManifest(manifest);
    if (!validation.success) {
      return c.json(
        {
          error: 'Invalid manifest',
          validationErrors: validation.errors,
        },
        400
      );
    }

    if (!validation.data) {
      return c.json({ error: 'Invalid manifest - no data' }, 400);
    }

    const manifestData = validation.data;

    // Verify the author in manifest matches the GitHub username
    if (manifestData.author.github.toLowerCase() !== owner.toLowerCase()) {
      return c.json(
        {
          error: 'Manifest author does not match repository owner',
          expected: owner,
          found: manifestData.author.github,
        },
        400
      );
    }

    // Generate slug
    const slug = customSlug || generateSlug(manifestData.name, owner);

    // Check if slug already exists
    const existingSkill = await prisma.skill.findUnique({ where: { slug } });
    if (existingSkill && existingSkill.sellerId !== user.userId) {
      return c.json(
        {
          error: 'A skill with this slug already exists',
          suggestion: 'Try a different custom slug',
        },
        409
      );
    }

    // Determine pricing
    const isFree = manifestData.pricing.type === 'free';
    const priceUSDC = isFree ? '0' : (manifestData.pricing.amount || '0');

    // For paid skills, ensure user has a wallet linked
    if (!isFree && !user.walletAddress) {
      return c.json(
        {
          error: 'Paid skills require a linked wallet address',
          suggestion: 'Link your wallet at /api/v1/auth/link-wallet',
        },
        400
      );
    }

    // Create or update skill
    const skillData = {
      slug,
      name: manifestData.name,
      description: manifestData.description,
      tags: manifestData.tags,
      version: manifestData.version,
      priceUSDC,
      isFree,
      sourceType: 'GITHUB' as const,
      githubRepoUrl: repoUrl,
      githubRepoOwner: owner,
      githubRepoName: name,
      githubBranch: branch,
      githubReleaseTag: releaseTag || null,
      isPrivateRepo: repoInfo.private,
      sellerWallet: user.walletAddress || null,
      isActive: true,
    };

    let skill;
    if (existingSkill && existingSkill.sellerId === user.userId) {
      // Update existing skill
      skill = await prisma.skill.update({
        where: { id: existingSkill.id },
        data: skillData,
      });
    } else {
      // Create new skill
      skill = await prisma.skill.create({
        data: {
          ...skillData,
          sellerId: user.userId,
        },
      });
    }

    // TODO: Generate embedding for semantic search
    // This would be done async or in a background job

    return c.json({
      success: true,
      skill: {
        id: skill.id,
        slug: skill.slug,
        name: skill.name,
        version: skill.version,
        description: skill.description,
        tags: skill.tags,
        isFree: skill.isFree,
        priceUSDC: skill.priceUSDC.toString(),
        repository: {
          owner,
          name,
          branch: skill.githubBranch,
          private: skill.isPrivateRepo,
        },
        createdAt: skill.createdAt,
        updatedAt: skill.updatedAt,
      },
    }, existingSkill ? 200 : 201);
  } catch (error) {
    console.error('Publish error:', error);
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid request', details: error.errors }, 400);
    }
    return c.json(
      {
        error: 'Failed to publish skill',
        details: CONFIG.nodeEnv === 'development' ? String(error) : undefined,
      },
      500
    );
  }
});

/**
 * GET /skills/:slug/download
 * Download a free skill (no payment required)
 */
githubSkillsRouter.get('/:slug/download', async (c) => {
  try {
    const { slug } = c.req.param();

    // Fetch skill
    const skill = await prisma.skill.findUnique({
      where: { slug },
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

    if (!skill.isActive) {
      return c.json({ error: 'Skill is not available' }, 404);
    }

    // Only free skills can be downloaded without payment
    if (!skill.isFree) {
      return c.json(
        {
          error: 'This is a paid skill',
          priceUSDC: skill.priceUSDC.toString(),
          paymentEndpoint: `/api/v1/x402/skills/${slug}`,
        },
        402 // Payment Required
      );
    }

    // Increment download count
    await prisma.skill.update({
      where: { id: skill.id },
      data: { downloadCount: { increment: 1 } },
    });

    // Prepare file for download
    let filePath: string;

    if (skill.sourceType === 'ZIP' && skill.fileUrl) {
      filePath = skill.fileUrl;
    } else if (skill.sourceType === 'GITHUB') {
      // For GitHub skills, we need to package them
      // Get seller's access token if repo is private
      let accessToken: string | undefined;

      if (skill.isPrivateRepo && skill.seller.githubAccounts.length > 0) {
        const primaryAccount = skill.seller.githubAccounts.find((acc) => acc.isPrimary);
        if (primaryAccount) {
          accessToken = EncryptionService.decryptToken(
            primaryAccount.accessToken,
            CONFIG.githubTokenEncryptionKey
          );
        }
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
    } else {
      return c.json({ error: 'Invalid skill configuration' }, 500);
    }

    // Stream file to response
    const stats = await stat(filePath);
    const fileStream = createReadStream(filePath);

    c.header('Content-Type', 'application/zip');
    c.header('Content-Disposition', `attachment; filename="${skill.slug}.zip"`);
    c.header('Content-Length', stats.size.toString());

    return c.body(fileStream as any);
  } catch (error) {
    console.error('Download error:', error);
    return c.json(
      {
        error: 'Failed to download skill',
        details: CONFIG.nodeEnv === 'development' ? String(error) : undefined,
      },
      500
    );
  }
});

export default githubSkillsRouter;
