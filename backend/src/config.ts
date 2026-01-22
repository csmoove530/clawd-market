import { config } from 'dotenv';

config();

export const CONFIG = {
  port: parseInt(process.env.PORT || '3000'),
  databaseUrl: process.env.DATABASE_URL!,
  treasuryWallet: process.env.TREASURY_WALLET_ADDRESS!,
  platformFeeBps: parseInt(process.env.PLATFORM_FEE_BPS || '100'), // 1% = 100 basis points
  baseRpcUrl: process.env.BASE_RPC_URL || 'https://mainnet.base.org',
  usdcContractAddress: process.env.USDC_CONTRACT_ADDRESS || '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  skillsStoragePath: process.env.SKILLS_STORAGE_PATH || './skills-storage',
  openaiApiKey: process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY!,
  openaiBaseUrl: process.env.OPENAI_BASE_URL || (process.env.OPENROUTER_API_KEY ? 'https://openrouter.ai/api/v1' : undefined),
  embeddingModel: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
  nodeEnv: process.env.NODE_ENV || 'development',
  testMode: process.env.TEST_MODE === 'true',

  // GitHub OAuth
  githubClientId: process.env.GITHUB_CLIENT_ID!,
  githubClientSecret: process.env.GITHUB_CLIENT_SECRET!,
  githubCallbackUrl: process.env.GITHUB_CALLBACK_URL || 'http://localhost:3000/api/v1/auth/github/callback',
  githubApiToken: process.env.GITHUB_API_TOKEN,

  // Session Management
  jwtSecret: process.env.JWT_SECRET!,
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'clawd_session',
  sessionMaxAge: parseInt(process.env.SESSION_MAX_AGE || '2592000'), // 30 days

  // Encryption
  githubTokenEncryptionKey: process.env.GITHUB_TOKEN_ENCRYPTION_KEY!,

  // Frontend
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3001',
  corsOrigins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3001'],
};

// Validate required config
const requiredVars = [
  'DATABASE_URL',
  'TREASURY_WALLET_ADDRESS',
  'GITHUB_CLIENT_ID',
  'GITHUB_CLIENT_SECRET',
  'JWT_SECRET',
  'GITHUB_TOKEN_ENCRYPTION_KEY',
];
const apiKeyVars = ['OPENAI_API_KEY', 'OPENROUTER_API_KEY'];

for (const varName of requiredVars) {
  if (!process.env[varName]) {
    throw new Error(`Missing required environment variable: ${varName}`);
  }
}

// Check that at least one API key is provided
if (!process.env.OPENAI_API_KEY && !process.env.OPENROUTER_API_KEY) {
  throw new Error('Missing required environment variable: OPENAI_API_KEY or OPENROUTER_API_KEY');
}

// Validate JWT secret length (minimum 32 characters)
if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long');
}

// Validate encryption key length (must be 64 hex characters = 32 bytes)
if (process.env.GITHUB_TOKEN_ENCRYPTION_KEY && process.env.GITHUB_TOKEN_ENCRYPTION_KEY.length !== 64) {
  throw new Error('GITHUB_TOKEN_ENCRYPTION_KEY must be exactly 64 hex characters (32 bytes)');
}
