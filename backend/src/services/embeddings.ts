import OpenAI from 'openai';
import { CONFIG } from '../config.js';

const openai = new OpenAI({
  apiKey: CONFIG.openaiApiKey,
  baseURL: CONFIG.openaiBaseUrl, // Support custom base URL for OpenRouter
});

/**
 * Generate embedding vector for text using OpenAI or OpenRouter
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: CONFIG.embeddingModel,
    input: text,
    dimensions: 1536,
  });

  return response.data[0].embedding;
}

/**
 * Generate searchable text from skill metadata
 */
export function getSkillSearchText(skill: {
  name: string;
  description: string;
  tags: string[];
}): string {
  return `${skill.name}\n${skill.description}\n${skill.tags.join(' ')}`;
}
