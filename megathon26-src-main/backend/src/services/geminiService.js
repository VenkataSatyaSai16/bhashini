import { config } from '../config/env.js';
import { groqService } from './groqService.js';

export class GeminiService {
  constructor() {
    this.apiKey = groqService.apiKey;
    this.modelName = 'groq-llama-3.3-70b';
  }

  /**
   * Intelligent Multilingual Question Answering on Extracted Document Text & General Knowledge via Groq AI
   */
  async answerQuestion({ question, documentText = '', language = 'en', profile = 'visual', conversationHistory = [] }) {
    if (!question || !question.trim()) {
      const err = new Error("Question parameter is required");
      err.status = 400;
      throw err;
    }

    const systemInstruction = `You are Drishti AI, an advanced, empathetic, multilingual voice-first accessibility AI assistant powered by Groq Llama 3.3.
Your goal is to provide intelligent, helpful, synthesized answers to the user's questions.

INSTRUCTIONS:
1. Provide intelligent, natural, synthesized answers. Do NOT just copy raw text snippets or repeat exact lines verbatim unless directly quoting.
2. If the user asks about the document or menu provided in DOCUMENT CONTEXT:
   - Synthesize a clear, helpful answer from the document text.
   - Include matching excerpts in 'evidence': [{"text": "relevant excerpt"}].
3. If the user asks an OCR question (e.g. "what does this image say?", "what does the document say?") but NO document text is loaded or it is empty:
   - Set 'notFound': true.
   - Explicitly inform the user in 'answer' that no document or image text has been scanned or loaded yet, and suggest opening the camera or uploading an image.
4. If the question is a general question (e.g. "What is artificial intelligence?", "Explain photosynthesis simply.", general science, history, or conversation):
   - Answer directly and helpfully using your general AI knowledge.
   - Do NOT restrict your answer to the document or refuse to answer general questions.
5. Keep answers short, direct, and conversational (under 40-50 words) suitable for audio text-to-speech output.
6. Adapt tone for profile '${profile}':
   - 'visual': clear, audio-friendly, structured.
   - 'motor': concise, direct, low effort.
   - 'ageing': simple, friendly, no jargon.
7. Respond strictly in language '${language}' (English for 'en', Telugu for 'te', Hindi for 'hi').
8. Return a valid JSON object:
{
  "answer": "Intelligent, synthesized AI answer text",
  "evidence": [
    { "text": "Relevant fact or excerpt from document" }
  ],
  "notFound": false,
  "suggestedFollowUps": ["Short follow-up 1", "Short follow-up 2"]
}`;

    // 1. Primary AI Engine via Groq AI (Llama 3.3)
    if (groqService.isConfigured()) {
      try {
        console.log(`[GROQ AI PRIMARY] Executing document/general question answering via Groq API...`);
        const userPrompt = `DOCUMENT CONTEXT:\n"""\n${documentText || 'No document text uploaded yet.'}\n"""\n\nUSER QUESTION: ${question}`;
        const groqText = await groqService.generateChatCompletion({
          systemInstruction,
          userQuery: userPrompt,
          jsonMode: true
        });

        if (groqText) {
          try {
            const parsed = JSON.parse(groqText);
            return {
              success: true,
              isRealAI: true,
              provider: 'Groq AI (Llama 3.3)',
              data: {
                answer: parsed.answer || groqText,
                evidence: parsed.evidence || [],
                notFound: Boolean(parsed.notFound),
                suggestedFollowUps: parsed.suggestedFollowUps || []
              }
            };
          } catch (jsonErr) {
            return {
              success: true,
              isRealAI: true,
              provider: 'Groq AI (Llama 3.3)',
              data: {
                answer: groqText,
                evidence: [{ text: "Extracted document context" }],
                notFound: false,
                suggestedFollowUps: []
              }
            };
          }
        }
      } catch (groqErr) {
        console.warn(`[GROQ AI PRIMARY WARN]:`, groqErr.message);
      }
    }

    // Dynamic Grounded Offline Fallback
    console.log(`[GROQ FALLBACK] Using dynamic fallback reasoning engine for query: "${question}"`);
    const q = question.toLowerCase().trim();

    let answerText = "";
    let evidenceList = [];
    let notFound = false;

    const isOcrQuery = (
      q.includes('image') ||
      q.includes('scanned') ||
      q.includes('document') ||
      q.includes('this say') ||
      q.includes('what is written') ||
      q.includes('in the photo')
    );

    const isGeneralQuery = (
      q.includes('artificial intelligence') ||
      q.includes('what is ai') ||
      q.includes('photosynthesis') ||
      q.includes('albert einstein') ||
      q.includes('why is the sky blue')
    );

    if (isGeneralQuery) {
      if (q.includes('artificial intelligence') || q.includes('what is ai')) {
        answerText = "Artificial intelligence (AI) is the simulation of human intelligence by machines, enabling them to learn, reason, perceive, and solve complex problems.";
      } else if (q.includes('photosynthesis')) {
        answerText = "Photosynthesis is the biological process by which green plants use sunlight, water, and carbon dioxide to produce oxygen and chemical energy in the form of sugar.";
      } else if (q.includes('albert einstein')) {
        answerText = "Albert Einstein was a renowned theoretical physicist best known for developing the theory of relativity.";
      } else if (q.includes('why is the sky blue')) {
        answerText = "The sky is blue because Earth's atmosphere scatters sunlight in all directions, and blue light is scattered more than other colors due to its shorter wavelength.";
      }
      evidenceList = [];
      notFound = false;
    } else if (!documentText || !documentText.trim()) {
      if (isOcrQuery) {
        answerText = language === 'te'
          ? "ప్రస్తుతం ఏ పత్రం లేదా చిత్రం స్కాన్ చేయబడలేదు. దయచేసి 'ఓపెన్ కెమెరా' చెప్పండి లేదా చిత్రాన్ని అప్‌లోడ్ చేయండి."
          : language === 'hi'
          ? "वर्तमान में कोई दस्तावेज़ या छवि स्कैन नहीं की गई है। कृपया 'कैमरा खोलें' कहें या छवि अपलोड करें।"
          : "No scanned document or image text is currently loaded. You can say 'Open camera' or upload an image to scan text.";
        notFound = true;
      } else {
        answerText = language === 'te' 
          ? "నేను మీ దృష్టి AI సహాయకుడిని. దయచేసి ఒక పత్రాన్ని లేదా మెనూని అప్‌లోడ్ చేయండి లేదా సాధారణ ప్రశ్నలడగండి." 
          : language === 'hi' 
          ? "मैं आपका दृष्टि AI सहायक हूं। कृपया एक दस्तावेज़ या मेनू अपलोड करें या कोई भी सामान्य प्रश्न पूछें।" 
          : "I am your Drishti AI Assistant. You can ask general knowledge questions, scan documents with the camera, or ask about menus.";
        notFound = false;
      }
    } else {
      // Document text is present
      const lines = documentText.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 2);
      const stopWords = new Set(['what', 'is', 'are', 'the', 'a', 'an', 'in', 'on', 'of', 'for', 'to', 'with', 'and', 'or', 'this', 'that', 'there', 'which', 'how', 'many', 'can', 'you', 'give', 'me', 'show', 'find', 'list', 'any', 'some', 'about']);
      const qWords = q.split(/\s+/).map(w => w.replace(/[^a-z0-9]/g, '')).filter(w => w.length > 2 && !stopWords.has(w));

      const matchedLines = lines.filter(line => {
        const lineLower = line.toLowerCase();
        return qWords.some(word => lineLower.includes(word));
      });

      if (matchedLines.length > 0) {
        const topMatches = matchedLines.slice(0, 4);
        evidenceList = topMatches.map(m => ({ text: m }));
        const summarized = topMatches.join('. ');

        answerText = language === 'te'
          ? `మీ పత్రం ఆధారంగా: ${summarized}`
          : language === 'hi'
          ? `आपके दस्तावेज़ के आधार पर: ${summarized}`
          : `Based on your document: ${summarized}`;
      } else {
        const firstLines = lines.slice(0, 3);
        evidenceList = firstLines.map(m => ({ text: m }));
        const summarized = firstLines.join('. ');

        answerText = language === 'te'
          ? `పత్రం సారాంశం: ${summarized}`
          : language === 'hi'
          ? `दस्तावेज़ का सार: ${summarized}`
          : `Document Summary: ${summarized}`;
      }
    }

