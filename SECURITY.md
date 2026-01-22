# Security Policy

## Reporting Security Vulnerabilities

**Please DO NOT report security vulnerabilities through public GitHub issues.**

Instead, please report them privately:

1. **Email**: Send details to [your-email@domain.com] with subject "CLAWD Market Security"
2. **GitHub Security Advisory**: Use the "Security" tab to report privately
3. **Expected Response Time**: We aim to respond within 48 hours

### What to Include

When reporting a security issue, please include:

- Type of vulnerability (e.g., XSS, SQL injection, authentication bypass)
- Full paths of affected source files
- Location of the vulnerable code (tag/branch/commit or direct URL)
- Step-by-step instructions to reproduce
- Proof-of-concept or exploit code (if possible)
- Impact assessment
- Suggested fix (if you have one)

### Disclosure Policy

- We will confirm receipt of your vulnerability report within 48 hours
- We will provide a more detailed response within 7 days
- We will work with you to understand and resolve the issue
- We will publicly disclose the issue once a fix is released

### Bug Bounty

We currently do not offer a paid bug bounty program, but we deeply appreciate security research and will:
- Acknowledge your contribution in our security hall of fame
- Give you credit in the release notes (if you wish)
- Provide early access to new features

## Security Best Practices for Contributors

### Environment Variables

**NEVER commit these to the repository:**
- API keys (OpenRouter, OpenAI, GitHub)
- JWT secrets
- Encryption keys
- Database credentials
- Private keys or certificates

**Always use `.env` files:**
```bash
# .env files are gitignored
cp backend/.env.example backend/.env
# Then edit .env with your secrets
```

**Generate secure secrets:**
```bash
# For JWT_SECRET and GITHUB_TOKEN_ENCRYPTION_KEY
openssl rand -hex 32
```

### Code Security

**Input Validation:**
- Use Zod schemas for all user input
- Never trust client-provided data
- Sanitize before database queries (Prisma handles this)

**Authentication:**
- Always use middleware for protected routes
- Verify JWT tokens server-side
- Use HTTP-only cookies for sessions
- Never expose tokens in URLs or logs

**Payment Security:**
- Verify all payments on-chain (never trust client claims)
- Use the x402 payment verifier service
- Log all payment attempts for audit trails
- Never process payments without verification

**File Uploads:**
- Validate file types and sizes
- Scan for malware (TODO: implement)
- Use content hashing (SHA256) for integrity
- Store files outside web root

### Database Security

**Prisma Best Practices:**
```typescript
// Good: Parameterized queries (Prisma does this automatically)
await prisma.skill.findUnique({ where: { slug } });

// Bad: Never construct raw SQL from user input
await prisma.$executeRaw`SELECT * FROM Skill WHERE slug = ${slug}`; // ❌
```

**Encryption:**
- Encrypt sensitive data at rest (GitHub tokens use AES-256-GCM)
- Use bcrypt/argon2 for password hashing (if implementing password auth)
- Never store plaintext secrets

### API Security

**Rate Limiting:**
- TODO: Implement rate limiting on all endpoints
- Prevent brute force attacks
- Protect against DDoS

**CORS:**
- Configure appropriate CORS origins
- Don't use wildcard (`*`) in production

**Error Handling:**
```typescript
// Good: Generic error messages
return c.json({ error: 'Skill not found' }, 404);

// Bad: Leaking internal details
return c.json({ error: err.stack }, 500); // ❌
```

### Smart Contract Security

**Payment Splitter Contract:**
- Audited for reentrancy vulnerabilities
- Uses SafeERC20 for token transfers
- Immutable after deployment
- Deployed at: `0x13c1dF4a5E480923023F234a00f40195f5958dD3`

**On-Chain Verification:**
- Always verify transactions on Base L2
- Check recipient addresses match expected values
- Verify USDC amounts are correct
- Never accept payments without blockchain confirmation

## Security Checklist for Pull Requests

Before submitting a PR, verify:

- [ ] No API keys, tokens, or secrets in code
- [ ] All user input is validated with Zod schemas
- [ ] Authentication middleware on protected routes
- [ ] Error messages don't leak sensitive information
- [ ] No SQL injection vulnerabilities (use Prisma ORM)
- [ ] CORS configured appropriately
- [ ] File uploads validated and sanitized
- [ ] Tests cover security edge cases
- [ ] Dependencies are up to date (`npm audit`)

## Known Security Considerations

### Current Implementation Status

**✅ Implemented:**
- GitHub OAuth with CSRF protection (state parameter)
- Encrypted GitHub token storage (AES-256-GCM)
- HTTP-only session cookies with SameSite protection
- JWT authentication with expiration
- On-chain payment verification
- Input validation with Zod schemas
- Repository access verification

**⚠️ TODO (Not Yet Implemented):**
- Rate limiting on API endpoints
- Malware scanning for uploaded skills
- Token refresh flow
- Session revocation mechanism
- Repository size limits
- Advanced DDoS protection
- Two-factor authentication (future consideration)

### Dependencies

**Regular Security Audits:**
```bash
# Check for vulnerable dependencies
npm audit

# Fix vulnerabilities automatically
npm audit fix
```

**Keep Dependencies Updated:**
- Review Dependabot alerts
- Update dependencies regularly
- Test after updates

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 2.x.x   | :white_check_mark: |
| 1.x.x   | :x:                |

## Security Hall of Fame

We will acknowledge security researchers who responsibly disclose vulnerabilities:

- (Your name could be here!)

---

**Thank you for helping keep CLAWD Market secure!**
