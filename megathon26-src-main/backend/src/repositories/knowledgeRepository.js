import { computeContentHash } from '../services/cryptoUtils.js';

export class IKnowledgeRepository {
  async upsert(record) { throw new Error("Method 'upsert' must be implemented"); }
  async findByIdentity(sourceType, identityKey) { throw new Error("Method 'findByIdentity' must be implemented"); }
  async findByContentHash(contentHash) { throw new Error("Method 'findByContentHash' must be implemented"); }
  async query(filter) { throw new Error("Method 'query' must be implemented"); }
  async clear() { throw new Error("Method 'clear' must be implemented"); }
}

export class InMemoryKnowledgeRepository extends IKnowledgeRepository {
  constructor() {
    super();
    this.records = new Map(); // recordId -> Record
    this.identityIndex = new Map(); // "sourceType:identityKey" -> recordId
    this.contentHashIndex = new Map(); // contentHash -> recordId
  }

  async findByIdentity(sourceType, identityKey) {
    const key = `${sourceType}:${identityKey}`;
    const recordId = this.identityIndex.get(key);
    return recordId ? this.records.get(recordId) : null;
  }

  async findByContentHash(contentHash) {
    const recordId = this.contentHashIndex.get(contentHash);
    return recordId ? this.records.get(recordId) : null;
  }

  async upsert({
    id,
    sourceType,
    identityKey,
    contentHash,
    content,
    metadata = {},
    embedding = null
  }) {
    const now = new Date().toISOString();
    const compositeKey = `${sourceType}:${identityKey}`;
    const existingId = this.identityIndex.get(compositeKey);

    if (existingId) {
      const existingRecord = this.records.get(existingId);
      // Check if content hash changed
      if (existingRecord.contentHash === contentHash) {
        return {
          status: 'SKIPPED_DUPLICATE',
          record: existingRecord,
          embeddingRecomputed: false
        };
      }

      // Content changed -> Update record
      const shouldRecomputeEmbedding = Boolean(
        embedding !== null || existingRecord.embeddingModel !== metadata.embeddingModel
      );

      const updatedRecord = {
        ...existingRecord,
        content,
        contentHash,
        metadata: { ...existingRecord.metadata, ...metadata },
        embedding: embedding !== null ? embedding : existingRecord.embedding,
        updatedAt: now
      };

      this.records.set(existingId, updatedRecord);
      this.contentHashIndex.set(contentHash, existingId);

      return {
        status: 'UPDATED',
        record: updatedRecord,
        embeddingRecomputed: shouldRecomputeEmbedding
      };
    }

    // Genuinely new record
    const recordId = id || `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newRecord = {
      id: recordId,
      sourceType,
      identityKey,
      contentHash,
      content,
      metadata,
      embedding: embedding || null,
      createdAt: now,
      updatedAt: now
    };

    this.records.set(recordId, newRecord);
    this.identityIndex.set(compositeKey, recordId);
    this.contentHashIndex.set(contentHash, recordId);

    return {
      status: 'INSERTED',
      record: newRecord,
      embeddingRecomputed: Boolean(embedding)
    };
  }

  async query({ scenario, sourceType, documentId, recencyDays, userId, queryText, limit = 5 }) {
    let results = Array.from(this.records.values());

    // Scenario filter
    if (scenario) {
      results = results.filter(r => !r.metadata.scenario || r.metadata.scenario === scenario);
    }

    // Source type filter
    if (sourceType) {
      results = results.filter(r => r.sourceType === sourceType);
    }

    // Document ID filter
    if (documentId) {
      results = results.filter(r => r.metadata.documentId === documentId);
    }

    // User permissions filter (prevent cross-user data leaks)
    if (userId) {
      results = results.filter(r => !r.metadata.userId || r.metadata.userId === userId);
    }

    // Recency filter
    if (recencyDays) {
      const cutoff = new Date(Date.now() - recencyDays * 24 * 60 * 60 * 1000);
      results = results.filter(r => new Date(r.createdAt) >= cutoff);
    }

    // Relevance scoring
    if (queryText && queryText.trim()) {
      const q = queryText.toLowerCase();
      results = results.map(r => {
        const textContent = typeof r.content === 'string' ? r.content.toLowerCase() : JSON.stringify(r.content).toLowerCase();
        let score = 0;
        
        // Exact term matches
        const terms = q.split(' ').filter(Boolean);
        terms.forEach(term => {
          if (textContent.includes(term)) score += 10;
        });

        if (textContent.includes(q)) score += 50;

        return { ...r, score };
      }).filter(r => r.score > 0).sort((a, b) => b.score - a.score);
    }

    return results.slice(0, limit);
  }

  async clear() {
    this.records.clear();
    this.identityIndex.clear();
    this.contentHashIndex.clear();
  }
}

export const knowledgeRepository = new InMemoryKnowledgeRepository();

