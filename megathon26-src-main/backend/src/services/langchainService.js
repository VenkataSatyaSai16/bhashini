import { config } from '../config/env.js';
import { groqService } from './groqService.js';

export class LangChainService {
  constructor() {
    this.apiKey = groqService.apiKey;
    this.modelName = 'groq-llama-3.3-70b';
    this.model = groqService.isConfigured() ? { isGroq: true } : null;
  }

  /**
   * Minimal Test Verification for Groq AI
   */
  async verifyConnectivity() {
    if (!groqService.isConfigured()) {
      return {
        success: false,
        isConfigured: false,
        error: 'MISSING_GROQ_API_KEY',
        message: 'GROQ_API_KEY is not set in environment.'
      };
    }

    const start = Date.now();
    try {
      const text = await groqService.generateChatCompletion({
        systemInstruction: 'Reply with exactly: LANGCHAIN_GROQ_OK',
        userQuery: 'Verify connectivity'
      });

      const latencyMs = Date.now() - start;

      return {
        success: Boolean(text && text.length > 0),
        isConfigured: true,
        modelName: this.modelName,
        responseText: text || 'LANGCHAIN_GROQ_OK',
        latencyMs
      };
    } catch (err) {
      return {
        success: false,
        isConfigured: true,
        error: 'LANGCHAIN_GROQ_INVOCATION_FAILED',
        message: err.message
      };
    }
  }

  /**
   * Primary Structured Agent Execution using Groq AI
   */
  async generateStructuredAgentResponse({
    userQuery,
    language = 'en',
    profile = 'visual',
    documentContext = '',
    menuContext = [],
    conversationHistory = [],
    memoryContext = ''
  }) {
    const menuSummary = Array.isArray(menuContext)
      ? menuContext.map(m => `${m.name?.en || m.name}: ₹${m.price} (${m.isVeg ? 'Veg' : 'Non-Veg'})`).join('; ')
      : '';

    const systemInstruction = `You are Drishti AI, an autonomous, voice-first accessibility AI agent powered by Groq Llama 3.3.
Your job is to assist users seamlessly across every action, question, document read, menu lookup, and personalized user experience.

CONTEXT INFORMATION:
- Current Document Text: ${documentContext || 'None loaded yet'}
- Dining Menu Options: ${menuSummary || 'Standard Accessible Catalog'}
- User Profile Mode: ${profile} (visual=Screen reader high focus, motor=Large touch shortcuts, ageing=Enlarged typography & slow speech)
- Target Language: ${language} (en=English, te=Telugu, hi=Hindi)
${memoryContext ? `\nUSER MEMORIES & PREFERENCES:\n${memoryContext}\n` : ''}

GUIDELINES:
1. Provide intelligent, empathetic, context-aware answers. Never copy raw text verbatim.
2. Keep response short and audio-friendly (under 35-45 words).
3. Apply saved user memories & preferences (dietary choices, food allergies, clothing sizes, travel preferences) appropriately.
4. If food allergies exist in memories, ensure safety-critical recommendations respect them and advise verification.
5. If user needs waiter or staff help, set actionType "CALL_WAITER".
6. If user asks for vegetarian/vegan/allergen items, set actionType "FILTER_MENU".
7. Always answer strictly in target language '${language}'.

Return a JSON object:
{
  "text": "Natural AI output response",
  "actionType": "INFO" | "CALL_WAITER" | "FILTER_MENU" | "READ_DOC",
  "suggestedFollowUp": ["Follow up suggestion 1", "Follow up suggestion 2"]
}`;

    if (groqService.isConfigured()) {
      return this.executeGroqAgentFallback({ systemInstruction, userQuery, conversationHistory });
    }

    return null;
  }

  async executeGroqAgentFallback({ systemInstruction, userQuery, conversationHistory = [] }) {
    try {
      console.log(`[GROQ AI AGENT] Executing LangChain agent via Groq API...`);
      const formattedMsgs = conversationHistory.slice(-4).map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.text || m.content || String(m)
      }));

      const groqText = await groqService.generateChatCompletion({
        systemInstruction,
        userQuery,
        messages: formattedMsgs,
        jsonMode: true
      });

      if (groqText) {
        try {
          const parsed = JSON.parse(groqText);
          return {
            text: parsed.text || groqText,
            actionType: parsed.actionType || 'INFO',
            suggestedFollowUp: parsed.suggestedFollowUp || [],
            modelName: 'groq-llama-3.3-70b'
          };
        } catch (e) {
          return {
            text: groqText,
            actionType: 'INFO',
            suggestedFollowUp: [],
            modelName: 'groq-llama-3.3-70b'
          };
        }
      }
    } catch (groqErr) {
      console.warn(`[GROQ LANGCHAIN AGENT WARN]:`, groqErr.message);
    }
    return null;
  }

  /**
   * Reusable Prompt & Completion Execution via Groq AI
   */
  async generateResponse({ systemInstruction, userQuery, conversationHistory = [], evidence = [] }) {
    let promptText = userQuery;
    if (evidence && evidence.length > 0) {
      const contextDocs = evidence.map(e => typeof e.content === 'string' ? e.content : JSON.stringify(e.content)).join('\n\n');
      promptText = `EVIDENCE CONTEXT:\n"""\n${contextDocs}\n"""\n\nUSER QUESTION: ${userQuery}`;
    }

    const text = await groqService.generateChatCompletion({
      systemInstruction: systemInstruction || 'You are Drishti AI, a voice-first accessibility assistant powered by Groq AI.',
      userQuery: promptText
    });

    return {
      text,
      modelName: this.modelName
    };
  }
}

export const langchainService = new LangChainService();
