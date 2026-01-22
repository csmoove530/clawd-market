import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 32;

export class EncryptionService {
  private static getKey(encryptionKey: string, salt: Buffer): Buffer {
    // Derive a 256-bit key using scrypt
    return scryptSync(encryptionKey, salt, 32);
  }

  /**
   * Encrypt a token using AES-256-GCM
   * Format: salt:iv:authTag:encryptedData (all hex-encoded)
   */
  static encryptToken(token: string, encryptionKey: string): string {
    // Generate random salt and IV
    const salt = randomBytes(SALT_LENGTH);
    const iv = randomBytes(IV_LENGTH);

    // Derive key from encryption key + salt
    const key = this.getKey(encryptionKey, salt);

    // Create cipher
    const cipher = createCipheriv(ALGORITHM, key, iv);

    // Encrypt the token
    const encrypted = Buffer.concat([
      cipher.update(token, 'utf8'),
      cipher.final(),
    ]);

    // Get the authentication tag
    const authTag = cipher.getAuthTag();

    // Combine salt, iv, authTag, and encrypted data
    const result = Buffer.concat([salt, iv, authTag, encrypted]);

    // Return as hex string
    return result.toString('hex');
  }

  /**
   * Decrypt a token that was encrypted with encryptToken
   */
  static decryptToken(encryptedToken: string, encryptionKey: string): string {
    try {
      // Convert from hex string to buffer
      const data = Buffer.from(encryptedToken, 'hex');

      // Extract components
      const salt = data.subarray(0, SALT_LENGTH);
      const iv = data.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
      const authTag = data.subarray(
        SALT_LENGTH + IV_LENGTH,
        SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH
      );
      const encrypted = data.subarray(SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH);

      // Derive key from encryption key + salt
      const key = this.getKey(encryptionKey, salt);

      // Create decipher
      const decipher = createDecipheriv(ALGORITHM, key, iv);
      decipher.setAuthTag(authTag);

      // Decrypt the token
      const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
      ]);

      return decrypted.toString('utf8');
    } catch (error) {
      throw new Error('Failed to decrypt token: Invalid encryption key or corrupted data');
    }
  }

  /**
   * Generate a secure random encryption key
   * Returns a 64-character hex string (32 bytes)
   */
  static generateEncryptionKey(): string {
    return randomBytes(32).toString('hex');
  }
}
