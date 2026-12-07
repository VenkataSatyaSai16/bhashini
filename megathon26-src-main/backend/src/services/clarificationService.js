export class ClarificationService {
  /**
   * Evaluates whether key decision fields are missing from user query and context
   */
  evaluateMissingFields({ userQuery = '', domain = 'general', context = {}, memories = [] }) {
    const qLower = userQuery.toLowerCase().trim();
    const missingFields = [];
    const memoryKeys = memories.map(m => m.key);

    // 1. Dining & Order Decisions
    if (domain === 'food' || qLower.includes('order') || qLower.includes('buy food') || qLower.includes('ఆహారం') || qLower.includes('భోజనం') || qLower.includes('ऑर्डर') || qLower.includes('खाना')) {
      const mentionsDish = qLower.includes('paneer') || qLower.includes('tikka') || qLower.includes('dal') || qLower.includes('biryani') || qLower.includes('roti') || qLower.includes('rice') || qLower.includes('curry') || qLower.includes('m1') || qLower.includes('m2');
      const mentionsQuantity = qLower.match(/\b\d+\b/) || qLower.includes('one') || qLower.includes('two') || qLower.includes('half') || qLower.includes('full') || qLower.includes('ఒకటి') || qLower.includes('రెండు') || qLower.includes('एक') || qLower.includes('दो');
      const mentionsSpice = qLower.includes('spicy') || qLower.includes('mild') || qLower.includes('medium') || qLower.includes('hot') || qLower.includes('కారం') || qLower.includes('तीखा');

      if (!mentionsDish && (qLower.includes('order') || qLower.includes('eat') || qLower.includes('food') || qLower.includes('ఆహారం') || qLower.includes('భోజనం') || qLower.includes('ऑर्डर') || qLower.includes('खाना'))) {
        missingFields.push('dish_selection');
      }

      if (mentionsDish && !mentionsQuantity) {
        missingFields.push('quantity');
      }
      if (mentionsDish && !mentionsSpice && !memoryKeys.includes('spice_preference')) {
        missingFields.push('spice_level');
      }

      if (missingFields.length > 0) {
        return {
          clarificationRequired: true,
          domain: 'food',
          missingFields,
          questions: {
            en: `To finalize your dining request, I need a few details: ${missingFields.map(f => f.replace('_', ' ')).join(', ')}. Which option do you prefer?`,
            te: `మీ ఆహారభ్యర్థన పూర్తి చేయడానికి కొన్ని వివరాలు కావాలి: ${missingFields.join(', ')}. దయచేసి ఎంచుకోండి.`,
            hi: `आपका भोजन अनुरोध पूरा करने के लिए कुछ विवरण चाहिए: ${missingFields.join(', ')}। कृपया चुनें।`
          },
          suggestedFollowUp: [
            "1 portion (Medium spice)",
            "2 portions (Mild spice)",
            "Show menu options"
          ]
        };
      }
    }

    // 2. E-Commerce Decisions
    if (domain === 'ecommerce' || qLower.includes('shoe') || qLower.includes('cloth') || qLower.includes('buy') || qLower.includes('కొనుగోలు') || qLower.includes('जूता')) {
      const hasSize = qLower.match(/(?:uk|us|eu)?\s*\d+/i) || memoryKeys.includes('shoe_size') || memoryKeys.includes('clothing_size');
      const hasBudget = qLower.match(/(?:₹|rs|\$)?\s*\d+/i) || memoryKeys.includes('budget_range');

      if (!hasSize) missingFields.push('size');
      if (!hasBudget) missingFields.push('budget_limit');

      if (missingFields.length > 0) {
        return {
          clarificationRequired: true,
          domain: 'ecommerce',
          missingFields,
          questions: {
            en: `To find the best product match, please clarify your ${missingFields.join(' and ')} (e.g. Size UK 8, budget under ₹3,000).`,
            te: `సరైన ఉత్పత్తులను కనుగొనడానికి, మీ ${missingFields.join(' మరియు ')} వివరాలు చెప్పండి.`,
            hi: `सही उत्पाद खोजने के लिए, कृपया अपना ${missingFields.join(' और ')} विवरण स्पष्ट करें।`
          },
          suggestedFollowUp: [
            "Size UK 8 under ₹3,000",
            "Size UK 9 under ₹5,000",
            "Set custom size in Settings"
          ]
        };
      }
    }

    // 3. Travel Decisions
    if (domain === 'travel' || qLower.includes('travel') || qLower.includes('trip') || qLower.includes('hotel') || qLower.includes('flight') || qLower.includes('ప్రయాణం') || qLower.includes('यात्रा')) {
      const hasDestination = qLower.includes('goa') || qLower.includes('ooty') || qLower.includes('delhi') || qLower.includes('mumbai') || qLower.includes('hyderabad') || qLower.includes('bangalore');
      const hasBudget = qLower.match(/(?:₹|rs|\$)?\s*\d+/i) || memoryKeys.includes('travel_budget') || memoryKeys.includes('budget_range');

      if (!hasDestination) missingFields.push('destination');
      if (!hasBudget) missingFields.push('travel_budget');

      if (missingFields.length > 0) {
        return {
          clarificationRequired: true,
          domain: 'travel',
          missingFields,
          questions: {
            en: `To plan your trip, where would you like to travel and what is your total budget limit?`,
            te: `మీ ప్రయాణ ప్రణాళిక కోసం, మీరు ఎక్కడికి వెళ్లాలనుకుంటున్నారు మరియు మీ బడ్జెట్ ఎంత?`,
            hi: `अपनी यात्रा की योजना बनाने के लिए, आप कहाँ जाना चाहते हैं और आपका बजट क्या है?`
          },
          suggestedFollowUp: [
            "Weekend trip to Goa under ₹8,000",
            "Ooty nature trip under ₹5,000",
            "Specify custom destination"
          ]
        };
      }
    }

    // 4. Document / Translation Decisions
    if (domain === 'accessibility' || qLower.includes('translate') || qLower.includes('document') || qLower.includes('read') || qLower.includes('అనువదించు') || qLower.includes('अनुवाद')) {
      const mentionsTargetLang = qLower.includes('telugu') || qLower.includes('hindi') || qLower.includes('english') || qLower.includes('తెలుగు') || qLower.includes('హిందీ') || qLower.includes('हिंदी');
      const mentionsAction = qLower.includes('read') || qLower.includes('summary') || qLower.includes('translate');

      if (!mentionsTargetLang && qLower.includes('translate')) {
        missingFields.push('target_language');
      }

      if (missingFields.length > 0) {
        return {
          clarificationRequired: true,
          domain: 'accessibility',
          missingFields,
          questions: {
            en: `Which target language would you like me to translate this document into (English, Telugu, or Hindi)?`,
            te: `మీరు ఈ పత్రాన్ని ఏ భాషలోకి అనువదించాలనుకుంటున్నారు (తెలుగు, హిందీ లేదా ఇంగ్లీష్)?`,
            hi: `आप इस दस्तावेज़ का किस भाषा में अनुवाद करना चाहते हैं (हिंदी, तेलुगु या अंग्रेजी)?`
          },
          suggestedFollowUp: [
            "Translate to Telugu",
            "Translate to Hindi",
            "Summarize in English"
          ]
        };
      }
    }

    return { clarificationRequired: false, missingFields: [] };
  }
}

export const clarificationService = new ClarificationService();

