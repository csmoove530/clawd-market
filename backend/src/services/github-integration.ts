import { z } from 'zod';

// GitHub API types
export interface GitHubProfile {
  id: number;
  login: string;
  email: string | null;
  avatar_url: string;
  bio: string | null;
  name: string | null;
  followers: number;
  public_repos: number;
}

export interface GitHubRepo {
  owner: {
    login: string;
  };
  name: string;
  private: boolean;
  default_branch: string;
}

// Skill manifest schema
export const SkillManifestSchema = z.object({
  name: z.string().min(1).max(100),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Version must be in semver format (e.g., 1.0.0)'),
  description: z.string().min(10).max(5000),
  author: z.object({
    github: z.string(),
    name: z.string().optional(),
  }),
  tags: z.array(z.string()).min(1).max(10),
  pricing: z.object({
    type: z.enum(['free', 'paid']),
    amount: z.string().optional(),
  }),
  skillFile: z.string().default('SKILL.md'),
});

export type SkillManifest = z.infer<typeof SkillManifestSchema>;

export class GitHubIntegrationService {
  private baseUrl = 'https://api.github.com';

  /**
   * Fetch user's GitHub profile
   */
  async fetchGitHubProfile(accessToken: string): Promise<GitHubProfile> {
    const response = await fetch(`${this.baseUrl}/user`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github.v3+json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch GitHub profile: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Fetch repository information
   */
  async fetchRepoInfo(repoOwner: string, repoName: string, accessToken?: string): Promise<GitHubRepo> {
    const headers: HeadersInit = {
      Accept: 'application/vnd.github.v3+json',
    };

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(`${this.baseUrl}/repos/${repoOwner}/${repoName}`, {
      headers,
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Repository not found');
      }
      throw new Error(`Failed to fetch repository: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Fetch clawd-skill.json manifest from a repository
   */
  async fetchManifest(
    repoOwner: string,
    repoName: string,
    branch: string = 'main',
    accessToken?: string
  ): Promise<SkillManifest> {
    const headers: HeadersInit = {
      Accept: 'application/vnd.github.v3.raw',
    };

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(
      `${this.baseUrl}/repos/${repoOwner}/${repoName}/contents/clawd-skill.json?ref=${branch}`,
      { headers }
    );

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('clawd-skill.json not found in repository');
      }
      throw new Error(`Failed to fetch manifest: ${response.statusText}`);
    }

    const manifestText = await response.text();
    let manifestJson;

    try {
      manifestJson = JSON.parse(manifestText);
    } catch (error) {
      throw new Error('Invalid JSON in clawd-skill.json');
    }

    // Validate manifest schema
    const result = SkillManifestSchema.safeParse(manifestJson);
    if (!result.success) {
      throw new Error(`Invalid manifest: ${result.error.message}`);
    }

    return result.data;
  }

  /**
   * Verify that a user has access to a repository
   */
  async validateRepoAccess(
    repoOwner: string,
    repoName: string,
    accessToken: string
  ): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/repos/${repoOwner}/${repoName}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/vnd.github.v3+json',
        },
      });

      // If we can fetch the repo, user has access
      return response.ok;
    } catch (error) {
      return false;
    }
  }

  /**
   * Download repository as a tarball
   */
  async downloadRepoTarball(
    repoOwner: string,
    repoName: string,
    ref: string = 'main',
    accessToken?: string
  ): Promise<Buffer> {
    const headers: HeadersInit = {
      Accept: 'application/vnd.github.v3+json',
    };

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(
      `${this.baseUrl}/repos/${repoOwner}/${repoName}/tarball/${ref}`,
      { headers }
    );

    if (!response.ok) {
      throw new Error(`Failed to download repository: ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  /**
   * Grant a user read access to a private repository
   * This is used for paid skills hosted in private repos
   */
  async grantRepoAccess(
    repoOwner: string,
    repoName: string,
    buyerGithubLogin: string,
    ownerAccessToken: string
  ): Promise<void> {
    const response = await fetch(
      `${this.baseUrl}/repos/${repoOwner}/${repoName}/collaborators/${buyerGithubLogin}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${ownerAccessToken}`,
          Accept: 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          permission: 'pull', // Read-only access
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to grant repository access: ${response.statusText}`);
    }
  }

  /**
   * Exchange GitHub OAuth code for access token
   */
  async exchangeCodeForToken(
    code: string,
    clientId: string,
    clientSecret: string
  ): Promise<{ access_token: string; refresh_token?: string; scope: string }> {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to exchange code for token');
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(`GitHub OAuth error: ${data.error_description || data.error}`);
    }

    return data;
  }

  /**
   * Parse GitHub repository URL
   */
  parseRepoUrl(repoUrl: string): { owner: string; name: string } | null {
    // Support formats:
    // - https://github.com/owner/repo
    // - https://github.com/owner/repo.git
    // - git@github.com:owner/repo.git
    const httpsPattern = /github\.com\/([^\/]+)\/([^\/\.]+)/;
    const sshPattern = /github\.com:([^\/]+)\/([^\/\.]+)/;

    let match = repoUrl.match(httpsPattern) || repoUrl.match(sshPattern);

    if (!match) {
      return null;
    }

    return {
      owner: match[1],
      name: match[2].replace('.git', ''),
    };
  }
}
