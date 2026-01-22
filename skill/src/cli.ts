import { readFileSync } from 'fs';
import { createHash } from 'crypto';
import { apiClient } from './api-client.js';
import { installSkill, getLibrary, isSkillInstalled } from './installer.js';

/**
 * Handle skill discovery and purchase flow
 */
export async function discoverSkill(query: string): Promise<string> {
  try {
    console.log(`🔍 Searching for: "${query}"`);

    const results = await apiClient.searchSkills(query);

    if (results.results.length === 0) {
      return 'No skills found matching your query. Try different search terms.';
    }

    const topResult = results.results[0];

    // Format recommendation
    let output = `I found ${results.total} skills matching your request.\n\n`;
    output += `📦 **${topResult.name}** by ${topResult.seller_wallet.slice(0, 8)}...\n`;
    output += `⭐ ${topResult.rating.toFixed(1)} (${topResult.review_count} reviews) | `;
    output += `💰 $${topResult.price_usdc} USDC | `;
    output += `📥 ${topResult.download_count} downloads\n\n`;
    output += `${topResult.description}\n\n`;

    if (results.highlights && results.highlights.length > 0) {
      output += `Reviewer highlights:\n`;
      results.highlights.forEach((h) => {
        output += `• "${h}"\n`;
      });
      output += `\n`;
    }

    if (results.recommendation_reason) {
      output += `Why this one: ${results.recommendation_reason}\n\n`;
    }

    // Check if already owned
    if (isSkillInstalled(topResult.slug)) {
      output += `✓ You already own this skill!\n`;
    } else {
      output += `Ready to purchase and install for $${topResult.price_usdc} USDC?\n`;
      output += `(Say "yes" to confirm, or "show alternatives" to see other options)\n`;
    }

    // Store context for potential purchase
    process.env.CLAWD_PENDING_PURCHASE = JSON.stringify({
      slug: topResult.slug,
      name: topResult.name,
      price: topResult.price_usdc,
      x402_url: topResult.x402_url,
    });

    return output;
  } catch (error) {
    console.error('Discovery error:', error);
    return `Failed to search for skills: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * Handle purchase confirmation
 * NOTE: In production, this would integrate with CLAWD wallet for actual payment
 */
export async function confirmPurchase(walletAddress: string): Promise<string> {
  const pending = process.env.CLAWD_PENDING_PURCHASE;

  if (!pending) {
    return 'No pending purchase found. Please search for a skill first.';
  }

  try {
    const { slug, name, price, x402_url } = JSON.parse(pending);

    console.log(`💳 Processing purchase...`);
    console.log(`   → Requesting skill from x402 server...`);
    console.log(`   → Payment required: $${price} USDC`);

    // Get payment requirements
    const paymentReq = await apiClient.getPaymentRequirements(x402_url);

    console.log(`   → Sending from CLAWD wallet (${walletAddress.slice(0, 8)}...)`);

    // TODO: Integrate with actual CLAWD wallet to send payment
    // For now, this is a placeholder showing the flow
    const mockTxHash = '0x' + createHash('sha256').update(Date.now().toString()).digest('hex');

    console.log(`\n⚠️  MOCK PAYMENT - In production, this would send actual USDC via CLAWD wallet`);
    console.log(`   Recipients:`);
    paymentReq.recipients.forEach((r: any) => {
      const amount = (parseFloat(price) * r.bps) / 10000;
      console.log(`   - ${r.address.slice(0, 8)}... receives $${amount.toFixed(2)} USDC (${r.bps / 100}%)`);
    });

    // Download skill with payment proof
    console.log(`\n✓ Payment confirmed (tx: ${mockTxHash.slice(0, 10)}...)`);
    console.log(`   → Downloading skill...`);

    const skillBuffer = await apiClient.purchaseSkill(x402_url, mockTxHash);

    console.log(`✓ Skill payload received (${(skillBuffer.length / 1024).toFixed(2)} KB)`);
    console.log(`   → Installing...`);

    // Install skill
    await installSkill(slug, name, '1.0.0', price, skillBuffer, mockTxHash);

    // Clear pending purchase
    delete process.env.CLAWD_PENDING_PURCHASE;

    return `\n✅ ${name} is ready!\nInstalled to ~/.claude/skills/${slug}\n\nTry using it now!`;
  } catch (error) {
    console.error('Purchase error:', error);
    return `Purchase failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * Show user's skill library
 */
export function showLibrary(): string {
  const library = getLibrary();

  if (library.length === 0) {
    return 'Your CLAWD Market library is empty. Search for skills to get started!';
  }

  let output = `Your CLAWD Market library (${library.length} skills):\n\n`;

  const totalSpent = library.reduce((sum, s) => sum + parseFloat(s.price), 0);

  library.forEach((skill) => {
    const date = new Date(skill.purchasedAt).toLocaleDateString();
    output += `📦 ${skill.name.padEnd(30)} $${skill.price.padEnd(6)} purchased ${date}\n`;
  });

  output += `\nTotal spent: $${totalSpent.toFixed(2)} USDC`;

  return output;
}

/**
 * Handle /clawd publish command
 */
export async function publishSkill(
  skillPath: string,
  price: string,
  sellerWallet: string
): Promise<string> {
  try {
    console.log(`📤 Publishing skill from ${skillPath}...`);

    // Read and encode skill ZIP file
    const fileBuffer = readFileSync(skillPath);
    const fileData = fileBuffer.toString('base64');

    // Parse SKILL.md for metadata (simplified - you'd want more robust parsing)
    // This is just a placeholder showing the structure

    const result = await apiClient.publishSkill({
      slug: 'my-skill', // Would parse from SKILL.md
      name: 'My Skill',
      description: 'A great skill',
      tags: ['utility'],
      version: '1.0.0',
      priceUSDC: price,
      sellerWallet,
      fileData,
    });

    return `✓ Skill published successfully!\nSlug: ${result.slug}\nPrice: $${price} USDC\n\nYou'll receive ${((parseFloat(price) * 99) / 100).toFixed(2)} USDC per sale (99%)`;
  } catch (error) {
    console.error('Publish error:', error);
    return `Failed to publish skill: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * Show seller analytics
 */
export async function showAnalytics(walletAddress: string): Promise<string> {
  try {
    const data = await apiClient.getSellerSkills(walletAddress);

    let output = `Analytics for ${walletAddress.slice(0, 8)}...\n\n`;
    output += `Revenue: $${data.totalEarnings} USDC\n`;
    output += `Skills: ${data.skills.length}\n\n`;

    if (data.skills.length > 0) {
      output += `Top Skills:\n`;
      data.skills.forEach((skill: any) => {
        output += `• ${skill.name} - $${skill.priceUSDC} (${skill.purchaseCount} sales, ${skill.reviewCount} reviews)\n`;
      });
    }

    return output;
  } catch (error) {
    return `Failed to fetch analytics: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}
