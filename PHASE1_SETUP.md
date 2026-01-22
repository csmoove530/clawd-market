# Phase 1 Setup: GitHub OAuth Integration

This guide covers the initial setup for Phase 1 of the GitHub-centric CLAWD Market transformation, which adds GitHub OAuth authentication and hybrid wallet linking.

## 🎯 What's Included in Phase 1

- ✅ GitHub OAuth login flow
- ✅ User profiles with GitHub data
- ✅ Wallet linking (connect wallet to GitHub account)
- ✅ Session management with JWT
- ✅ Encrypted token storage
- ✅ Database schema updates

## 📋 Prerequisites

1. **PostgreSQL database** - Running and accessible
2. **GitHub account** - For creating OAuth App
3. **Node.js 18+** - For running the backend

## 🔧 Setup Instructions

### Step 1: Create GitHub OAuth App

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click "New OAuth App"
3. Fill in the details:
   - **Application name**: CLAWD Market (Development)
   - **Homepage URL**: `http://localhost:3001`
   - **Authorization callback URL**: `http://localhost:3000/api/v1/auth/github/callback`
   - **Description**: Developer marketplace for Claude Code skills
4. Click "Register application"
5. Note your **Client ID**
6. Click "Generate a new client secret" and copy the **Client Secret**

⚠️ **Important**: Keep your Client Secret secure! Never commit it to version control.

### Step 2: Update Environment Variables

Open `backend/.env` and update the GitHub OAuth credentials:

```bash
# GitHub OAuth
GITHUB_CLIENT_ID="your_actual_github_client_id"
GITHUB_CLIENT_SECRET="your_actual_github_client_secret"
GITHUB_CALLBACK_URL="http://localhost:3000/api/v1/auth/github/callback"
```

The following keys have already been generated for you:
- `JWT_SECRET` - Session token signing key
- `GITHUB_TOKEN_ENCRYPTION_KEY` - For encrypting GitHub access tokens

### Step 3: Database Migration

The database schema has already been updated with the following changes:

**User Model Updates:**
- Added GitHub OAuth fields (`githubId`, `githubLogin`, `githubEmail`, etc.)
- Made `walletAddress` optional (users can now sign up with GitHub without a wallet)
- Added GitHub stats caching fields

**New Models:**
- `GitHubAccount` - Stores encrypted GitHub access tokens
- `RepoAccessGrant` - Tracks private repo access for paid skills

**Skill Model Updates:**
- Added `sourceType` enum (ZIP | GITHUB)
- Added `isFree` boolean for free skills
- Added GitHub repo fields (`githubRepoUrl`, `githubRepoOwner`, etc.)
- Made file fields optional (for GitHub-sourced skills)

The schema changes have been applied using `prisma db push`.

### Step 4: Start the Backend Server

```bash
cd backend
npm run dev
```

You should see output like:

```
🚀 CLAWD Market Server starting on port 3000...
📦 Environment: development
💰 Treasury wallet: 0x...
💵 Platform fee: 1%
✅ Server running at http://localhost:3000
🔌 API endpoints:
   - GET  /health

   Auth:
   - GET  /api/v1/auth/github (OAuth login)
   - GET  /api/v1/auth/github/callback
   - POST /api/v1/auth/link-wallet
   - GET  /api/v1/auth/me
   - POST /api/v1/auth/logout

   Skills:
   - GET  /api/v1/x402/skills/:slug (402 Payment Required)
   - POST /api/v1/search
   - POST /api/v1/skills (publish)
   - GET  /api/v1/skills/:slug

   Reviews:
   - POST /api/v1/reviews
   - GET  /api/v1/skills/:slug/reviews
```

## 🧪 Testing the GitHub OAuth Flow

### Manual Testing (Browser)

1. **Initiate OAuth flow:**
   - Navigate to: `http://localhost:3000/api/v1/auth/github`
   - You'll be redirected to GitHub's authorization page

2. **Authorize the app:**
   - Review the permissions requested
   - Click "Authorize"

3. **Callback handling:**
   - You'll be redirected back to your app
   - A session cookie will be set
   - Currently redirects to: `http://localhost:3001/auth/success`

4. **Check your session:**
   ```bash
   curl -X GET http://localhost:3000/api/v1/auth/me \
     --cookie "clawd_session=YOUR_SESSION_TOKEN"
   ```

   Response:
   ```json
   {
     "id": "clxxxx",
     "githubId": 12345678,
     "githubLogin": "username",
     "githubEmail": "user@example.com",
     "githubAvatar": "https://avatars.githubusercontent.com/u/12345678",
     "githubName": "Your Name",
     "githubFollowers": 42,
     "githubPublicRepos": 100,
     "walletAddress": null,
     "displayName": "Your Name"
   }
   ```

### Link Wallet (Optional)

After logging in with GitHub, users can link their Ethereum wallet:

```bash
curl -X POST http://localhost:3000/api/v1/auth/link-wallet \
  -H "Content-Type: application/json" \
  --cookie "clawd_session=YOUR_SESSION_TOKEN" \
  -d '{
    "walletAddress": "0x1234...",
    "signature": "0xsignature...",
    "message": "Link wallet to CLAWD Market account"
  }'
```

## 🏗️ Architecture Overview

### Authentication Flow

```
User → GitHub OAuth → Callback → Create/Update User → JWT Session → Cookie
```

