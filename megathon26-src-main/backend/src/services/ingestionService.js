import { computeContentHash, normalizeText } from './cryptoUtils.js';
import { knowledgeRepository } from '../repositories/knowledgeRepository.js';

export class IngestionService {
  constructor(repository = knowledgeRepository) {
    this.repo = repository;
    this.metrics = {
      received: 0,
      inserted: 0,
      updated: 0,
      skipped: 0,
      failed: 0
    };
  }

  getMetrics() {
    return { ...this.metrics };
  }

  resetMetrics() {
    this.metrics = {
      received: 0,
      inserted: 0,
      updated: 0,
      skipped: 0,
      failed: 0
    };
  }

  /**
   * Source-Specific Identity Key Generation
   */
  deriveIdentityKey(sourceType, data) {
    switch (sourceType.toLowerCase()) {
      case 'review':
      case 'reviews': {
        const provider = data.provider || 'generic';
        const reviewId = data.reviewId || data.id;
        if (reviewId) {
          return `review_${provider}_${reviewId}`;
        }
        // Fallback: provider + content hash if reviewId missing
        const textHash = computeContentHash(data.content || data.text || '');
        return `review_${provider}_${textHash}`;
      }

      case 'web':
      case 'web_page': {
        const url = (data.url || data.sourceUrl || '').trim().toLowerCase();
        if (url) {
          return `web_${computeContentHash(url)}`;
        }
        return `web_${computeContentHash(data.content || '')}`;
      }

      case 'file':
      case 'files': {
        if (data.fileBuffer) {
          return `file_${computeContentHash(data.fileBuffer)}`;
        }
        return `file_${computeContentHash(data.content || data.fileName || '')}`;
      }

      case 'ocr':
      case 'ocr_content': {
        const docId = data.documentId || 'doc_unknown';
        const textHash = computeContentHash(data.content || data.extractedText || '');
        return `ocr_${docId}_${textHash}`;
      }

      case 'product':
      case 'product_menu':
      case 'menu': {
        const extId = data.externalId || data.productId || data.id;
        if (extId) {
          return `prod_${extId}`;
        }
        const composite = `${data.source || 'catalog'}:${normalizeText(data.name?.en || data.name || '')}`;
        return `prod_${computeContentHash(composite)}`;
      }

      default: {
        const fallback = data.id || data.externalId || computeContentHash(data.content || '');
        return `${sourceType}_${fallback}`;
      }
    }
  }

  /**
   * Ingest a Single Record (Deduplicated & Atomic)
   */
  async ingestRecord({
    sourceType,
    data,
    metadata = {},
    computeEmbedding = false
  }) {
    this.metrics.received++;

    if (!sourceType || !data) {
      this.metrics.failed++;
      return {
        status: 'FAILED',
        error: 'sourceType and data are required parameters for ingestion.'
      };
    }

    try {
      // 1. Normalize fields & calculate content hash
      const rawContent = data.content || data.text || data.extractedText || data;
      const normalizedContent = typeof rawContent === 'string' ? normalizeText(rawContent) : rawContent;
      const contentHash = computeContentHash(data.fileBuffer || normalizedContent);

      // 2. Derive source-specific identity key
      const identityKey = this.deriveIdentityKey(sourceType, data);

      // 3. Compute embedding if explicitly requested (e.g. for new or updated records)
      let embedding = null;
      if (computeEmbedding) {
        // Dummy 8-dimension mock vector for semantic testing
        embedding = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
      }

      // 4. Perform atomic upsert via repository
      const result = await this.repo.upsert({
        sourceType,
        identityKey,
        contentHash,
        content: normalizedContent,
        metadata: {
          ...metadata,
          provider: data.provider,
          reviewId: data.reviewId,
          url: data.url,
          fileName: data.fileName,
          documentId: data.documentId,
          ingestedAt: new Date().toISOString()
        },
        embedding
      });

      // 5. Update metrics
      if (result.status === 'INSERTED') this.metrics.inserted++;
      else if (result.status === 'UPDATED') this.metrics.updated++;
      else if (result.status === 'SKIPPED_DUPLICATE') this.metrics.skipped++;

      return {
        status: result.status,
        recordId: result.record.id,
        identityKey,
        contentHash,
        embeddingRecomputed: result.embeddingRecomputed,
        record: result.record
      };

    } catch (err) {
      this.metrics.failed++;
      return {
        status: 'FAILED',
        error: err.message
      };
    }
  }

  /**
   * Batch Ingestion Pipeline
   */
  async ingestBatch(records = []) {
    const results = [];
    for (const item of records) {
      const res = await this.ingestRecord(item);
      results.push(res);
    }
    return {
      results,
      metrics: this.getMetrics()
    };
  }
}

export const ingestionService = new IngestionService();

