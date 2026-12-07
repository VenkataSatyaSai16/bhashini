import { apiClient } from './apiClient';
import { menuService } from './menuService';
import { orderService } from './orderService';
import { translations } from '../data/translations';

class AssistantService {
  async processQuery(rawQuery, lang = 'en', profile = 'visual') {
    try {
      // Call Express Backend API
      const res = await apiClient.sendAssistantMessage({
        message: rawQuery,
        language: lang,
        profile
      });
      if (res.success && res.data) {
        return res.data;
      }
    } catch (err) {
      console.warn('[AssistantService] Backend API offline. Using fallback:', err.message);
    }

    // Client-side fallback if server is unreachable
    const query = rawQuery.trim().toLowerCase();
    const t = translations[lang] || translations.en;

    let response = {
      text: "",
      speakableText: "",
      rawLLMText: "",
      actionType: "INFO",
      actionData: null,
      suggestedFollowUp: []
    };

    if (query.includes('waiter') || query.includes('వెయిటర్') || query.includes('वेटर')) {
      response.text = `[Offline Mode] Called waiter Ramu to Table #4.`;
      response.speakableText = response.text;
      response.rawLLMText = `FALLBACK_RESPONSE: Mode = OFFLINE. Trigger = WAITER_CALL.`;
      response.actionType = 'CALL_WAITER';
      return response;
    }

    response.text = t.welcomeSubtitle || `I am your Drishti Accessibility Assistant.`;
    response.speakableText = response.text;
    response.rawLLMText = `FALLBACK_RESPONSE: Mode = OFFLINE. Query = "${rawQuery}".`;
    return response;
  }
}

export const assistantService = new AssistantService();
