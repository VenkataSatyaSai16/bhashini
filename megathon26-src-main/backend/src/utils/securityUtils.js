import crypto from 'crypto';

const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET || 'drishti_secure_system_secret_key_2026_megathon';

/**
 * Checks whether an outbound URL is safe to fetch (Prevents SSRF attacks)
 */
export function isUrlSafe(targetUrl) {
  if (!targetUrl || typeof targetUrl !== 'string') return false;

  try {
    const parsed = new URL(targetUrl);
    
    // Only allow http: and https:
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }

    const hostname = parsed.hostname.toLowerCase();

    // Block loopback, local, and cloud metadata hostnames/IPs
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '::1' ||
      hostname.endsWith('.local') ||
      hostname === '169.254.169.254' // AWS / GCP instance metadata
    ) {
      return false;
    }

    // Block private IPv4 ranges (10.x.x.x, 172.16-31.x.x, 192.168.x.x)
    const ipMatch = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipMatch) {
      const p1 = parseInt(ipMatch[1], 10);
      const p2 = parseInt(ipMatch[2], 10);

      if (p1 === 10) return false;
      if (p1 === 172 && p2 >= 16 && p2 <= 31) return false;
      if (p1 === 192 && p2 === 168) return false;
      if (p1 === 127) return false;
    }

    return true;
  } catch (err) {
    return false;
  }
}

/**
 * Sanitizes untrusted text (OCR, Web scrape, User input) to prevent prompt injection hijacking
 */
export function sanitizeUntrustedInput(rawText = '') {
  if (typeof rawText !== 'string') return '';
  
  // Neutralize common prompt injection system boundary overrides
  return rawText
    .replace(/System Instruction:/gi, 'User Text:')
    .replace(/Ignore previous instructions/gi, '[neutralized phrase]')
    .replace(/You are now/gi, '[neutralized phrase]')
    .replace(/\[SYSTEM_MESSAGE\]/gi, '[USER_TEXT]')
    .replace(/\[USER MEMORIES\]/gi, '[DATA_CONTENT]')
    .trim();
}

/**
 * Generates a SHA-256 hash for transaction payload matching
 */
export function hashTransactionDetails(detailsObj = {}) {
  const serialized = JSON.stringify(detailsObj, Object.keys(detailsObj).sort());
  return crypto.createHmac('sha256', JWT_SECRET).update(serialized).digest('hex');
}

/**
 * Generates a server-signed, single-use transaction confirmation token valid for 5 minutes
 */
export function generateConfirmationToken({ userId, action, details }) {
  const timestamp = Date.now();
  const expiresAt = timestamp + (5 * 60 * 1000); // 5 minutes
  const detailsHash = hashTransactionDetails(details);
  const nonce = crypto.randomBytes(8).toString('hex');

  const payloadStr = `${userId}:${action}:${detailsHash}:${expiresAt}:${nonce}`;
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(payloadStr).digest('hex');

  return `cnf_${expiresAt}_${signature}_${nonce}`;
}

/**
 * Verifies a server-signed confirmation token
 */
export function verifyConfirmationToken(token, { userId, action, details }) {
  if (!token || typeof token !== 'string' || !token.startsWith('cnf_')) {
    return { valid: false, reason: 'INVALID_TOKEN_FORMAT' };
  }

  const parts = token.split('_');
  if (parts.length !== 4) {
    return { valid: false, reason: 'MALFORMED_TOKEN' };
  }

  const [, expiresAtStr, signature, nonce] = parts;
  const expiresAt = parseInt(expiresAtStr, 10);

  if (isNaN(expiresAt) || Date.now() > expiresAt) {
    return { valid: false, reason: 'TOKEN_EXPIRED' };
  }

  const detailsHash = hashTransactionDetails(details);
  const payloadStr = `${userId}:${action}:${detailsHash}:${expiresAt}:${nonce}`;
  const expectedSignature = crypto.createHmac('sha256', JWT_SECRET).update(payloadStr).digest('hex');

  if (crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
    return { valid: true };
  }

  return { valid: false, reason: 'SIGNATURE_MISMATCH_OR_PAYLOAD_ALTERED' };
}

