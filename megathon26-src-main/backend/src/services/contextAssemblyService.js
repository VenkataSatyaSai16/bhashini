import { knowledgeRetrievalService } from './knowledgeRetrievalService.js';
import { userPreferenceService } from './userPreferenceService.js';

export class ContextAssemblyService {
  constructor({
    retrievalService = knowledgeRetrievalService,
    prefService = userPreferenceService,
    maxRecentMessages = 6,
    maxEvidenceRecords = 5,
    tokenBudget = 4000,
    reservedSystemTokens = 300,
    reservedResponseTokens = 500
  } = {}) {
    this.retrievalService = retrievalService;
    this.prefService = prefService;
    this.maxRecentMessages = maxRecentMessages;
    this.maxEvidenceRecords = maxEvidenceRecords;
    this.tokenBudget = tokenBudget;
    this.reservedSystemTokens = reservedSystemTokens;
    this.reservedResponseTokens = reservedResponseTokens;
  }

  /**
   * Conservative Token Count Estimation (4 chars per token + safe margin)
   */
  estimateTokenCount(text = '') {
    if (!text) return 0;
    const charCount = typeof text === 'string' ? text.length : JSON.stringify(text).length;
    // Conservative estimation: ~3.5 chars per token + 10% safety margin
    return Math.ceil((charCount / 3.5) * 1.1);
  }

  /**
   * Assemble Bounded AI Prompt Context
   */
  async assembleContext({
    systemInstruction = 'You are Drishti AI, a multilingual accessibility assistant.',
    userQuery = '',
    conversationHistory = [],
    scenario = 'general',
    userId = null,
    documentId = null,
    explicitEvidence = null
  }) {
    // 1. Prune conversation history to last N messages (default 6)
    const recentHistory = (conversationHistory || []).slice(-this.maxRecentMessages);

    // 2. Fetch consented user preferences (if userId provided and consent given)
    let userPreferences = null;
    if (userId) {
      userPreferences = await this.prefService.getPreferences(userId);
    }

    // 3. Retrieve relevant evidence (up to maxEvidenceRecords, default 5)
    let evidence = explicitEvidence;
    if (!evidence) {
      evidence = await this.retrievalService.retrieveEvidence({
        queryText: userQuery,
        scenario,
        documentId,
        userId,
        limit: this.maxEvidenceRecords
      });
    } else {
      evidence = evidence.slice(0, this.maxEvidenceRecords);
    }

    // Available budget for dynamic content (history + evidence + query + preferences)
    const dynamicBudget = this.tokenBudget - this.reservedSystemTokens - this.reservedResponseTokens;

    // Estimate core baseline tokens (system instructions + user query + preferences)
    const systemTokens = this.estimateTokenCount(systemInstruction);
    const queryTokens = this.estimateTokenCount(userQuery);
    const prefTokens = userPreferences ? this.estimateTokenCount(JSON.stringify(userPreferences.preferences)) : 0;
    const historyTokens = this.estimateTokenCount(JSON.stringify(recentHistory));

    let availableForEvidence = dynamicBudget - (systemTokens + queryTokens + prefTokens + historyTokens);

    // 4. Enforce Context Budget: Remove low-relevance evidence first if over budget
    const activeEvidence = [];
    let omittedEvidenceCount = 0;
    let evidenceTokensUsed = 0;

    for (const item of evidence) {
      const itemText = typeof item.content === 'string' ? item.content : JSON.stringify(item.content);
      const itemTokens = this.estimateTokenCount(itemText);

      if (evidenceTokensUsed + itemTokens <= availableForEvidence) {
        activeEvidence.push(item);
        evidenceTokensUsed += itemTokens;
      } else {
        omittedEvidenceCount++;
      }
    }

    // Total tokens estimate
    const totalEstimatedTokens = systemTokens + queryTokens + prefTokens + historyTokens + evidenceTokensUsed + this.reservedResponseTokens;
    const isBudgetExceeded = totalEstimatedTokens > this.tokenBudget;
    const wasTrimmed = omittedEvidenceCount > 0;

    // Construct final assembled prompt payload
    const assembledPrompt = {
      systemInstruction,
      userQuery,
      recentHistory,
      userPreferences: userPreferences?.preferences || null,
      evidence: activeEvidence.map(e => ({
        id: e.id,
        identityKey: e.identityKey,
        content: e.content,
        metadata: e.metadata
      })),
      contextMetadata: {
        scenario,
        userId: userId || 'anonymous',
        historyLength: recentHistory.length,
        evidenceRetrievedCount: evidence.length,
        evidenceIncludedCount: activeEvidence.length,
        omittedEvidenceCount,
        wasTrimmed,
        estimatedTokens: {
          systemTokens,
          queryTokens,
          prefTokens,
          historyTokens,
          evidenceTokens: evidenceTokensUsed,
          reservedResponseTokens: this.reservedResponseTokens,
          totalEstimatedTokens
        },
        tokenBudget: this.tokenBudget,
        isWithinBudget: !isBudgetExceeded,
        notice: wasTrimmed 
          ? `Context budget reached (${this.tokenBudget} tokens max). ${omittedEvidenceCount} lower-relevance evidence records were omitted from prompt assembly.`
          : 'Context assembly within budget.'
      }
    };

    return assembledPrompt;
  }
}

export const contextAssemblyService = new ContextAssemblyService();

