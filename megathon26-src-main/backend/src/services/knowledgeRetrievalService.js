import { knowledgeRepository } from '../repositories/knowledgeRepository.js';

export class KnowledgeRetrievalService {
  constructor(repository = knowledgeRepository) {
    this.repo = repository;
  }

  /**
   * Efficient Evidence Retrieval with Filtering and Deduplication
   */
  async retrieveEvidence({
    queryText,
    scenario,
    sourceType,
    documentId,
    userId,
    recencyDays,
    limit = 5
  }) {
    // 1. Fetch pre-filtered and ranked candidate records
    const candidateRecords = await this.repo.query({
      scenario,
      sourceType,
      documentId,
      userId,
      recencyDays,
      queryText,
      limit: limit * 2 // Fetch extra candidates for deduplication pass
    });

    // 2. Deduplicate returned passages (remove identical or redundant excerpts)
    const seenContentHashes = new Set();
    const deduplicatedResults = [];

    for (const record of candidateRecords) {
      if (seenContentHashes.has(record.contentHash)) {
        continue; // Skip duplicate passage
      }
      seenContentHashes.add(record.contentHash);
      deduplicatedResults.push(record);

      if (deduplicatedResults.length >= limit) {
        break;
      }
    }

    return deduplicatedResults;
  }
}

export const knowledgeRetrievalService = new KnowledgeRetrievalService();

