import { z } from 'zod';

/**
 * clawd-skill.json Schema Definition
 *
 * This schema validates the manifest file that must exist in the root
 * of every skill repository.
 */

export const ManifestSchema = z.object({
  name: z
    .string()
    .min(1, 'Skill name is required')
    .max(100, 'Skill name must be less than 100 characters')
    .regex(/^[a-z0-9-]+$/, 'Skill name must contain only lowercase letters, numbers, and hyphens'),

  version: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/, 'Version must be in semver format (e.g., 1.0.0)'),

  description: z
    .string()
    .min(10, 'Description must be at least 10 characters')
    .max(5000, 'Description must be less than 5000 characters'),

  author: z.object({
    github: z
      .string()
      .min(1, 'GitHub username is required')
      .regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/, 'Invalid GitHub username'),
    name: z.string().optional(),
    email: z.string().email().optional(),
    url: z.string().url().optional(),
  }),

  tags: z
    .array(z.string().min(1).max(50))
    .min(1, 'At least one tag is required')
    .max(10, 'Maximum 10 tags allowed')
    .refine(
      (tags) => tags.length === new Set(tags).size,
      'Tags must be unique'
    ),

  pricing: z.object({
    type: z.enum(['free', 'paid'], {
      errorMap: () => ({ message: 'Pricing type must be either "free" or "paid"' }),
    }),
    amount: z
      .string()
      .regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a valid number with up to 2 decimal places')
      .optional(),
  }).refine(
    (pricing) => {
      if (pricing.type === 'paid') {
        return pricing.amount !== undefined && parseFloat(pricing.amount) > 0;
      }
      return true;
    },
    {
      message: 'Paid skills must have a valid amount greater than 0',
      path: ['amount'],
    }
  ),

  skillFile: z
    .string()
    .regex(/\.md$/, 'Skill file must be a markdown file (.md)')
    .default('SKILL.md'),

  // Optional fields
  repository: z
    .object({
      type: z.literal('git').optional(),
      url: z.string().url().optional(),
    })
    .optional(),

  license: z.string().optional(),

  keywords: z.array(z.string()).max(20).optional(),

  homepage: z.string().url().optional(),

  bugs: z
    .object({
      url: z.string().url().optional(),
      email: z.string().email().optional(),
    })
    .optional(),

  dependencies: z.record(z.string()).optional(),

  // Minimum Claude Code version required
  engines: z
    .object({
      claudeCode: z.string().optional(),
    })
    .optional(),
});

export type SkillManifest = z.infer<typeof ManifestSchema>;

export interface ValidationResult {
  success: boolean;
  data?: SkillManifest;
  errors?: Array<{
    path: string[];
    message: string;
  }>;
}

/**
 * Validate a skill manifest
 */
export function validateManifest(manifest: unknown): ValidationResult {
  const result = ManifestSchema.safeParse(manifest);

  if (result.success) {
    return {
      success: true,
      data: result.data,
    };
  }

  return {
    success: false,
    errors: result.error.errors.map((err) => ({
      path: err.path.map(String),
      message: err.message,
    })),
  };
}

/**
 * Generate a slug from a skill name and GitHub username
 */
export function generateSlug(skillName: string, githubUsername: string): string {
  // Format: {github-username}-{skill-name}
  const normalizedName = skillName.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const normalizedUsername = githubUsername.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  return `${normalizedUsername}-${normalizedName}`;
}

/**
 * Validate that required files exist in the repository
 */
export interface RequiredFiles {
  manifestExists: boolean;
  skillFileExists: boolean;
  missingFiles: string[];
}

export function validateRequiredFiles(
  fileList: string[],
  skillFileName: string = 'SKILL.md'
): RequiredFiles {
  const manifestExists = fileList.includes('clawd-skill.json');
  const skillFileExists = fileList.includes(skillFileName);

  const missingFiles: string[] = [];
  if (!manifestExists) missingFiles.push('clawd-skill.json');
  if (!skillFileExists) missingFiles.push(skillFileName);

  return {
    manifestExists,
    skillFileExists,
    missingFiles,
  };
}

/**
 * Example valid manifest for documentation/testing
 */
export const EXAMPLE_MANIFEST: SkillManifest = {
  name: 'my-awesome-skill',
  version: '1.0.0',
  description: 'An awesome skill for Claude Code that does amazing things',
  author: {
    github: 'username',
    name: 'Your Name',
    email: 'you@example.com',
  },
  tags: ['codegen', 'testing', 'automation'],
  pricing: {
    type: 'free',
  },
  skillFile: 'SKILL.md',
  license: 'MIT',
  homepage: 'https://github.com/username/my-awesome-skill',
};
