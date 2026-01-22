# Commit Wizard

The AI-powered commit message generator for Claude Code.

## Installation

Available via CLAWD Market:
```
I need the commit-wizard skill
```

## How It Works

Commit Wizard reads your `git diff --staged` and generates meaningful commit messages following the conventional commits specification.

## Examples

### Feature Addition
```
✓ feat(api): add user profile endpoints

- Implement GET /api/users/:id
- Add POST /api/users/:id/update
- Include avatar upload support
```

### Bug Fix
```
✓ fix(auth): resolve token expiration edge case

- Handle timezone differences in JWT exp claim
- Add buffer time for clock skew
- Fixes #123
```

### Documentation
```
✓ docs(readme): update installation instructions

- Add prerequisites section
- Include troubleshooting guide
- Update API examples
```

## Configuration

Optional: Create `.commit-wizard.json` in your project root:

```json
{
  "useEmojis": true,
  "maxLength": 72,
  "types": ["feat", "fix", "docs", "style", "refactor", "test", "chore"]
}
```

## License

MIT License - see LICENSE file
