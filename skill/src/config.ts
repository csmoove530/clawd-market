import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

interface Config {
  apiEndpoint: string;
}

/**
 * Load configuration from .clawd-market file or environment
 */
export function loadConfig(): Config {
  // Check environment variable first
  if (process.env.CLAWD_MARKET_API) {
    return {
      apiEndpoint: process.env.CLAWD_MARKET_API,
    };
  }

  // Check for config file in home directory
  const configPath = join(homedir(), '.clawd-market');
  if (existsSync(configPath)) {
    try {
      const configData = readFileSync(configPath, 'utf-8');
      const config = JSON.parse(configData);
      if (config.apiEndpoint) {
        return config;
      }
    } catch (error) {
      console.warn('Failed to parse .clawd-market config file:', error);
    }
  }

  // Default to localhost for development
  return {
    apiEndpoint: 'http://localhost:3000/api/v1',
  };
}

export const config = loadConfig();
