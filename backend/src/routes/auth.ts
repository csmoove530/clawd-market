import { Hono } from 'hono';
import { CONFIG } from '../config.js';
import { prisma } from '../db/client.js';
import { GitHubIntegrationService } from '../services/github-integration.js';
import { EncryptionService } from '../services/encryption.js';
import {
  createSession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  getCurrentUser,
  type SessionPayload,
} from '../middleware/auth.js';
import { z } from 'zod';

const authRouter = new Hono();
const githubService = new GitHubIntegrationService();

/**
 * GET /auth/github
 * Initiate GitHub OAuth flow
 */
authRouter.get('/github', (c) => {
  const state = crypto.randomUUID();
  const redirectUri = CONFIG.githubCallbackUrl;

  // Build GitHub OAuth URL
  const params = new URLSearchParams({
    client_id: CONFIG.githubClientId,
    redirect_uri: redirectUri,
    scope: 'read:user user:email repo',
    state,
  });

  const githubAuthUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;

  // Store state in cookie for CSRF protection
  c.header('Set-Cookie', `github_oauth_state=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`);

  // Redirect to GitHub
  return c.redirect(githubAuthUrl);
});

/**
 * GET /auth/github/callback
 * Handle GitHub OAuth callback
 */
authRouter.get('/github/callback', async (c) => {
  try {
    const code = c.req.query('code');
    const state = c.req.query('state');

    if (!code || !state) {
      return c.json({ error: 'Missing code or state parameter' }, 400);
    }

    // Verify state (CSRF protection)
    const storedState = c.req.header('Cookie')?.match(/github_oauth_state=([^;]+)/)?.[1];
    if (state !== storedState) {
      return c.json({ error: 'Invalid state parameter' }, 400);
    }

    // Exchange code for access token
    const tokenData = await githubService.exchangeCodeForToken(
      code,
      CONFIG.githubClientId,
      CONFIG.githubClientSecret
    );

    // Fetch user's GitHub profile
    const githubProfile = await githubService.fetchGitHubProfile(tokenData.access_token);

    // Find or create user
    let user = await prisma.user.findUnique({
      where: { githubId: githubProfile.id },
      include: { githubAccounts: true },
    });

    if (!user) {
      // Create new user with GitHub account
      user = await prisma.user.create({
        data: {
          githubId: githubProfile.id,
          githubLogin: githubProfile.login,
          githubEmail: githubProfile.email,
          githubAvatar: githubProfile.avatar_url,
          githubBio: githubProfile.bio,
          githubName: githubProfile.name,
          githubFollowers: githubProfile.followers,
          githubPublicRepos: githubProfile.public_repos,
          githubStatsUpdatedAt: new Date(),
          displayName: githubProfile.name || githubProfile.login,
        },
        include: { githubAccounts: true },
      });

      // Create GitHub account record with encrypted token
      await prisma.gitHubAccount.create({
        data: {
          userId: user.id,
          githubId: githubProfile.id,
          githubLogin: githubProfile.login,
          accessToken: EncryptionService.encryptToken(
            tokenData.access_token,
            CONFIG.githubTokenEncryptionKey
          ),
          refreshToken: tokenData.refresh_token
            ? EncryptionService.encryptToken(
                tokenData.refresh_token,
                CONFIG.githubTokenEncryptionKey
              )
            : null,
          isPrimary: true,
        },
      });
    } else {
      // Update existing user's GitHub info
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          githubEmail: githubProfile.email,
          githubAvatar: githubProfile.avatar_url,
          githubBio: githubProfile.bio,
          githubName: githubProfile.name,
          githubFollowers: githubProfile.followers,
          githubPublicRepos: githubProfile.public_repos,
          githubStatsUpdatedAt: new Date(),
        },
        include: { githubAccounts: true },
      });

      // Update or create GitHub account record
      const existingAccount = user.githubAccounts.find(
        (acc) => acc.githubId === githubProfile.id
      );

      if (existingAccount) {
        await prisma.gitHubAccount.update({
          where: { id: existingAccount.id },
          data: {
            accessToken: EncryptionService.encryptToken(
              tokenData.access_token,
              CONFIG.githubTokenEncryptionKey
            ),
            refreshToken: tokenData.refresh_token
              ? EncryptionService.encryptToken(
                  tokenData.refresh_token,
                  CONFIG.githubTokenEncryptionKey
                )
              : null,
          },
        });
      } else {
        await prisma.gitHubAccount.create({
          data: {
            userId: user.id,
            githubId: githubProfile.id,
            githubLogin: githubProfile.login,
            accessToken: EncryptionService.encryptToken(
              tokenData.access_token,
              CONFIG.githubTokenEncryptionKey
            ),
            refreshToken: tokenData.refresh_token
              ? EncryptionService.encryptToken(
                  tokenData.refresh_token,
                  CONFIG.githubTokenEncryptionKey
                )
              : null,
            isPrimary: true,
          },
        });
      }
    }

    // Create session
    const sessionToken = await createSession({
      userId: user.id,
      walletAddress: user.walletAddress || undefined,
      githubId: user.githubId || undefined,
      githubLogin: user.githubLogin || undefined,
    });

    // Set session cookie
    setSessionCookie(c, sessionToken);

    // Redirect to frontend (or success page)
    const redirectUrl = CONFIG.frontendUrl || 'http://localhost:3001';
    return c.redirect(`${redirectUrl}/auth/success`);
  } catch (error) {
    console.error('GitHub OAuth callback error:', error);
    return c.json(
      {
        error: 'Authentication failed',
        details: CONFIG.nodeEnv === 'development' ? String(error) : undefined,
      },
      500
    );
  }
});

