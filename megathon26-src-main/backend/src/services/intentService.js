export class IntentService {
  parseIntent(commandText = '', currentLang = 'en') {
    const text = commandText.trim().toLowerCase();
    if (!text) {
      return { intent: 'UNKNOWN', confidence: 0, text };
    }

    // 1. Accessibility Profile Voice Auto-Configuration
    if (text.includes('blind') || text.includes('cannot see') || text.includes('visual') || text.includes('అంధులు') || text.includes('అంధత్వ') || text.includes('अंधे') || text.includes('दृष्टि')) {
      return { intent: 'CONFIGURE_PROFILE', profile: 'visual', confidence: 0.95, text };
    }
    if (text.includes('old') || text.includes('senior') || text.includes('elderly') || text.includes('ageing') || text.includes('వృద్ధులు') || text.includes('రుద్ధులు') || text.includes('बुजुर्ग')) {
      return { intent: 'CONFIGURE_PROFILE', profile: 'ageing', confidence: 0.95, text };
    }
    if (text.includes('hand') || text.includes('motor') || text.includes('cannot touch') || text.includes('చేతులు') || text.includes('హాత్') || text.includes('हाथ')) {
      return { intent: 'CONFIGURE_PROFILE', profile: 'motor', confidence: 0.95, text };
    }

    // 2. Language Change Commands
    if (text.includes('telugu') || text.includes('తెలుగు') || text.includes('తెలంగాణ')) {
      return { intent: 'CHANGE_LANG', lang: 'te', confidence: 0.95, text };
    }
    if (text.includes('hindi') || text.includes('హిందీ') || text.includes('हिंदी')) {
      return { intent: 'CHANGE_LANG', lang: 'hi', confidence: 0.95, text };
    }
    if (text.includes('english') || text.includes('ఇంగ్లీష్') || text.includes('अंग्रेजी')) {
      return { intent: 'CHANGE_LANG', lang: 'en', confidence: 0.95, text };
    }

    // 3. Audio & Speech Readout Actions (specific multi-word commands before general navigation)
    if (text.includes('read document') || text.includes('read page') || text.includes('read text') || text.includes('చదువు') || text.includes('पढ़ो')) {
      return { intent: 'READ_DOCUMENT', confidence: 0.95, text };
    }
    if (text.includes('read settings') || text.includes('my settings') || text.includes('what are my settings') || text.includes('మై సెట్టింగ్స్')) {
      return { intent: 'READ_SETTINGS', confidence: 0.9, text };
    }
    if (text.includes('faster') || text.includes('speed up') || text.includes('వేగంగా')) {
      return { intent: 'ADJUST_SPEED', direction: 'faster', confidence: 0.85, text };
    }
    if (text.includes('slower') || text.includes('slow down') || text.includes('నెమ్మదిగా')) {
      return { intent: 'ADJUST_SPEED', direction: 'slower', confidence: 0.85, text };
    }
    if (text.includes('repeat') || text.includes('say again') || text.includes('play again') || text.includes('again please') || text.includes('మళ్లీ చదువు') || text.includes('फिर से बताओ')) {
      return { intent: 'REPEAT_LAST', confidence: 0.9, text };
    }

    // 4. Camera & Visual Document Capture Intents (checked before general pause/stop)
    if (text.includes('close camera') || text.includes('stop camera') || text.includes('hide camera') || text.includes('క్యామెరా ఆపు') || text.includes('కెమెరా ఆపు') || text.includes('క్యామెరా మూయి') || text.includes('కెమెరా మూయి') || text.includes('कैमरा बंद')) {
      return { intent: 'CLOSE_CAMERA', confidence: 0.95, text };
    }
    if (text.includes('camera') || text.includes('take photo') || text.includes('take picture') || text.includes('scan document') || text.includes('scan photo') || text.includes('scan menu') || text.includes('open webcam') || text.includes('క్యామెరా') || text.includes('కెమెరా') || text.includes('ఫోటో తీయి') || text.includes('कैमरा') || text.includes('फोटो खींचो')) {
      return { intent: 'OPEN_CAMERA', confidence: 0.95, text };
    }

    if (text.includes('pause') || text.includes('stop speaking') || text.includes('cancel') || text.includes('ఆపు') || text.includes('रुक')) {
      return { intent: 'PAUSE', confidence: 0.9, text };
    }

    // 5. Wake Word Acknowledgement in Active Session
    if (text === 'hello drishti' || text === 'hey drishti' || text === 'hi drishti' || text === 'drishti' || text.includes('హలో దృష్టి') || text.includes('नमस्ते दृष्टि')) {
      return { intent: 'WAKE_WORD_ACK', confidence: 0.95, text };
    }

    // 6. Navigation Intent Triggers
    if (text.includes('go back') || text === 'back' || text.includes('వెనక్కి') || text.includes('वापस') || text.includes('home') || text.includes('మొదటి') || text.includes('मुख्य') || text.includes('होम')) {
      return { intent: 'NAVIGATE', target: 'home', confidence: 0.9, text };
    }
    if (text.includes('assistant') || text.includes('ai') || text.includes('bot') || text.includes('upload') || text.includes('document') || text.includes('menu') || text.includes('ask') || text.includes('question') || text.includes('అసిస్టెంట్') || text.includes('అప్‌లోడ్') || text.includes('ప్రశ్న') || text.includes('सहायक') || text.includes('अपलोड') || text.includes('सवाल')) {
      return { intent: 'NAVIGATE', target: text.includes('upload') ? 'upload' : 'assistant', confidence: 0.95, text };
    }
    if (text.includes('voice') || text.includes('command') || text.includes('setting') || text.includes('profile') || text.includes('వాయిస్') || text.includes('సెట్టింగ్స్') || text.includes('वॉयस') || text.includes('सेटिंग्स')) {
      return { intent: 'NAVIGATE', target: 'settings', confidence: 0.95, text };
    }

    // 5. Font / Text Scale Adjustments via Voice
    if (text.includes('bigger text') || text.includes('larger text') || text.includes('increase font') || text.includes('increase text') || text.includes('make text bigger') || text.includes('పెద్ద అక్షరాలు') || text.includes('बड़े शब्द')) {
      return { intent: 'ADJUST_TEXT_SCALE', direction: 'larger', confidence: 0.95, text };
    }
    if (text.includes('smaller text') || text.includes('decrease font') || text.includes('decrease text') || text.includes('make text smaller') || text.includes('చిన్న అక్షరాలు') || text.includes('छोटे शब्द')) {
      return { intent: 'ADJUST_TEXT_SCALE', direction: 'smaller', confidence: 0.95, text };
    }

    // 6. High Contrast & Display Toggles
    if (text.includes('high contrast') || text.includes('black and white') || text.includes('contrast') || text.includes('కంట్రాస్ట్') || text.includes('कंट्रास्ट')) {
      return { intent: 'TOGGLE_HIGH_CONTRAST', confidence: 0.95, text };
    }

    // 7. Help Info
    if (text.includes('help') || text.includes('how to use') || text.includes('what can i say') || text.includes('సహాయం') || text.includes('मदद')) {
      return { intent: 'HELP', confidence: 0.9, text };
    }

    return { intent: 'FREE_QUERY', text, confidence: 0.7 };
  }
}

export const intentService = new IntentService();
