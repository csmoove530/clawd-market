import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { pipeline } from 'stream/promises';
import { Extract } from 'unzipper';
import { Readable } from 'stream';

const CLAUDE_SKILLS_DIR = join(homedir(), '.claude', 'skills');
const LIBRARY_FILE = join(homedir(), '.clawd-market-library.json');

export interface InstalledSkill {
  slug: string;
  name: string;
  version: string;
  price: string;
  purchasedAt: string;
  txHash: string;
}

/**
 * Install a skill from a ZIP buffer
 */
export async function installSkill(
  skillSlug: string,
  skillName: string,
  version: string,
  price: string,
  zipBuffer: Buffer,
  txHash: string
): Promise<void> {
  // Ensure Claude skills directory exists
  if (!existsSync(CLAUDE_SKILLS_DIR)) {
    mkdirSync(CLAUDE_SKILLS_DIR, { recursive: true });
  }

  const skillDir = join(CLAUDE_SKILLS_DIR, skillSlug);

  // Remove existing installation if present
  if (existsSync(skillDir)) {
    console.log(`Updating existing installation: ${skillSlug}`);
  }

  // Extract ZIP to skill directory
  const stream = Readable.from(zipBuffer);
  await pipeline(stream, Extract({ path: skillDir }));

  console.log(`✓ Installed to ${skillDir}`);

  // Add to library
  addToLibrary({
    slug: skillSlug,
    name: skillName,
    version,
    price,
    purchasedAt: new Date().toISOString(),
    txHash,
  });
}

/**
 * Get user's skill library
 */
export function getLibrary(): InstalledSkill[] {
  if (!existsSync(LIBRARY_FILE)) {
    return [];
  }

  try {
    const data = readFileSync(LIBRARY_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Failed to read library file:', error);
    return [];
  }
}

/**
 * Add skill to library
 */
function addToLibrary(skill: InstalledSkill): void {
  const library = getLibrary();

  // Remove existing entry if present (for updates)
  const filtered = library.filter((s) => s.slug !== skill.slug);
  filtered.push(skill);

  writeFileSync(LIBRARY_FILE, JSON.stringify(filtered, null, 2));
}

/**
 * Check if skill is already installed
 */
export function isSkillInstalled(slug: string): boolean {
  const library = getLibrary();
  return library.some((s) => s.slug === slug);
}