/**
 * POST /auth/link-wallet
 * Link wallet address to GitHub account
 */
const LinkWalletSchema = z.object({
  walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid wallet address'),
  signature: z.string(),
  message: z.string(),
});

authRouter.post('/link-wallet', requireAuth, async (c) => {
  try {
    // @ts-expect-error - user is set by requireAuth middleware
    const user = c.get('user') as SessionPayload;
    const body = await c.req.json();
    const { walletAddress, signature, message } = LinkWalletSchema.parse(body);

    // TODO: Verify signature using viem
    // For now, we'll just trust the wallet address
    // In production, you should verify the signature matches the message

    // Check if wallet is already linked to another user
    const existingUser = await prisma.user.findUnique({
      where: { walletAddress },
    });

    if (existingUser && existingUser.id !== user.userId) {
      return c.json({ error: 'Wallet address already linked to another account' }, 400);
    }

    // Link wallet to user
    const updatedUser = await prisma.user.update({
      where: { id: user.userId },
      data: { walletAddress },
    });

    return c.json({
      success: true,
      user: {
        id: updatedUser.id,
        walletAddress: updatedUser.walletAddress,
        githubLogin: updatedUser.githubLogin,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid request', details: error.errors }, 400);
    }
    console.error('Link wallet error:', error);
    return c.json({ error: 'Failed to link wallet' }, 500);
  }
});

/**
 * GET /auth/me
 * Get current authenticated user
 */
authRouter.get('/me', requireAuth, async (c) => {
  try {
    // @ts-expect-error - user is set by requireAuth middleware
    const session = c.get('user') as SessionPayload;
    const user = await getCurrentUser(session.userId);

    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    return c.json({
      id: user.id,
      walletAddress: user.walletAddress,
      displayName: user.displayName,
      githubId: user.githubId,
      githubLogin: user.githubLogin,
      githubEmail: user.githubEmail,
      githubAvatar: user.githubAvatar,
      githubBio: user.githubBio,
      githubName: user.githubName,
      githubFollowers: user.githubFollowers,
      githubPublicRepos: user.githubPublicRepos,
      createdAt: user.createdAt,
    });
  } catch (error) {
    console.error('Get current user error:', error);
    return c.json({ error: 'Failed to fetch user' }, 500);
  }
});

/**
 * POST /auth/logout
 * Clear session cookie
 */
authRouter.post('/logout', (c) => {
  clearSessionCookie(c);
  return c.json({ success: true });
});

export default authRouter;
