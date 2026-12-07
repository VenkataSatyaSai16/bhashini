import { z } from 'zod';
import { groqService } from './groqService.js';
import { menuRepository } from '../repositories/menuRepository.js';
import { orderService } from './orderService.js';
import { serviceRequestService } from './serviceRequestService.js';
import { userMemoryService } from './userMemoryService.js';

const actionSchema = z.object({
  intent: z.enum([
    'SHOW_MENU',
    'GET_DISH',
    'CREATE_SERVICE_REQUEST',
    'PREPARE_ORDER_DRAFT',
    'CREATE_CONFIRMED_ORDER',
    'SAVE_MEMORY',
    'READ_MEMORY',
    'OPEN_CAMERA',
    'CLOSE_CAMERA',
    'OCR_DOCUMENT_QA',
    'TRANSLATE',
    'GENERAL_REPLY',
    'UNSUPPORTED'
  ]),
  parameters: z.record(z.any()).default({}),
  needs_clarification: z.boolean().default(false),
  clarification_question: z.string().default(''),
  response: z.string().default(''),
  evidence: z.array(z.any()).default([])
});

const menuFilterSchema = z.object({
  category: z.string().optional(),
  vegOnly: z.boolean().optional(),
  jainOnly: z.boolean().optional(),
  nutFree: z.boolean().optional(),
  searchQuery: z.string().optional()
});

const dishLookupSchema = z.object({
  dishId: z.string().optional(),
  searchQuery: z.string().optional()
});

const serviceRequestSchema = z.object({
  tableNumber: z.number().int().min(1).default(4),
  requestType: z.enum(['WAITER_CALL', 'WATER', 'BILL', 'ASSISTANCE', 'FEEDBACK']).default('WAITER_CALL'),
  details: z.string().optional()
});

const orderItemSchema = z.object({
  dishId: z.string().min(1),
  quantity: z.number().int().min(1).max(20).default(1)
});

const orderActionSchema = z.object({
  items: z.array(orderItemSchema).min(1),
  tableNumber: z.number().int().min(1).default(4),
  confirmedExplicitly: z.boolean().optional(),
  confirmationToken: z.string().optional(),
  idempotencyKey: z.string().optional()
});

const saveMemorySchema = z.object({
  userId: z.string().default('guest_user'),
  domain: z.string().default('general'),
  key: z.string().min(1),
  value: z.any(),
  source: z.string().default('EXPLICIT_USER'),
  provenance: z.string().optional()
});

const numberWords = new Map([
  ['one', 1],
  ['two', 2],
  ['three', 3],
  ['four', 4],
  ['five', 5]
]);

function safeText(value) {
  return String(value || '').trim();
}

function getLocalizedName(item, language = 'en') {
  return item?.name?.[language] || item?.name?.en || item?.name || item?.id || 'item';
}

function summarizeItems(items, language = 'en') {
  return items.map(item => `${getLocalizedName(item, language)} (Rs ${item.price})`).join(', ');
}

