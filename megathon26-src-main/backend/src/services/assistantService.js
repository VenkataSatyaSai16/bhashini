import { userMemoryService } from './userMemoryService.js';
import { clarificationService } from './clarificationService.js';
import { groqActionService } from './groqActionService.js';

export class AssistantService {
  detectDomain(query = '') {
    const qLower = query.toLowerCase();
    if (
      qLower.includes('food') ||
      qLower.includes('menu') ||
      qLower.includes('eat') ||
      qLower.includes('restaurant') ||
      qLower.includes('dish') ||
      qLower.includes('allergy') ||
      qLower.includes('veg') ||
      qLower.includes('dinner') ||
      qLower.includes('lunch')
    ) {
      return 'food';
    }
    if (
      qLower.includes('buy') ||
      qLower.includes('shoe') ||
      qLower.includes('size') ||
      qLower.includes('cloth') ||
      qLower.includes('shirt') ||
      qLower.includes('product') ||
      qLower.includes('brand') ||
      qLower.includes('budget') ||
      qLower.includes('shop')
    ) {
      return 'ecommerce';
    }
    if (
      qLower.includes('speech') ||
      qLower.includes('read') ||
      qLower.includes('voice') ||
      qLower.includes('font') ||
      qLower.includes('contrast') ||
      qLower.includes('text') ||
      qLower.includes('setting')
    ) {
      return 'accessibility';
    }
    if (
      qLower.includes('travel') ||
      qLower.includes('trip') ||
      qLower.includes('hotel') ||
      qLower.includes('flight') ||
      qLower.includes('train') ||
      qLower.includes('seat')
    ) {
      return 'travel';
    }
    return 'general';
  }

  async handleExplicitMemorySaveRequest(query, userId, language) {
    const qLower = query.toLowerCase();
    const isSaveCommand =
      qLower.includes('remember') ||
      qLower.includes('save my') ||
      qLower.includes('my size is') ||
      qLower.includes('i am allergic to');

    if (!isSaveCommand) return null;

    let domain = 'general';
    let key = 'user_preference';
    let value = query;

    if (qLower.includes('veg') || qLower.includes('vegetarian')) {
      domain = 'food';
      key = 'dietary_preference';
      value = 'vegetarian';
    } else if (qLower.includes('vegan')) {
      domain = 'food';
      key = 'dietary_preference';
      value = 'vegan';
    } else if (qLower.includes('allergi') || qLower.includes('nut') || qLower.includes('peanut')) {
      domain = 'food';
      key = 'food_allergy';
      value = 'nut_allergy';
    } else if (qLower.includes('shoe') || qLower.includes('size')) {
      domain = 'ecommerce';
      key = 'shoe_size';
      const match = query.match(/(?:uk|us|eu)?\s*\d+(?:\.\d+)?/i);
      value = match ? match[0].toUpperCase() : 'UK 8';
    } else if (qLower.includes('budget')) {
      domain = qLower.includes('travel') ? 'travel' : 'ecommerce';
      key = 'budget_range';
      const match = query.match(/(?:rs|usd|\$)?\s*\d+(?:,\d+)?/i);
      value = match ? match[0] : 'Rs 3,000';
    }

    const saved = await userMemoryService.saveUserMemory({
      userId,
      domain,
      key,
      value,
      source: 'EXPLICIT_USER',
      provenance: `User explicit voice command: "${query}"`
    });

    const confirmText =
      language === 'en'
        ? `I saved your preference: ${key} = "${typeof value === 'object' ? JSON.stringify(value) : value}".`
        : `Saved preference: ${key}.`;

    return {
      text: confirmText,
      speakableText: confirmText,
      rawLLMText: `Explicit memory saved without external AI: ${domain}.${key}`,
      actionType: 'MEMORY_SAVED',
      actionData: { memory: saved },
      suggestedFollowUp: ['View saved memories in Settings', 'Ask for recommendations']
    };
  }

  async processMessage({ message, language = 'en', profile = 'visual', context = {} }) {
    const query = message.trim();
    const userId = context.userId || 'guest_user';

    const memorySaveRes = await this.handleExplicitMemorySaveRequest(query, userId, language);
    if (memorySaveRes) {
      return memorySaveRes;
    }

    const domain = this.detectDomain(query);
    const memories = await userMemoryService.getRelevantMemories({ userId, domain });
    const memoryContext = userMemoryService.formatMemoriesForAgentContext(memories);

    const qLower = query.toLowerCase();
    const isGeneralOrOcr = !qLower.includes('order') && (
      qLower.includes('what is') ||
      qLower.includes('explain') ||
      qLower.includes('who is') ||
      qLower.includes('why is') ||
      qLower.includes('how does') ||
      qLower.includes('camera') ||
      qLower.includes('image') ||
      qLower.includes('scanned') ||
      qLower.includes('document')
    );

    if (!isGeneralOrOcr) {
      const clarificationCheck = clarificationService.evaluateMissingFields({
        userQuery: query,
        domain,
        context,
        memories
      });

      if (clarificationCheck.clarificationRequired) {
        const qText = clarificationCheck.questions[language] || clarificationCheck.questions.en;
        return {
          text: qText,
          speakableText: qText,
          rawLLMText: `Missing decision fields detected: ${clarificationCheck.missingFields.join(', ')}`,
          actionType: 'CLARIFICATION_REQUIRED',
          actionData: { missingFields: clarificationCheck.missingFields, domain },
          suggestedFollowUp: clarificationCheck.suggestedFollowUp
        };
      }
    }

    try {
      const interpretedAction = await groqActionService.interpret({
        query,
        language,
        profile,
        context,
        memories,
        memoryContext
      });

      return await groqActionService.execute({
        action: interpretedAction,
        query,
        language,
        userId,
        memories,
        domain,
        context
      });
    } catch (actionErr) {
      console.warn('[ASSISTANT SERVICE GROQ ACTION WARN]:', actionErr.message);
      return this.buildFallbackResponse({ query, domain, memories });
    }
  }

  buildFallbackResponse({ query, domain, memories }) {
    if (domain === 'ecommerce') {
      const sizeMem = memories.find(m => m.key === 'shoe_size' || m.key === 'clothing_size');
      const budgetMem = memories.find(m => m.key === 'budget_range');
      const sizeText = sizeMem ? `in your size ${sizeMem.value?.val || sizeMem.value?.data || JSON.stringify(sizeMem.value)}` : 'in standard sizing';
      const budgetText = budgetMem ? `under your budget of ${budgetMem.value?.val || budgetMem.value?.data || JSON.stringify(budgetMem.value)}` : 'within budget';
      return {
        text: `Found matching products ${sizeText} ${budgetText}.`,
        speakableText: `Found matching products ${sizeText} ${budgetText}.`,
        rawLLMText: 'Deterministic fallback response',
        actionType: 'ECOMMERCE_RECOMMENDATION',
        actionData: null,
        suggestedFollowUp: []
      };
    }

    return {
      text: `I can help with dining menus, service requests, order drafts, OCR documents, saved preferences, and accessibility settings for: "${query}".`,
      speakableText: `I can help with dining menus, service requests, order drafts, OCR documents, saved preferences, and accessibility settings for: "${query}".`,
      rawLLMText: 'Deterministic fallback response',
      actionType: 'INFO',
      actionData: null,
      suggestedFollowUp: []
    };
  }
}

export const assistantService = new AssistantService();
