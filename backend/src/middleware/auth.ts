import { Context, Next } from 'hono';
import { sign, verify } from 'hono/jwt';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { CONFIG } from '../config.js';
import { prisma } from '../db/client.js';

export interface SessionPayload {
  userId: string;
  walletAddress?: string;
  githubId?: number;
  githubLogin?: string;
  iat?: number;
  exp?: number;
}

export interface AuthContext {
  user: SessionPayload;
}

/**
 * Create a JWT session token
 */
export async function createSession(payload: Omit<SessionPayload, 'iat' | 'exp'>): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + CONFIG.sessionMaxAge;

  const token = await sign(
    {
      ...payload,
      iat: now,
      exp,
    },
    CONFIG.jwtSecret
  );

  return token;
}

/**
 * Verify a JWT session token
 */
export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const payload = await verify(token, CONFIG.jwtSecret, 'HS256');
    return payload as unknown as SessionPayload;
  } catch (error) {
    return null;
  }
}

/**
 * Middleware to require authentication
 * Checks for session cookie and validates it
 */
export async function requireAuth(c: Context, next: Next) {
  const token = getCookie(c, CONFIG.sessionCookieName);

  if (!token) {
    return c.json({ error: 'Authentication required' }, 401);
  }

  const session = await verifySession(token);

  if (!session) {
    return c.json({ error: 'Invalid or expired session' }, 401);
  }

  // Attach user session to context
  c.set('user', session);

  await next();
}

/**
 * Middleware to optionally authenticate
 * Similar to requireAuth but doesn't fail if no token present
 */
export async function optionalAuth(c: Context, next: Next) {
  const token = getCookie(c, CONFIG.sessionCookieName);

  if (token) {
    const session = await verifySession(token);
    if (session) {
      c.set('user', session);
    }
  }

  await next();
}

/**
 * Set session cookie
 */
export function setSessionCookie(c: Context, token: string) {
  setCookie(c, CONFIG.sessionCookieName, token, {
    httpOnly: true,
    secure: CONFIG.nodeEnv === 'production',
    sameSite: 'Lax',
    maxAge: CONFIG.sessionMaxAge,
    path: '/',
  });
}

/**
 * Clear session cookie
 */
export function clearSessionCookie(c: Context) {
  deleteCookie(c, CONFIG.sessionCookieName, {
    path: '/',
  });
}

/**
 * Get current user from database
 */
export async function getCurrentUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    include: {
      githubAccounts: true,
    },
  });
}
