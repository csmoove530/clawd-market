# Contributing to CLAWD Market

Thank you for your interest in contributing to CLAWD Market! This document provides guidelines and instructions for contributing.

## Code of Conduct

Be respectful, inclusive, and constructive in all interactions.

## How to Contribute

### Reporting Bugs

1. Check if the bug has already been reported in Issues
2. If not, create a new issue with:
   - Clear title and description
   - Steps to reproduce
   - Expected vs actual behavior
   - Environment details (OS, Node version, etc.)

### Suggesting Features

1. Check if the feature has been suggested
2. Create an issue with:
   - Clear use case
   - Proposed solution
   - Alternative approaches considered

### Pull Requests

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Write or update tests
5. Ensure all tests pass
6. Commit with clear messages
7. Push to your fork
8. Open a Pull Request

### Development Setup

```bash
# Clone your fork
git clone https://github.com/YOUR_USERNAME/clawd-market.git
cd clawd-market

# Install dependencies
npm install

# Set up database
npm run db:push

# Start development server
npm run dev
```

### Coding Standards

- Use TypeScript for type safety
- Follow existing code style
- Write meaningful variable/function names
- Add comments for complex logic
- Keep functions focused and small

### Commit Messages

Use conventional commits format:
- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation changes
- `refactor:` Code refactoring
- `test:` Adding tests
- `chore:` Maintenance tasks

Example: `feat: add skill update mechanism`

### Testing

```bash
# Run tests
npm test

# Run with coverage
npm run test:coverage
```

### Documentation

- Update README.md for user-facing changes
- Add JSDoc comments for public APIs
- Include examples for new features

## Project Structure

- `backend/` - x402 payment server and APIs
- `skill/` - Claude Code skill (client)
- `packages/` - Shared code

## Areas for Contribution

### High Priority
- Skill malware scanning
- Enhanced search ranking
- Bulk seller operations
- Mobile-responsive design

### Medium Priority
- Skill bundles
- Subscription models
- Analytics dashboard
- Referral system

### Good First Issues
Look for issues labeled `good-first-issue` in the issue tracker.

## Questions?

Feel free to ask questions by:
- Opening a discussion on GitHub
- Joining our Discord
- Tweeting @clawdmarket

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