1. User clicks "Login with GitHub"
2. Redirected to GitHub OAuth page
3. User authorizes the app
4. GitHub redirects to callback with code
5. Backend exchanges code for access token
6. Fetch user's GitHub profile
7. Create or update user in database
8. Encrypt and store access token
9. Create JWT session token
10. Set secure HTTP-only cookie
11. Redirect to frontend

### Session Management

- **JWT tokens** signed with `JWT_SECRET`
- **30-day expiration** (configurable via `SESSION_MAX_AGE`)
- **HTTP-only cookies** for security
- **CSRF protection** via state parameter

### Token Encryption

GitHub access tokens are encrypted before storage using:
- **AES-256-GCM** encryption
- **Scrypt** key derivation
- **Random salt and IV** for each token
- **Authentication tags** to prevent tampering

## 📁 New Files Created

### Backend Services
- `src/services/encryption.ts` - Token encryption/decryption
- `src/services/github-integration.ts` - GitHub API wrapper

### Backend Routes
- `src/routes/auth.ts` - OAuth and session endpoints

### Backend Middleware
- `src/middleware/auth.ts` - Session verification

### Configuration
- `backend/generate-keys.js` - Key generation utility

## 🔒 Security Considerations

### Implemented
✅ HTTPS-only cookies in production
✅ HTTP-only cookies (no JS access)
✅ SameSite=Lax for CSRF protection
✅ Encrypted token storage
✅ State parameter for OAuth CSRF
✅ Secure key generation

### TODO (For Production)
⚠️ Signature verification for wallet linking
⚠️ Rate limiting on auth endpoints
⚠️ Token rotation/refresh flow
⚠️ Session invalidation on password change
⚠️ Audit logging for security events

## 🐛 Troubleshooting

### Error: Missing required environment variable

Make sure all required variables are set in `backend/.env`:
- `GITHUB_CLIENT_ID`
- `GITHUB_CLIENT_SECRET`
- `JWT_SECRET`
- `GITHUB_TOKEN_ENCRYPTION_KEY`

### Error: Invalid state parameter

The OAuth state cookie may have expired. Try the flow again. State cookies are valid for 10 minutes.

### Error: Failed to fetch GitHub profile

Check that your GitHub OAuth app has the correct scopes:
- `read:user`
- `user:email`
- `repo` (for private repo access)

### Database connection issues

Ensure PostgreSQL is running and the `DATABASE_URL` is correct:
```bash
psql -h localhost -U cuylersheffield -d clawdmarket
```

## 🚀 Next Steps

Phase 1 is now complete! Here's what comes next:

### Phase 2: GitHub Skills Publishing (Weeks 3-4)
- Manifest validator (`clawd-skill.json`)
- Publish skills from GitHub repos
- Download free skills (no payment)
- Support both ZIP and GitHub sources

### Phase 3: Web Interface MVP (Weeks 5-7)
- Next.js frontend setup
- Browse and search skills
- Developer profiles
- Publish skill form

### Phase 4: Enhanced Features (Weeks 8-10)
- Seller dashboard
- Private repo support
- Reputation system
- Advanced analytics

## 📚 API Reference

### Auth Endpoints

#### GET /api/v1/auth/github
Initiate GitHub OAuth flow.

**Response**: Redirect to GitHub authorization page

---

#### GET /api/v1/auth/github/callback
Handle OAuth callback from GitHub.

**Query Params:**
- `code` - Authorization code from GitHub
- `state` - CSRF protection state

**Response**: Redirect to frontend with session cookie set

---

#### POST /api/v1/auth/link-wallet
Link wallet address to authenticated user.

**Headers:**
- `Cookie: clawd_session=<token>`

**Body:**
```json
{
  "walletAddress": "0x1234...",
  "signature": "0xsig...",
  "message": "Link wallet message"
}
```

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "clxxxx",
    "walletAddress": "0x1234...",
    "githubLogin": "username"
  }
}
```

---

#### GET /api/v1/auth/me
Get current authenticated user.

**Headers:**
- `Cookie: clawd_session=<token>`

**Response:**
```json
{
  "id": "clxxxx",
  "githubId": 12345678,
  "githubLogin": "username",
  "githubEmail": "user@example.com",
  "githubAvatar": "https://...",
  "githubName": "Your Name",
  "walletAddress": "0x1234...",
  "displayName": "Your Name",
  "createdAt": "2026-01-18T00:00:00.000Z"
}
```

---

#### POST /api/v1/auth/logout
Clear session cookie and log out.

**Response:**
```json
{
  "success": true
}
```

## 🤝 Contributing

When working on this codebase:

1. **Never commit secrets** - Use `.env` for sensitive data
2. **Rotate keys regularly** - Generate new keys for production
3. **Test OAuth locally** - Use ngrok for testing callbacks
4. **Follow the plan** - Stick to the phased implementation
5. **Document changes** - Update this guide as you add features

## 📞 Support

If you encounter issues:
1. Check this guide first
2. Review the error logs in the console
3. Verify all environment variables are set
4. Check the GitHub OAuth app configuration
5. Test with `curl` to isolate frontend issues

---

**Phase 1 Status**: ✅ Complete
**Next Phase**: Phase 2 - GitHub Skills Publishing
**Last Updated**: 2026-01-18