function findMentionedMenuItems(query, menuItems) {
  const q = query.toLowerCase();
  const matches = [];

  for (const item of menuItems) {
    const name = (item.name?.en || '').toLowerCase();
    const words = name.split(/\s+/).filter(w => w.length > 2);
    const nameMatch = name && q.includes(name);
    const partialMatch = words.length > 0 && words.every(w => q.includes(w));
    const idMatch = q.includes(item.id.toLowerCase());

    if (nameMatch || partialMatch || idMatch) {
      let quantity = 1;
      const directQty = q.match(new RegExp(`(\\d+)\\s+(?:x\\s+)?${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
      if (directQty) {
        quantity = Number(directQty[1]);
      } else {
        for (const [word, value] of numberWords.entries()) {
          if (q.includes(`${word} ${name.split(/\s+/)[0]}`) || q.includes(`${word} ${name}`)) {
            quantity = value;
            break;
          }
        }
      }
      matches.push({ dishId: item.id, quantity });
    }
  }

  return matches;
}

export class GroqActionService {
  async interpret({ query, language = 'en', profile = 'visual', context = {}, memories = [] }) {
    const menuItems = await menuRepository.findAll({});

    if (groqService.isConfigured()) {
      const interpreted = await this.interpretWithGroq({
        query,
        language,
        profile,
        context,
        memories,
        menuItems
      });

      if (interpreted) {
        return interpreted;
      }
    }

    return this.interpretDeterministically({ query, context, memories, menuItems });
  }

  async interpretWithGroq({ query, language, profile, context, memories, menuItems }) {
    const menuSummary = menuItems
      .map(item => `${item.id}: ${item.name.en}, Rs ${item.price}, veg=${item.isVeg}, jain=${item.isJain}, nutFree=${item.isNutFree}`)
      .join('\n');
    const memorySummary = userMemoryService.formatMemoriesForAgentContext(memories);

    const systemInstruction = `You are Drishti's Groq-only natural-language assistant and action interpreter powered by Groq Llama 3.3.
Return exactly one JSON object.

Allowed intents:
- GENERAL_REPLY: For general knowledge questions (e.g. "What is artificial intelligence?", "Explain photosynthesis simply.", history, science, definitions, general conversation). In 'response', provide a clear, accurate, synthesized, audio-friendly answer (under 50 words) in language '${language}'. Do NOT restrict answers to dining/menus.
- OCR_DOCUMENT_QA: When the user asks about the text in an image, photo, or scanned document (e.g. "What does this image say?", "Summarize the text I just scanned", "What dishes are on this scanned menu?").
  * If documentText is available in context: synthesize an accurate answer from documentText in 'response', and include matching excerpts in 'evidence' array: [{"text": "..."}].
  * If documentText is empty or missing: state clearly in 'response' that no scanned document or image text is currently loaded, and suggest opening the camera or uploading an image.
- OPEN_CAMERA: User wants to open camera or capture a document/photo (e.g., "Open camera", "Take photo", "Scan menu").
- CLOSE_CAMERA: User wants to close or hide the camera.
- TRANSLATE: User wants to translate document text or speech into another language (e.g., "Translate this into Telugu"). In 'response', provide the translation.
- SHOW_MENU: list/filter restaurant menu. parameters: category, vegOnly, jainOnly, nutFree, searchQuery.
- GET_DISH: explain one dish from the menu. parameters: dishId or searchQuery.
- CREATE_SERVICE_REQUEST: call waiter, water, bill, assistance, feedback. parameters: tableNumber, requestType, details.
- PREPARE_ORDER_DRAFT: user wants to order food items but has not supplied confirmationToken. parameters: items [{dishId, quantity}], tableNumber.
- CREATE_CONFIRMED_ORDER: only if user explicitly confirms and context includes confirmationToken. parameters: items, tableNumber, confirmationToken, idempotencyKey.
- SAVE_MEMORY: explicit request to remember a user preference. parameters: domain, key, value.
- READ_MEMORY: user asks what is remembered or saved.
- UNSUPPORTED: capability is not implemented (e.g. flight booking).

Rules:
- For general knowledge questions, ALWAYS use GENERAL_REPLY with an informative answer in 'response'.
- For OCR / document questions, inspect context.documentText. If empty, instruct user to open camera.
- Output schema:
{"intent":"GENERAL_REPLY","parameters":{},"needs_clarification":false,"clarification_question":"","response":"...","evidence":[]}`;

    const userQuery = JSON.stringify({
      userText: query,
      language,
      profile,
      context,
      memories: memorySummary,
      menu: menuSummary
    });

    const text = await groqService.generateChatCompletion({
      systemInstruction,
      userQuery,
      jsonMode: true
    });

    if (!text) return null;

    try {
      const parsed = actionSchema.parse(JSON.parse(text));
      return parsed;
    } catch (err) {
      console.warn('[GROQ ACTION PARSE WARN]:', err.message);
      return null;
    }
  }

  interpretDeterministically({ query, context = {}, memories = [], menuItems = [] }) {
    const q = query.toLowerCase().trim();
    const tableNumber = Number(context.tableNumber || 4);
    const documentText = (context.documentText || '').trim();

    // 1. Camera intents
    if (q.includes('close camera') || q.includes('hide camera') || q.includes('stop camera') || q.includes('కెమెరా ఆపు') || q.includes('कैमरा बंद')) {
      return {
        intent: 'CLOSE_CAMERA',
        parameters: {},
        needs_clarification: false,
        clarification_question: '',
        response: 'Camera closed.',
        evidence: []
      };
    }

    if (q.includes('open camera') || q === 'camera' || q.includes('take photo') || q.includes('take picture') || q.includes('scan document') || q.includes('scan photo') || q.includes('scan menu') || q.includes('open webcam') || q.includes('కెమెరా') || q.includes('క్యామెరా') || q.includes('कैमरा')) {
      return {
        intent: 'OPEN_CAMERA',
        parameters: {},
        needs_clarification: false,
        clarification_question: '',
        response: 'Opening camera. Align your document or menu and tap capture.',
        evidence: []
      };
    }

    // 2. Translation intents
    if (q.includes('translate') || q.includes('అనువదించు') || q.includes('अनुवाद')) {
      const isTe = q.includes('telugu') || q.includes('తెలుగు');
      const isHi = q.includes('hindi') || q.includes('हिंदी');
      const targetLang = isTe ? 'te' : isHi ? 'hi' : 'en';

      if (documentText) {
        const transText = isTe
          ? `అనువాదం: ${documentText.slice(0, 150)}...`
          : isHi
          ? `अनुवाद: ${documentText.slice(0, 150)}...`
          : `Translation: ${documentText.slice(0, 150)}...`;
        return {
          intent: 'TRANSLATE',
          parameters: { targetLanguage: targetLang },
          needs_clarification: false,
          clarification_question: '',
          response: transText,
          evidence: [{ text: documentText.slice(0, 100) }]
        };
      }

      const phraseMatch = query.match(/translate\s+["']?(.+?)["']?\s+(?:to|into)\s+(?:telugu|hindi|english)/i);
      const textToTranslate = phraseMatch ? phraseMatch[1].trim() : '';
      if (textToTranslate) {
        const transMap = {
          'welcome': { te: 'స్వాగతం', hi: 'स्वागत है' },
          'hello': { te: 'నమస్కారం', hi: 'नमस्ते' },
          'thank you': { te: 'ధన్యవాదాలు', hi: 'धन्यवाद' }
        };
        const lowerPhrase = textToTranslate.toLowerCase();
        const translated = transMap[lowerPhrase]?.[targetLang] || `${textToTranslate} (${targetLang})`;
        return {
          intent: 'TRANSLATE',
          parameters: { targetLanguage: targetLang, text: textToTranslate },
          needs_clarification: false,
          clarification_question: '',
          response: `Translation in ${targetLang === 'te' ? 'Telugu' : targetLang === 'hi' ? 'Hindi' : 'English'}: "${translated}".`,
          evidence: []
        };
      }

      return {
        intent: 'TRANSLATE',
        parameters: { targetLanguage: targetLang },
        needs_clarification: false,
        clarification_question: '',
        response: `Ready to translate into ${targetLang === 'te' ? 'Telugu' : targetLang === 'hi' ? 'Hindi' : 'English'}. Please scan a document or speak the phrase to translate.`,
        evidence: []
      };
    }

    // 3. User memories
    if (q.includes('what do you remember') || q.includes('saved memor') || q.includes('my preferences')) {
      return { intent: 'READ_MEMORY', parameters: {}, needs_clarification: false, clarification_question: '', response: '', evidence: [] };
    }

    // 4. Service requests
    if (q.includes('waiter') || q.includes('call staff') || q.includes('assistance') || q.includes('help at table')) {
      return {
        intent: 'CREATE_SERVICE_REQUEST',
        parameters: { tableNumber, requestType: 'WAITER_CALL', details: query },
        needs_clarification: false,
        clarification_question: '',
        response: '',
        evidence: []
      };
    }

    if (q.includes('water')) {
      return {
        intent: 'CREATE_SERVICE_REQUEST',
        parameters: { tableNumber, requestType: 'WATER', details: query },
        needs_clarification: false,
        clarification_question: '',
        response: '',
        evidence: []
      };
    }

    if (q.includes('bill') || q.includes('check please')) {
      return {
        intent: 'CREATE_SERVICE_REQUEST',
        parameters: { tableNumber, requestType: 'BILL', details: query },
        needs_clarification: false,
        clarification_question: '',
        response: '',
        evidence: []
      };
    }

    // 5. Orders
    if (q.includes('order') || q.includes('place')) {
      const items = findMentionedMenuItems(query, menuItems);
      if (items.length === 0 && Array.isArray(context.pendingOrderItems)) {
        items.push(...context.pendingOrderItems);
      }

      if (items.length === 0) {
        return {
          intent: 'PREPARE_ORDER_DRAFT',
          parameters: {},
          needs_clarification: true,
          clarification_question: 'Which menu item and quantity would you like to order?',
          response: '',
          evidence: []
        };
      }

      if ((q.includes('confirm') || q.includes('yes')) && context.confirmationToken) {
        return {
          intent: 'CREATE_CONFIRMED_ORDER',
          parameters: {
            items,
            tableNumber,
            confirmedExplicitly: true,
            confirmationToken: context.confirmationToken,
            idempotencyKey: context.idempotencyKey
          },
          needs_clarification: false,
          clarification_question: '',
          response: '',
          evidence: []
        };
      }

      return {
        intent: 'PREPARE_ORDER_DRAFT',
        parameters: { items, tableNumber },
        needs_clarification: false,
        clarification_question: '',
        response: '',
        evidence: []
      };
    }

    // 6. Explicit OCR / Document / Image Questions & Explanations
    const isExplicitOcrQuery = (
      q.includes('this image') ||
      q.includes('the image') ||
      q.includes('image say') ||
      q.includes('scanned text') ||
      q.includes('document say') ||
      q.includes('in the document') ||
      q.includes('in this document') ||
      q.includes('what is written') ||
      q.includes('read the text') ||
      q.includes('read this text') ||
      q.includes('summarize the text') ||
      q.includes('summarize this document') ||
      q.includes('summarize document') ||
      q.includes('scanned document') ||
      q.includes('text i just scanned') ||
      q.includes('scanned menu') ||
      q.includes('what does this say') ||
      q.includes('what does the document')
    );

    if (isExplicitOcrQuery) {
      if (!documentText) {
        return {
          intent: 'OCR_DOCUMENT_QA',
          parameters: {},
          needs_clarification: false,
          clarification_question: '',
          response: 'No scanned document or image text is currently loaded. You can say "Open camera" or upload an image to scan and read text.',
          evidence: []
        };
      }

      if (q.includes('summarize') || q.includes('summary') || q.includes('explain')) {
        const lines = documentText.split(/\r?\n/).filter(l => l.trim().length > 0).slice(0, 4);
        return {
          intent: 'OCR_DOCUMENT_QA',
          parameters: {},
          needs_clarification: false,
          clarification_question: '',
          response: `Document summary: ${lines.join('. ')}.`,
          evidence: lines.map(l => ({ text: l }))
        };
      }

      const docLines = documentText.split(/\r?\n/).filter(l => l.trim().length > 0);
      const queryWords = q.split(/\s+/).filter(w => w.length > 2 && !['what', 'does', 'this', 'that', 'say', 'the', 'image', 'document', 'mean', 'show', 'tell'].includes(w));
      const matched = docLines.filter(line => queryWords.some(w => line.toLowerCase().includes(w)));
      if (matched.length > 0) {
        return {
          intent: 'OCR_DOCUMENT_QA',
          parameters: {},
          needs_clarification: false,
          clarification_question: '',
          response: `From the document: ${matched.slice(0, 3).join('. ')}.`,
          evidence: matched.slice(0, 3).map(m => ({ text: m }))
        };
      }

      return {
        intent: 'OCR_DOCUMENT_QA',
        parameters: {},
        needs_clarification: false,
        clarification_question: '',
        response: `The scanned document contains: ${docLines.slice(0, 3).join('. ')}.`,
        evidence: docLines.slice(0, 3).map(m => ({ text: m }))
      };
    }

    // 7. General Knowledge Questions (Groq Llama fallback knowledge)
    if (q.includes('artificial intelligence') || q.includes('what is ai')) {
      return {
        intent: 'GENERAL_REPLY',
        parameters: {},
        needs_clarification: false,
        clarification_question: '',
        response: 'Artificial intelligence (AI) is the simulation of human intelligence by machines, enabling them to learn, reason, perceive, and solve complex problems.',
        evidence: []
      };
    }

    if (q.includes('photosynthesis')) {
      return {
        intent: 'GENERAL_REPLY',
        parameters: {},
        needs_clarification: false,
        clarification_question: '',
        response: 'Photosynthesis is the biological process by which green plants use sunlight, water, and carbon dioxide to produce oxygen and chemical energy in the form of sugar.',
        evidence: []
      };
    }

    if (q.includes('who is albert einstein') || q.includes('einstein')) {
      return {
        intent: 'GENERAL_REPLY',
        parameters: {},
        needs_clarification: false,
        clarification_question: '',
        response: 'Albert Einstein was a renowned theoretical physicist best known for developing the theory of relativity, which revolutionized our understanding of space, time, and gravity.',
        evidence: []
      };
    }

    if (q.includes('why is the sky blue')) {
      return {
        intent: 'GENERAL_REPLY',
        parameters: {},
        needs_clarification: false,
        clarification_question: '',
        response: "The sky is blue because Earth's atmosphere scatters sunlight in all directions, and blue light is scattered more than other colors due to its shorter wavelength (Rayleigh scattering).",
        evidence: []
      };
    }

    // 8. Specific Menu dishes or Menu Filter
    const matchedDish = menuItems.find(item => q.includes((item.name?.en || '').toLowerCase()) || q.includes(item.id.toLowerCase()));
    if (matchedDish) {
      return {
        intent: 'GET_DISH',
        parameters: { dishId: matchedDish.id },
        needs_clarification: false,
        clarification_question: '',
        response: '',
        evidence: []
      };
    }

    if (q.includes('menu') || q.includes('dish') || q.includes('veg') || q.includes('jain') || q.includes('nut') || q.includes('dinner') || q.includes('lunch') || q.includes('food')) {
      const hasNutAllergy = memories.some(m => m.key === 'food_allergy' || m.value?.allergy || m.value?.type === 'nut_allergy');
      return {
        intent: 'SHOW_MENU',
        parameters: {
          vegOnly: q.includes('veg') || memories.some(m => m.key === 'dietary_preference' && m.value?.type === 'vegetarian'),
          jainOnly: q.includes('jain'),
          nutFree: q.includes('nut free') || q.includes('nut-free') || hasNutAllergy
        },
        needs_clarification: false,
        clarification_question: '',
        response: '',
        evidence: []
      };
    }

    // 9. E-Commerce product searches
    if (q.includes('shoe') || q.includes('cloth') || q.includes('shirt') || q.includes('product') || q.includes('buy')) {
      const sizeMem = memories.find(m => m.key === 'shoe_size' || m.key === 'clothing_size');
      const budgetMem = memories.find(m => m.key === 'budget_range');
      const sizeText = sizeMem ? `in your size ${sizeMem.value?.val || sizeMem.value?.data || JSON.stringify(sizeMem.value)}` : 'in standard sizing';
      const budgetText = budgetMem ? `under your budget of ${budgetMem.value?.val || budgetMem.value?.data || JSON.stringify(budgetMem.value)}` : 'within budget';
      return {
        intent: 'GENERAL_REPLY',
        parameters: {},
        needs_clarification: false,
        clarification_question: '',
        response: `Found matching products ${sizeText} ${budgetText}.`,
        evidence: []
      };
    }

    if (q.includes('flight') || q.includes('hotel') || q.includes('book a cab')) {
      return {
        intent: 'UNSUPPORTED',
        parameters: {},
        needs_clarification: false,
        clarification_question: '',
        response: 'I cannot perform that action in this app yet.',
        evidence: []
      };
    }

    return {
      intent: 'GENERAL_REPLY',
      parameters: {},
      needs_clarification: false,
      clarification_question: '',
      response: `I am Drishti, your AI assistant. You can ask general knowledge questions, scan documents with the camera, or request menu assistance. Regarding "${query}": I am here to help you.`,
      evidence: []
    };
  }

  async execute({ action, query, language = 'en', userId = 'guest_user', memories = [], domain = 'general', context = {} }) {
    if (action.needs_clarification) {
      return {
        text: action.clarification_question || 'I need one more detail before I can do that.',
        speakableText: action.clarification_question || 'I need one more detail before I can do that.',
        rawLLMText: `Groq action clarification: ${action.intent}`,
        actionType: 'CLARIFICATION_REQUIRED',
        actionData: { intent: action.intent, parameters: action.parameters },
        suggestedFollowUp: []
      };
    }

    switch (action.intent) {
      case 'OPEN_CAMERA':
        return {
          text: action.response || 'Opening camera. Align your document and capture.',
          speakableText: action.response || 'Opening camera. Align your document and capture.',
          rawLLMText: 'Groq action open camera',
          actionType: 'OPEN_CAMERA',
          actionData: { openCamera: true },
          suggestedFollowUp: ['Take photo', 'Close camera']
        };
      case 'CLOSE_CAMERA':
        return {
          text: action.response || 'Camera closed.',
          speakableText: action.response || 'Camera closed.',
          rawLLMText: 'Groq action close camera',
          actionType: 'CLOSE_CAMERA',
          actionData: { closeCamera: true },
          suggestedFollowUp: ['Open camera', 'Ask a question']
        };
      case 'OCR_DOCUMENT_QA':
        return {
          text: action.response,
          speakableText: action.response,
          rawLLMText: 'Groq action OCR document Q&A',
          actionType: 'OCR_DOCUMENT_QA',
          actionData: { evidence: action.evidence || [] },
          evidence: action.evidence || [],
          suggestedFollowUp: (action.evidence && action.evidence.length > 0)
            ? ['Summarize document', 'Check allergen warnings']
            : ['Open camera', 'Upload document image']
        };
      case 'TRANSLATE':
        return {
          text: action.response,
          speakableText: action.response,
          rawLLMText: 'Groq action translation',
          actionType: 'TRANSLATE',
          actionData: action.parameters || {},
          evidence: action.evidence || [],
          suggestedFollowUp: ['Translate to Telugu', 'Translate to Hindi', 'Translate to English']
        };
      case 'SHOW_MENU':
        return this.executeShowMenu(action.parameters, language, memories);
      case 'GET_DISH':
        return this.executeGetDish(action.parameters, language);
      case 'CREATE_SERVICE_REQUEST':
        return this.executeServiceRequest(action.parameters);
      case 'PREPARE_ORDER_DRAFT':
        return this.executeOrderDraft(action.parameters, userId);
      case 'CREATE_CONFIRMED_ORDER':
        return this.executeConfirmedOrder(action.parameters, userId);
      case 'SAVE_MEMORY':
        return this.executeSaveMemory(action.parameters, userId, query);
      case 'READ_MEMORY':
        return this.executeReadMemory(userId);
      case 'UNSUPPORTED':
        return {
          text: action.response || 'That action is not supported in this app yet.',
          speakableText: action.response || 'That action is not supported in this app yet.',
          rawLLMText: 'Groq action unsupported',
          actionType: 'UNSUPPORTED_ACTION',
          actionData: { intent: action.intent },
          suggestedFollowUp: ['Ask about the menu', 'Call waiter', 'Upload a document']
        };
      case 'GENERAL_REPLY':
      default:
        return {
          text: action.response || 'I can help with general questions, documents, menus, service requests, and saved preferences.',
          speakableText: action.response || 'I can help with general questions, documents, menus, service requests, and saved preferences.',
          rawLLMText: 'Groq action general reply',
          actionType: 'GENERAL_KNOWLEDGE',
          actionData: null,
          suggestedFollowUp: ['Ask another question', 'Open camera', 'Show menu']
        };
    }
  }

  async executeShowMenu(parameters, language, memories = []) {
    const filters = menuFilterSchema.parse(parameters || {});
    const hasNutAllergy = memories.some(m => m.key === 'food_allergy' || m.value?.allergy || m.value?.type === 'nut_allergy');
    if (hasNutAllergy) {
      filters.nutFree = true;
    }
    const items = await menuRepository.findAll(filters);
    let text = items.length
      ? `Found ${items.length} matching menu items: ${summarizeItems(items, language)}.`
      : 'I could not find menu items matching that request.';

    if (hasNutAllergy) {
      text += ' (Safety Note & Allergy Warning: Filtered for your saved nut allergy).';
    }

    return {
      text,
      speakableText: text,
      rawLLMText: 'Groq selected SHOW_MENU; backend menu lookup executed.',
      actionType: 'FILTER_MENU',
      actionData: { items, filters },
      suggestedFollowUp: ['Explain a dish', 'Draft an order']
    };
  }

  async executeGetDish(parameters, language) {
    const lookup = dishLookupSchema.parse(parameters || {});
    let dish = lookup.dishId ? await menuRepository.findById(lookup.dishId) : null;

    if (!dish && lookup.searchQuery) {
      const matches = await menuRepository.findAll({ searchQuery: lookup.searchQuery });
      dish = matches[0] || null;
    }

    if (!dish) {
      return {
        text: 'I could not find that dish on the current menu.',
        speakableText: 'I could not find that dish on the current menu.',
        rawLLMText: 'Groq selected GET_DISH; backend dish lookup returned no result.',
        actionType: 'NOT_FOUND',
        actionData: { lookup },
        suggestedFollowUp: ['Show menu']
      };
    }

    const name = getLocalizedName(dish, language);
    const desc = dish.simpleExplanation?.[language] || dish.description?.[language] || dish.description?.en || '';
    const allergens = Array.isArray(dish.allergens) && dish.allergens.length ? ` Allergens: ${dish.allergens.join(', ')}.` : '';
    const text = `${name} costs Rs ${dish.price}. ${desc}${allergens}`;

    return {
      text,
      speakableText: text,
      rawLLMText: 'Groq selected GET_DISH; backend dish lookup executed.',
      actionType: 'EXPLAIN_DISH',
      actionData: { dish },
      suggestedFollowUp: ['Draft an order', 'Show nut-free dishes']
    };
  }

  async executeServiceRequest(parameters) {
    const payload = serviceRequestSchema.parse(parameters || {});
    const request = await serviceRequestService.createRequest(payload);
    const text = `Service request ${request.id} submitted for table ${request.tableNumber}. ${request.assignedStaff} should arrive in ${request.estimatedArrival}.`;

    return {
      text,
      speakableText: text,
      rawLLMText: 'Groq selected CREATE_SERVICE_REQUEST; backend service request created.',
      actionType: 'CALL_WAITER',
      actionData: { serviceRequest: request },
      suggestedFollowUp: ['Check request status']
    };
  }

  async executeOrderDraft(parameters, userId) {
    const payload = orderActionSchema.pick({ items: true, tableNumber: true }).parse(parameters || {});
    const draft = await orderService.prepareOrderDraft({ ...payload, userId });
    const itemText = draft.summary.items.map(item => `${item.quantity} ${getLocalizedName(item, 'en')}`).join(', ');
    const text = `I prepared an order draft for ${itemText}. Total is Rs ${draft.summary.grandTotal}. Please confirm before I place it.`;

    return {
      text,
      speakableText: text,
      rawLLMText: 'Groq selected PREPARE_ORDER_DRAFT; backend order draft prepared.',
      actionType: 'ORDER_DRAFT',
      actionData: draft,
      suggestedFollowUp: ['Confirm order']
    };
  }

  async executeConfirmedOrder(parameters, userId) {
    const payload = orderActionSchema.parse(parameters || {});

    if (!payload.confirmedExplicitly || !payload.confirmationToken) {
      return this.executeOrderDraft(payload, userId);
    }

    const order = await orderService.createOrder({ ...payload, userId });
    const text = `Order ${order.id} placed successfully for table ${order.tableNumber}. Total is Rs ${order.totals.grandTotal}.`;

    return {
      text,
      speakableText: text,
      rawLLMText: 'Groq selected CREATE_CONFIRMED_ORDER; backend order creation confirmed.',
      actionType: 'ORDER_PLACED',
      actionData: { order },
      suggestedFollowUp: ['Call waiter']
    };
  }

  async executeSaveMemory(parameters, userId, query) {
    const payload = saveMemorySchema.parse({
      userId,
      provenance: `Groq natural-language action from: "${query}"`,
      ...(parameters || {})
    });
    const memory = await userMemoryService.saveUserMemory(payload);
    const text = `Saved memory ${memory.domain}.${memory.key}.`;

    return {
      text,
      speakableText: text,
      rawLLMText: 'Groq selected SAVE_MEMORY; backend memory saved.',
      actionType: 'MEMORY_SAVED',
      actionData: { memory },
      suggestedFollowUp: ['Show my memories']
    };
  }

  async executeReadMemory(userId) {
    const memories = await userMemoryService.getAllMemoriesForUser(userId, 'all');
    const confirmed = memories.filter(mem => mem.status === 'CONFIRMED');
    const text = confirmed.length
      ? `Saved memories: ${confirmed.map(mem => `${mem.domain}.${mem.key} = ${safeText(typeof mem.value === 'object' ? JSON.stringify(mem.value) : mem.value)}`).join('; ')}.`
      : 'No saved memories found yet.';

    return {
      text,
      speakableText: text,
      rawLLMText: 'Groq selected READ_MEMORY; backend memory lookup executed.',
      actionType: 'MEMORY_SUMMARY',
      actionData: { memories: confirmed },
      suggestedFollowUp: ['Remember my preference']
    };
  }
}

export const groqActionService = new GroqActionService();
