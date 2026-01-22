import { createWriteStream, createReadStream } from 'fs';
import { mkdir, writeFile, readFile, rm } from 'fs/promises';
import { join } from 'path';
import { createHash } from 'crypto';
import archiver from 'archiver';
import { Extract } from 'unzipper';
import { CONFIG } from '../config.js';
import { GitHubIntegrationService } from './github-integration.js';

export interface PackagedSkill {
  zipPath: string;
  fileHash: string;
  fileSizeBytes: number;
}

export class SkillPackager {
  private githubService = new GitHubIntegrationService();
  private storagePath = CONFIG.skillsStoragePath;

  /**
   * Package a GitHub repository as a skill ZIP file
   */
  async packageGitHubRepo(
    repoOwner: string,
    repoName: string,
    ref: string,
    skillSlug: string,
    accessToken?: string
  ): Promise<PackagedSkill> {
    // Download tarball from GitHub
    const tarballBuffer = await this.githubService.downloadRepoTarball(
      repoOwner,
      repoName,
      ref,
      accessToken
    );

    // Create temp directory for extraction
    const tempDir = join(this.storagePath, 'temp', `${skillSlug}-${Date.now()}`);
    await mkdir(tempDir, { recursive: true });

    try {
      // Extract tarball to temp directory
      const tarballPath = join(tempDir, 'repo.tar.gz');
      await writeFile(tarballPath, tarballBuffer);

      // GitHub tarballs extract to a folder like "username-reponame-commithash/"
      // We need to handle this structure
      const extractedDir = join(tempDir, 'extracted');
      await mkdir(extractedDir, { recursive: true });

      // Note: For tarball extraction, we'd need a tar library
      // For now, let's use the tarball buffer directly and create a ZIP
      // In production, you'd want to properly extract and repackage

      // Create ZIP file in skills storage
      const zipPath = join(this.storagePath, `${skillSlug}.zip`);
      const { fileHash, fileSizeBytes } = await this.createZipFromTarball(
        tarballBuffer,
        zipPath,
        skillSlug
      );

      return {
        zipPath,
        fileHash,
        fileSizeBytes,
      };
    } finally {
      // Cleanup temp directory
      await rm(tempDir, { recursive: true, force: true });
    }
  }

  /**
   * Create a ZIP file from a tarball buffer
   * This is a simplified version - in production you'd extract and repackage properly
   */
  private async createZipFromTarball(
    tarballBuffer: Buffer,
    zipPath: string,
    skillSlug: string
  ): Promise<{ fileHash: string; fileSizeBytes: number }> {
    return new Promise((resolve, reject) => {
      const output = createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      let fileSize = 0;
      const hash = createHash('sha256');

      output.on('close', () => {
        const fileHash = hash.digest('hex');
        resolve({
          fileHash,
          fileSizeBytes: fileSize,
        });
      });

      output.on('data', (chunk) => {
        fileSize += chunk.length;
        hash.update(chunk);
      });

      archive.on('error', (err) => {
        reject(err);
      });

      archive.pipe(output);

      // Add the tarball as a file in the ZIP
      // In production, you'd extract the tarball and add individual files
      archive.append(tarballBuffer, { name: 'repo.tar.gz' });

      archive.finalize();
    });
  }

  /**
   * Create a ZIP file from a directory
   */
  async createZipFromDirectory(
    sourceDir: string,
    zipPath: string
  ): Promise<{ fileHash: string; fileSizeBytes: number }> {
    return new Promise((resolve, reject) => {
      const output = createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      let fileSize = 0;
      const hash = createHash('sha256');

      output.on('close', () => {
        const fileHash = hash.digest('hex');
        resolve({
          fileHash,
          fileSizeBytes: fileSize,
        });
      });

      output.on('data', (chunk) => {
        fileSize += chunk.length;
        hash.update(chunk);
      });

      archive.on('error', (err) => {
        reject(err);
      });

      archive.pipe(output);
      archive.directory(sourceDir, false);
      archive.finalize();
    });
  }

  /**
   * Calculate hash of a file
   */
  async calculateFileHash(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = createHash('sha256');
      const stream = createReadStream(filePath);

      stream.on('data', (chunk) => {
        hash.update(chunk);
      });

      stream.on('end', () => {
        resolve(hash.digest('hex'));
      });

      stream.on('error', (err) => {
        reject(err);
      });
    });
  }

  /**
   * Get file size in bytes
   */
  async getFileSize(filePath: string): Promise<number> {
    const { stat } = await import('fs/promises');
    const stats = await stat(filePath);
    return stats.size;
  }

  /**
   * Delete a skill package file
   */
  async deletePackage(zipPath: string): Promise<void> {
    try {
      await rm(zipPath, { force: true });
    } catch (error) {
      // Ignore errors if file doesn't exist
      console.warn(`Failed to delete package at ${zipPath}:`, error);
    }
  }

  /**
   * Prepare a skill for download (returns the file path)
   * For GitHub skills, this might involve caching or on-demand packaging
   */
  async prepareForDownload(
    sourceType: 'ZIP' | 'GITHUB',
    fileUrl: string | null,
    githubRepoOwner: string | null,
    githubRepoName: string | null,
    githubBranch: string | null,
    skillSlug: string,
    accessToken?: string
  ): Promise<string> {
    if (sourceType === 'ZIP' && fileUrl) {
      // For ZIP-based skills, return the existing file path
      return fileUrl;
    }

    if (sourceType === 'GITHUB' && githubRepoOwner && githubRepoName) {
      // For GitHub skills, check if we have a cached version
      const cachedPath = join(this.storagePath, `${skillSlug}.zip`);

      // Check if cached file exists
      try {
        const { access } = await import('fs/promises');
        await access(cachedPath);
        return cachedPath;
      } catch {
        // File doesn't exist, package it
        const packaged = await this.packageGitHubRepo(
          githubRepoOwner,
          githubRepoName,
          githubBranch || 'main',
          skillSlug,
          accessToken
        );
        return packaged.zipPath;
      }
    }

    throw new Error('Invalid skill source configuration');
  }
}