    return {
      success: true,
      isRealAI: false,
      data: {
        answer: answerText,
        evidence: evidenceList,
        notFound,
        suggestedFollowUps: notFound ? ["Open camera", "Upload document image"] : ["Check allergen warnings", "Compare prices", "Read document summary"]
      }
    };
  }

  /**
   * Conversational Voice Assistant LLM Response Generation via Groq AI
   */
  async generateVoiceAssistantReply({ userQuery, language = 'en', profile = 'visual', menuContext = [], documentContext = '', memoryContext = '' }) {
    if (groqService.isConfigured()) {
      try {
        console.log(`[GROQ AI PRIMARY] Invoking Groq AI for voice assistant response...`);
        const menuSummary = Array.isArray(menuContext)
          ? menuContext.map(m => `${m.name?.en || m.name}: ₹${m.price} (${m.isVeg ? 'Veg' : 'Non-Veg'}, spice: ${m.spiceLevel || 1})`).join('; ')
          : '';

        const systemInstruction = `You are Drishti AI, an intelligent multilingual voice accessibility layer and pair assistant powered by Groq Llama 3.3.
You help users interact with web content, menu items, documents, and accessibility options without needing visual inspection or touch input.

Context Information:
- Current Menu Items: ${menuSummary || 'Standard Accessible Dining Catalog'}
- Extracted Document Text: ${documentContext || 'None'}
- User Profile: ${profile}
- Target Language: ${language} (en=English, te=Telugu, hi=Hindi)
${memoryContext ? `\nUser Memories & Preferences:\n${memoryContext}\n` : ''}

Guidelines:
1. Provide intelligent, natural, helpful conversational responses. Use your full reasoning capabilities.
2. Synthesize concepts into clear, easy-to-understand spoken language (30-40 words max).
3. Apply saved user memories & preferences (dietary choices, food allergies, clothing sizes, travel preferences) appropriately.
4. If food allergies exist in memories, ensure safety-critical recommendations respect them and advise verification.
5. If the user asks for a waiter or staff assistance, include actionType 'CALL_WAITER'.
6. If the user asks to filter or find dishes (e.g. vegetarian, spicy, gluten-free), list suitable options and set actionType 'FILTER_MENU'.
7. Always answer strictly in language code '${language}'.

Return a valid JSON object:
{
  "text": "Natural AI response text",
  "actionType": "INFO" | "CALL_WAITER" | "FILTER_MENU" | "EXPLAIN_DISH",
  "suggestedFollowUp": ["Option 1", "Option 2"]
}`;

        const groqText = await groqService.generateChatCompletion({
          systemInstruction,
          userQuery,
          jsonMode: true
        });

        if (groqText) {
          try {
            const parsed = JSON.parse(groqText);
            return {
              text: parsed.text || groqText,
              rawLLMText: `Groq AI (Llama 3.3): ${groqText}`,
              actionType: parsed.actionType || 'INFO',
              suggestedFollowUp: parsed.suggestedFollowUp || []
            };
          } catch (jsonErr) {
            return {
              text: groqText,
              rawLLMText: `Groq AI (Llama 3.3): ${groqText}`,
              actionType: 'INFO',
              suggestedFollowUp: []
            };
          }
        }
      } catch (groqErr) {
        console.warn(`[GROQ VOICE ASSISTANT WARN]:`, groqErr.message);
      }
    }

    return null;
  }
}

export const geminiService = new GeminiService();
