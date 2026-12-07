import crypto from 'crypto';

/**
 * Normalizes text for stable hashing and deduplication checks
 */
export function normalizeText(text = '') {
  if (typeof text !== 'string') return '';
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[\r\n]+/g, ' ');
}

/**
 * Computes deterministic SHA-256 hash of a string, Buffer, or JSON object
 */
export function computeContentHash(input) {
  const hash = crypto.createHash('sha256');

  if (Buffer.isBuffer(input)) {
    hash.update(input);
  } else if (typeof input === 'object' && input !== null) {
    // Sort object keys recursively for stable hashing
    const canonicalString = JSON.stringify(input, Object.keys(input).sort());
    hash.update(canonicalString);
  } else {
    hash.update(normalizeText(String(input || '')));
  }

  return hash.digest('hex');
}

