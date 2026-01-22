import fetch from 'node-fetch';
import { config } from './config.js';

export interface SearchResult {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_usdc: string;
  seller_wallet: string;
  version: string;
  download_count: number;
  rating: number;
  review_count: number;
  relevance_score: number;
  final_score: number;
  x402_url: string;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  recommendation?: string;
  recommendation_reason?: string;
  highlights?: string[];
}

export interface SkillDetails {
  id: string;
  slug: string;
  name: string;
  description: string;
  tags: string[];
  version: string;
  priceUSDC: string;
  seller: {
    walletAddress: string;
    displayName?: string;
  };
  downloadCount: number;
  rating: number;
  reviewCount: number;
  reviews: Array<{
    rating: number;
    content?: string;
    createdAt: string;
    reviewer: {
      walletAddress: string;
      displayName?: string;
    };
  }>;
  createdAt: string;
  updatedAt: string;
}

export class APIClient {
  private baseUrl: string;

  constructor() {
    this.baseUrl = config.apiEndpoint;
  }

  /**
   * Search for skills using natural language query
   */
  async searchSkills(query: string, limit: number = 10): Promise<SearchResponse> {
    const response = await fetch(`${this.baseUrl}/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, limit }),
    });

    if (!response.ok) {
      throw new Error(`Search failed: ${response.statusText}`);
    }

    return response.json() as Promise<SearchResponse>;
  }

  /**
   * Get skill details
   */
  async getSkillDetails(slug: string): Promise<SkillDetails> {
    const response = await fetch(`${this.baseUrl}/skills/${slug}`);

    if (!response.ok) {
      throw new Error(`Failed to get skill details: ${response.statusText}`);
    }

    return response.json() as Promise<SkillDetails>;
  }

  /**
   * Purchase skill via x402 (returns file buffer)
   */
  async purchaseSkill(x402Url: string, txHash: string): Promise<Buffer> {
    const response = await fetch(x402Url, {
      method: 'GET',
      headers: {
        'X-Payment-Proof': txHash,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Purchase failed: ${JSON.stringify(error)}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  /**
   * Get payment requirements (makes request without payment to get 402)
   */
  async getPaymentRequirements(x402Url: string): Promise<any> {
    const response = await fetch(x402Url);

    if (response.status === 402) {
      return response.json();
    }

    throw new Error('Expected 402 Payment Required response');
  }

  /**
   * Submit a review for a purchased skill
   */
  async submitReview(
    skillSlug: string,
    reviewerWallet: string,
    rating: number,
    content?: string
  ): Promise<void> {
    const response = await fetch(`${this.baseUrl}/reviews`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        skillSlug,
        reviewerWallet,
        rating,
        content,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to submit review: ${JSON.stringify(error)}`);
    }
  }

  /**
   * Get seller's skills
   */
  async getSellerSkills(walletAddress: string): Promise<any> {
    const response = await fetch(`${this.baseUrl}/sellers/${walletAddress}/skills`);

    if (!response.ok) {
      throw new Error(`Failed to get seller skills: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Publish a new skill
   */
  async publishSkill(skillData: {
    slug: string;
    name: string;
    description: string;
    tags: string[];
    version: string;
    priceUSDC: string;
    sellerWallet: string;
    fileData: string; // Base64 encoded ZIP
  }): Promise<any> {
    const response = await fetch(`${this.baseUrl}/skills`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(skillData),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to publish skill: ${JSON.stringify(error)}`);
    }

    return response.json();
  }
}

export const apiClient = new APIClient();
