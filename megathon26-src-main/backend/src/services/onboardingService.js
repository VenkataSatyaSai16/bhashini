import { groqService } from './groqService.js';
import { userPreferenceService } from './userPreferenceService.js';

export const SUPPORTED_ROLES = [
  {
    id: 'customer',
    labels: { en: 'Customer / Diner', te: 'కస్టమర్ / భోజనశీలి', hi: 'ग्राहक / भोजनकर्ता' },
    description: {
      en: 'Browse menus, order accessible dining, read documents, and converse with Drishti.',
      te: 'మెనూలను బ్రౌజ్ చేయండి, భోజనం ఆర్డర్ చేయండి మరియు దృష్ట్యా సహాయాన్ని పొందండి.',
      hi: 'मेनू ब्राउज़ करें, भोजन ऑर्डर करें और दृष्टि से सहायता प्राप्त करें।'
    },
    isPrivileged: false
  },
  {
    id: 'student',
    labels: { en: 'Student / Learner', te: 'విద్యార్థి / అధ్యయనపరుడు', hi: 'विद्यार्थी / छात्र' },
    description: {
      en: 'Read academic documents, study materials, extract text, and ask explanatory questions.',
      te: 'విద్యా పత్రాలు, అధ్యయన సామగ్రిని చదవండి మరియు వివరణ ప్రశ్నలు అడగండి.',
      hi: 'अध्ययन सामग्री, दस्तावेज़ पढ़ें और स्पष्टीकरण प्रश्न पूछें।'
    },
    isPrivileged: false
  },
  {
    id: 'merchant',
    labels: { en: 'Restaurant Owner / Merchant', te: 'రెస్టారెంట్ యజమాని / వ్యాపారి', hi: 'रेस्तरां मालिक / व्यापारी' },
    description: {
      en: 'Manage restaurant menus, process orders, scan receipts, and manage business workflows.',
      te: 'రెస్టారెంట్ మెనూలను నిర్వహించండి, ఆర్డర్లను ప్రాసెస్ చేయండి మరియు వ్యాపార నిర్వహణ చేయండి.',
      hi: 'रेस्तरां मेनू प्रबंधित करें, ऑर्डर संसाधित करें और व्यावसायिक कार्य संभालें।'
    },
    isPrivileged: false
  },
  {
    id: 'staff',
    labels: { en: 'Staff Member / Waiter', te: 'సిబ్బంది / వెయిటర్', hi: 'స్టాఫ్ సభ్యుడు / వेटर' },
    description: {
      en: 'Attend service requests, table assistance, and customer order fulfillment.',
      te: 'సేవా అభ్యర్థనలకు హాజరుకావడం, టేబుల్ సహాయం మరియు ఆర్డర్ నెరవేర్పు.',
      hi: 'सेवा अनुरोधों, टेबल सहायता और ग्राहक सेवा का प्रबंधन।'
    },
    isPrivileged: true,
    authRestrictionMessage: {
      en: 'Staff role recorded as preference. However, staff administrative privileges require authenticated staff credentials.',
      te: 'సిబ్బంది పాత్ర ప్రాధాన్యతగా నమోదు చేయబడింది. అయితే, సిబ్బంది పరిపాలనా అధికారాల కోసం ధృవీకరించబడిన లాగిన్ అవసరం.',
      hi: 'स्टाफ भूमिका प्राथमिकता के रूप में दर्ज की गई। हालांकि, प्रशासनिक विशेषाधिकारों के लिए प्रमाणित स्टाफ लॉगिन आवश्यक है।'
    }
  },
  {
    id: 'visitor',
    labels: { en: 'Visitor / Explorer', te: 'సందర్శకుడు / అన్వేషకుడు', hi: 'आगंतुक / अन्वेषक' },
    description: {
      en: 'Explore Drishti voice features, test accessibility tools, and try OCR capabilities.',
      te: 'దృష్టి ఫీచర్లను అన్వేషించండి మరియు ప్రాప్యత సాధనాలను పరీక్షించండి.',
      hi: 'दृष्टि सुविधाओं का अन्वेषण करें और सुलभता उपकरणों का परीक्षण करें।'
    },
    isPrivileged: false
  }
];

export const VALID_ROLE_IDS = SUPPORTED_ROLES.map(r => r.id);

export class OnboardingService {
  /**
   * Detects language from script, keywords, or explicit selection
   */
  detectLanguage(text = '', explicitlySelected = null) {
    if (!text || typeof text !== 'string') return explicitlySelected || 'en';
    const trimmed = text.trim();

    // 1. Script checks
    if (/[\u0C00-\u0C7F]/.test(trimmed)) return 'te'; // Telugu script
    if (/[\u0900-\u097F]/.test(trimmed)) return 'hi'; // Devanagari script

    const lower = trimmed.toLowerCase();

    // 2. Explicit switch commands in speech
    if (lower.includes('telugu') || lower.includes('తెలుగు') || lower.includes('telugulo')) return 'te';
    if (lower.includes('hindi') || lower.includes('हिंदी') || lower.includes('hindi mein') || lower.includes('hindi me')) return 'hi';
    if (lower.includes('english') || lower.includes('angrezi')) return 'en';
    if (lower.startsWith('soy ') || lower.includes('estudiante') || lower.includes('hola ')) return 'es';

    // 3. Code-mixed Hindi keywords (Romanized)
    const hindiCodeMixed = [
      'main', 'mein', 'hoon', 'hu', 'padhta', 'padhti', 'chalata', 'chalati', 'karta', 'karti',
      'mera', 'meri', 'karo', 'hai', 'mujhe', 'apna', 'naam', 'kaam', 'shiksha', 'baat'
    ];
    const words = lower.replace(/[^\w\s]/g, ' ').split(/\s+/).filter(Boolean);
    const hasHindiCodeMixed = words.some(w => hindiCodeMixed.includes(w));
    if (hasHindiCodeMixed) return 'hi';

    // 4. Code-mixed Telugu keywords (Romanized)
    const teluguCodeMixed = [
      'nenu', 'chadhuvuthunnanu', 'chaduvutunnanu', 'chadavadam', 'naduputhunnanu', 'naduputunnanu',
      'chesanu', 'chesina', 'chestanu', 'undi', 'kavali', 'cheppandi', 'naa', 'peru', 'pani'
    ];
    const hasTeluguCodeMixed = words.some(w => teluguCodeMixed.includes(w));
    if (hasTeluguCodeMixed) return 'te';

    // 5. If user already had an explicit selection and transcript has no strong non-English markers
    if (explicitlySelected && ['en', 'te', 'hi'].includes(explicitlySelected)) {
      return explicitlySelected;
    }

    return 'en';
  }

  /**
   * Detects disability or accessibility needs from user statement
   */
  detectDisability(text = '') {
    if (!text || typeof text !== 'string') return null;
    const lower = text.toLowerCase().trim();

    // Visual impairment
    if (
      lower.includes('blind') ||
      lower.includes('visually impaired') ||
      lower.includes('low vision') ||
      lower.includes('eyesight') ||
      lower.includes('sight') ||
      lower.includes('अंधे') ||
      lower.includes('अंधा') ||
      lower.includes('दृष्टिबाधित') ||
      lower.includes('कम दृष्टि') ||
      lower.includes('అంధులు') ||
      lower.includes('దృష్టి లోపం') ||
      lower.includes('కళ్ళు కనిపించవు')
    ) {
      return 'visual';
    }

    // Senior / Ageing
    if (
      lower.includes('senior') ||
      lower.includes('elderly') ||
      lower.includes('old age') ||
      lower.includes('ageing') ||
      lower.includes('aging') ||
      lower.includes('बुजुर्ग') ||
      lower.includes('वरिष्ठ') ||
      lower.includes('వృద్ధులు') ||
      lower.includes('వయస్సు పైబడిన')
    ) {
      return 'ageing';
    }

    // Motor / Tremor
    if (
      lower.includes('motor') ||
      lower.includes('hand tremor') ||
      lower.includes('tremors') ||
      lower.includes('shaky hands') ||
      lower.includes('wheelchair') ||
      lower.includes('हाथ') ||
      lower.includes('कंपन') ||
      lower.includes('చేతులు') ||
      lower.includes('వణకడం')
    ) {
      return 'motor';
    }

    // Explicit None
    if (
      lower === 'no' ||
      lower === 'none' ||
      lower === 'nope' ||
      lower.includes('no disability') ||
      lower.includes('not any') ||
      lower.includes('don\'t have any') ||
      lower.includes('dont have any') ||
      lower.includes('nothing') ||
      lower.includes('kuch nahi') ||
      lower.includes('nahi hai') ||
      lower.includes('nahi') ||
      lower.includes('లేదు') ||
      lower.includes('ఏమీ లేదు') ||
      lower.includes('సాధారణం') ||
      lower.includes('normal')
    ) {
      return 'none';
    }

    return null;
  }

  /**
   * Groq AI Semantic Role Interpretation
   */
  async interpretIntroductionWithGroq({ transcript, currentLanguage, existingRole = null }) {
    if (!groqService.isConfigured()) return null;

    const systemPrompt = `You are Drishti AI's multilingual onboarding interpreter.
Analyze the user's spoken or typed introduction and understand their intended application role semantically.

The application strictly supports ONLY these 5 roles:
1. "customer": Diner, buyer, ordering food, general consumer, customer.
2. "student": Studying in school/college/university, degree, engineering, medical, learner.
3. "merchant": Restaurant owner, shopkeeper, business owner, running a cafe, bakery or store.
4. "staff": Waiter, service staff, employee working at restaurant/facility. (Privileged: requires login credentials).
5. "visitor": Casual explorer, trying out the app, looking around, visitor.

Guidelines:
- Analyze semantic meaning in English, Hindi, Telugu, code-mixed (Hinglish/Tenglish), Spanish, etc.
- Recognize indirect statements (e.g. "I'm studying engineering" -> "student", "Main ek restaurant chalata hoon" -> "merchant", "I run a small business" -> "merchant", "I work here as a staff member" -> "staff", "I'm only here to explore the application" -> "visitor", "I want to eat food" -> "customer").
- If the user corrects a previous role (e.g. "Actually I am a customer, not a student", "Change my role to customer"), extract the new corrected role ("customer").
- If the user mentions an occupation NOT supported (e.g. astronaut, pilot, dancer), set likelyRole to null, clarificationNeeded to true, and explain available options in their language.
- If ambiguous (e.g. "I work", "I do both studying and work"), set clarificationNeeded to true and ask a concise clarification question.
- Do NOT assume roles based on names or accents.

You MUST respond strictly with a valid JSON object matching:
{
  "detectedLanguage": "en" | "hi" | "te" | "es" | "other",
  "statedIntroduction": "summary of user introduction",
  "likelyRole": "customer" | "student" | "merchant" | "staff" | "visitor" | null,
  "confidence": "HIGH" | "MEDIUM" | "LOW" | "AMBIGUOUS",
  "clarificationNeeded": boolean,
  "clarificationQuestion": "short question in user's language if clarificationNeeded, else empty string",
  "responseMessage": "friendly confirmation or question in user's detected language",
  "isPrivilegedRole": boolean
}`;

    const userQuery = `User's original transcript: "${transcript}"
Current language context: "${currentLanguage}"
Current role if any: "${existingRole || 'none'}"`;

    try {
      const response = await groqService.generateChatCompletion({
        systemInstruction: systemPrompt,
        userQuery,
        jsonMode: true
      });

      if (!response) return null;
      const parsed = JSON.parse(response);

      if (parsed.likelyRole && !VALID_ROLE_IDS.includes(parsed.likelyRole)) {
        parsed.likelyRole = null;
        parsed.clarificationNeeded = true;
      }

      return parsed;
    } catch (err) {
      console.warn('[ONBOARDING-GROQ] Error calling Groq AI:', err.message);
      return null;
    }
  }

  /**
   * Deterministic semantic interpreter fallback (offline / unit tests / zero external network)
   */
  interpretIntroductionDeterministically({ transcript, currentLanguage, existingRole = null }) {
    const raw = String(transcript || '').trim();
    const lower = raw.toLowerCase();
    const detectedLang = this.detectLanguage(raw, currentLanguage);

    // 1. Language change request
    if (
      lower.includes('switch to telugu') ||
      lower.includes('తెలుగులో మాట్లాడండి') ||
      lower.includes('telugulo maatladandi')
    ) {
      return {
        detectedLanguage: 'te',
        statedIntroduction: 'Language preference change to Telugu',
        likelyRole: existingRole || 'customer',
        confidence: 'HIGH',
        clarificationNeeded: false,
        clarificationQuestion: '',
        responseMessage: 'భాష తెలుగుకి మార్చబడింది. మీ పరిచయం లేదా పాత్రను చెప్పండి.',
        isPrivilegedRole: false
      };
    }

    if (
      lower.includes('switch to hindi') ||
      lower.includes('हिंदी में बात करो') ||
      lower.includes('hindi mein baat karo')
    ) {
      return {
        detectedLanguage: 'hi',
        statedIntroduction: 'Language preference change to Hindi',
        likelyRole: existingRole || 'customer',
        confidence: 'HIGH',
        clarificationNeeded: false,
        clarificationQuestion: '',
        responseMessage: 'भाषा हिंदी में बदली गई। कृपया अपना परिचय या भूमिका बताएं।',
        isPrivilegedRole: false
      };
    }

    // 2. User corrections ("Actually I am a customer", "Change my role to customer", "Not a student, customer")
    if (
      lower.includes('not a student') ||
      lower.includes('change my role to customer') ||
      lower.includes('actually i am a customer') ||
      lower.includes('customer banado') ||
      lower.includes('customer ga marchandi')
    ) {
      return {
        detectedLanguage: detectedLang,
        statedIntroduction: 'User corrected role to customer',
        likelyRole: 'customer',
        confidence: 'HIGH',
        clarificationNeeded: false,
        clarificationQuestion: '',
        responseMessage: this.buildConfirmationMessage('customer', detectedLang),
        isPrivilegedRole: false
      };
    }

    // 3. Ambiguous / Multiple plausible roles
    if (
      (lower.includes('work') && lower.includes('study')) ||
      (lower.includes('student') && lower.includes('business')) ||
      lower === 'i work' ||
      lower === 'i work.' ||
      lower === 'main kaam karta hoon' ||
      lower === 'nenu pani chestanu'
    ) {
      const q = detectedLang === 'te'
        ? 'మీరు ప్రధానంగా విద్యార్థినా, వ్యాపారినా లేదా కస్టమర్గా దృష్టిని ఉపయోగిస్తున్నారా?'
        : detectedLang === 'hi'
        ? 'क्या आप मुख्य रूप से छात्र, व्यापारी या ग्राहक के रूप में दृष्टि का उपयोग कर रहे हैं?'
        : 'Are you primarily using Drishti as a student, merchant, or customer?';

      return {
        detectedLanguage: detectedLang,
        statedIntroduction: raw,
        likelyRole: null,
        confidence: 'AMBIGUOUS',
        clarificationNeeded: true,
        clarificationQuestion: q,
        responseMessage: q,
        isPrivilegedRole: false
      };
    }

    // 4. Unsupported occupation check (e.g. astronaut, pilot, dancer, footballer)
    const unsupportedKeywords = [
      'astronaut', 'space', 'pilot', 'airplane', 'dancer', 'footballer',
      'cricketer', 'actor', 'astronomer', 'antriksh', 'vimana', 'पायलट', 'हवाई जहाज'
    ];
    if (unsupportedKeywords.some(k => lower.includes(k))) {
      const resp = detectedLang === 'te'
        ? 'ఆసక్తికరమైన వృత్తి! దృష్టి ప్రస్తుతం కస్టమర్, విద్యార్థి, రెస్టారెంట్ యజమాని, సిబ్బంది మరియు సందర్శకుల పాత్రలను మాత్రమే సపోర్ట్ చేస్తుంది. వీటిలో మీకు ఏది సరిపోతుంది?'
        : detectedLang === 'hi'
        ? 'रोचक पेशा! दृष्टि वर्तमान में ग्राहक, विद्यार्थी, रेस्तरां मालिक, स्टाफ और आगंतुक भूमिकाओं का समर्थन करती है। इनमें से आपके लिए क्या उपयुक्त है?'
        : 'Interesting occupation! Drishti currently supports: Customer, Student, Restaurant Owner/Merchant, Staff, and Visitor. Which of these fits you best?';

      return {
        detectedLanguage: detectedLang,
        statedIntroduction: raw,
        likelyRole: null,
        confidence: 'LOW',
        clarificationNeeded: true,
        clarificationQuestion: resp,
        responseMessage: resp,
        isPrivilegedRole: false
      };
    }

    // 5. Student semantic patterns
    const studentPatterns = [
      'student', 'studying', 'degree', 'engineering', 'college', 'school',
      'university', 'learner', 'btech', 'mtech', 'mbbs', 'computer science',
      'pursuing', 'padhta hoon', 'padhti hoon', 'chadhuvuthunnanu', 'chaduvutunnanu',
      'chadavadam', 'छात्र', 'विद्यार्थी', 'విద్యార్థి', 'estudiante', 'कॉलेज',
      'पढ़ता', 'पढ़ती', 'पढ़ाई', 'చదువు', 'ఇంజనీరింగ్'
    ];
    if (studentPatterns.some(p => lower.includes(p))) {
      return {
        detectedLanguage: detectedLang,
        statedIntroduction: raw,
        likelyRole: 'student',
        confidence: 'HIGH',
        clarificationNeeded: false,
        clarificationQuestion: '',
        responseMessage: this.buildConfirmationMessage('student', detectedLang),
        isPrivilegedRole: false
      };
    }

    // 6. Merchant / Restaurant Owner semantic patterns
    const merchantPatterns = [
      'restaurant owner', 'run a restaurant', 'run a small business', 'business owner',
      'restaurant chalata hoon', 'dhaba', 'hotel owner', 'shopkeeper', 'merchant',
      'bakery', 'restaurant naduputhunnanu', 'రెస్టారెంట్', 'వ్యాపారి', 'రేస్తరంగ్',
      'रेस्तरां', 'रेस्टोरेंट', 'व्यापारी', 'dukaan', 'दुकान', 'నడుపుతున్నాను',
      'restaurant', 'cafe', 'bistro'
    ];
    const merchantVerbs = [
      'run', 'own', 'business', 'chalata', 'चलाता', 'naduputhunnanu', 'నడుపుతున్నాను',
      'నడుపుతున్న', 'నడుపు', 'manage', 'orders', 'owner', 'యజమాని', 'మానవ', 'मालिक', 'दुकानदार',
      'bakery', 'small business', 'hotel', 'dhaba'
    ];
    if (merchantPatterns.some(p => lower.includes(p)) && merchantVerbs.some(v => lower.includes(v))) {
      return {
        detectedLanguage: detectedLang,
        statedIntroduction: raw,
        likelyRole: 'merchant',
        confidence: 'HIGH',
        clarificationNeeded: false,
        clarificationQuestion: '',
        responseMessage: this.buildConfirmationMessage('merchant', detectedLang),
        isPrivilegedRole: false
      };
    }

    // 7. Staff semantic patterns (Privileged!)
    const staffPatterns = [
      'staff member', 'staff', 'waiter', 'server at restaurant', 'work here as staff',
      'waiter hoon', 'staff ga chestunnanu', 'సిబ్బంది', 'వెయిటర్', 'స్టాఫ్', 'कर्मचारी', 'वेटर'
    ];
    if (staffPatterns.some(p => lower.includes(p))) {
      return {
        detectedLanguage: detectedLang,
        statedIntroduction: raw,
        likelyRole: 'staff',
        confidence: 'HIGH',
        clarificationNeeded: false,
        clarificationQuestion: '',
        responseMessage: this.buildStaffNotice(detectedLang),
        isPrivilegedRole: true,
        requiresAuthorization: true
      };
    }

    // 8. Visitor / Explorer patterns
    const visitorPatterns = [
      'explore', 'exploring', 'visitor', 'just looking', 'trying out', 'check out',
      'dekhne aaya hoon', 'chudadaniki vachanu', 'explore the application',
      'आगंतुक', 'సందర్శకుడు'
    ];
    if (visitorPatterns.some(p => lower.includes(p))) {
      return {
        detectedLanguage: detectedLang,
        statedIntroduction: raw,
        likelyRole: 'visitor',
        confidence: 'HIGH',
        clarificationNeeded: false,
        clarificationQuestion: '',
        responseMessage: this.buildConfirmationMessage('visitor', detectedLang),
        isPrivilegedRole: false
      };
    }

    // 9. Customer / Diner patterns
    const customerPatterns = [
      'customer', 'diner', 'order food', 'order', 'hungry', 'eat food',
      'khana khana hai', 'tinalani undi', 'food order', 'ग्राहक', 'కస్టమర్'
    ];
    if (customerPatterns.some(p => lower.includes(p))) {
      return {
        detectedLanguage: detectedLang,
        statedIntroduction: raw,
        likelyRole: 'customer',
        confidence: 'HIGH',
        clarificationNeeded: false,
        clarificationQuestion: '',
        responseMessage: this.buildConfirmationMessage('customer', detectedLang),
        isPrivilegedRole: false
      };
    }

    // Default: Ask clarifying question
    const defaultQ = detectedLang === 'te'
      ? 'దృష్టికి స్వాగతం! మీరు కస్టమర్, విద్యార్థి, రెస్టారెంట్ యజమాని లేదా సందర్శకుడిగా ఉపయోగిస్తున్నారా?'
      : detectedLang === 'hi'
      ? 'दृष्टि में आपका स्वागत है! क्या आप ग्राहक, छात्र, रेस्तरां मालिक या आगंतुक के रूप में उपयोग कर रहे हैं?'
      : 'Welcome to Drishti! Are you joining as a customer, student, restaurant owner, staff, or visitor?';

    return {
      detectedLanguage: detectedLang,
      statedIntroduction: raw,
      likelyRole: 'customer',
      confidence: 'MEDIUM',
      clarificationNeeded: false,
      clarificationQuestion: '',
      responseMessage: defaultQ,
      isPrivilegedRole: false
    };
  }

  buildConfirmationMessage(roleId, lang = 'en') {
    const role = SUPPORTED_ROLES.find(r => r.id === roleId);
    const label = role?.labels[lang] || role?.labels.en || roleId;

    if (lang === 'te') {
      return `స్వాగతం! మీ పాత్ర ${label}గా నిర్ధారించబడింది. దృష్టి మీకు ఎలా సహాయపడగలదు?`;
    }
    if (lang === 'hi') {
      return `स्वागत है! आपकी भूमिका ${label} के रूप में पुष्टि की गई है। दृष्टि आपकी क्या सहायता कर सकती है?`;
    }
    return `Welcome! Your role is set as ${label}. How can Drishti assist you today?`;
  }

  buildStaffNotice(lang = 'en') {
    const role = SUPPORTED_ROLES.find(r => r.id === 'staff');
    return role?.authRestrictionMessage[lang] || role?.authRestrictionMessage.en;
  }

  /**
   * Main Onboarding Processor
   */
  async processIntroduction({
    transcript,
    language = 'en',
    currentRole = null,
    userId = 'user_megathon_demo',
    isExplicitLanguageSelection = false
  }) {
    const cleanTranscript = String(transcript || '').trim();
    if (!cleanTranscript) {
      const prompt = language === 'te'
        ? 'దయచేసి మీ గురించి లేదా మీ పాత్ర గురించి క్లుప్తంగా చెప్పండి.'
        : language === 'hi'
        ? 'कृपया अपने बारे में या अपनी भूमिका के बारे में संक्षेप में बताएं।'
        : 'Please tell me a little about yourself or what you do.';

      return {
        originalTranscript: '',
        detectedLanguage: language,
        statedIntroduction: '',
        likelyRole: currentRole || 'customer',
        confidence: 'LOW',
        clarificationNeeded: true,
        clarificationQuestion: prompt,
        responseMessage: prompt,
        isPrivilegedRole: false
      };
    }

    // Step 1: Detect language (respect explicit selection if chosen and no language switch requested)
    const detectedLanguage = isExplicitLanguageSelection
      ? language
      : this.detectLanguage(cleanTranscript, language);

    // Step 2: Groq Semantic Interpretation with fallback
    let interpretation = await this.interpretIntroductionWithGroq({
      transcript: cleanTranscript,
      currentLanguage: detectedLanguage,
      existingRole: currentRole
    });

    if (!interpretation) {
      interpretation = this.interpretIntroductionDeterministically({
        transcript: cleanTranscript,
        currentLanguage: detectedLanguage,
        existingRole: currentRole
      });
    }

    // Step 3: Validate output against SUPPORTED_ROLES
    if (interpretation.likelyRole && !VALID_ROLE_IDS.includes(interpretation.likelyRole)) {
      interpretation.likelyRole = null;
      interpretation.clarificationNeeded = true;
    }

    // Step 4: Requirement 7 Check - Privileged role protection
    if (interpretation.likelyRole === 'staff') {
      interpretation.isPrivilegedRole = true;
      interpretation.requiresAuthorization = true;
      interpretation.responseMessage = this.buildStaffNotice(interpretation.detectedLanguage || detectedLanguage);
    } else {
      interpretation.isPrivilegedRole = false;
      interpretation.requiresAuthorization = false;
    }

    // Step 5: Determine final role and language
    const finalRole = interpretation.clarificationNeeded ? interpretation.likelyRole : (interpretation.likelyRole || currentRole || 'customer');
    const finalLang = interpretation.detectedLanguage || detectedLanguage || 'en';

    // Step 6: Check disability / accessibility needs
    const detectedDisability = this.detectDisability(cleanTranscript);
    const needsDisabilityCheck = detectedDisability === null;

    let disabilityQuestion = '';
    if (needsDisabilityCheck) {
      if (finalLang === 'te') {
        disabilityQuestion = 'మీకు దృష్టి లోపం, వయోవృద్ధుల సంరక్షణ లేదా చేతుల మోటార్ సహాయం వంటి ఏదైనా వైకల్యం లేదా ప్రాప్యత అవసరాలు ఉన్నాయా?';
      } else if (finalLang === 'hi') {
        disabilityQuestion = 'क्या आपको दृष्टिबाधित, वरिष्ठ नागरिक, या मोटर सहायता जैसी कोई दिव्यांगता या सुलभता आवश्यकता है?';
      } else {
        disabilityQuestion = 'Do you have any disability or accessibility needs, like visual impairment, senior care, or motor assistance?';
      }
    }

    // Step 7: Persistence - Save language & role preference if valid and not ambiguous
    if (userId && !interpretation.clarificationNeeded && finalRole) {
      try {
        await userPreferenceService.updatePreferences(userId, {
          consentGiven: true,
          preferences: {
            onboardingRole: finalRole,
            role: finalRole,
            preferredLanguage: finalLang,
            accessibilityProfile: detectedDisability && detectedDisability !== 'none' ? detectedDisability : undefined,
            onboardedAt: new Date().toISOString()
          }
        });
      } catch (err) {
        console.warn('[ONBOARDING-PERSISTENCE] Error saving preferences:', err.message);
      }
    }

    return {
      originalTranscript: cleanTranscript,
      detectedLanguage: finalLang,
      statedIntroduction: interpretation.statedIntroduction || cleanTranscript,
      likelyRole: finalRole,
      confidence: interpretation.confidence || 'HIGH',
      clarificationNeeded: Boolean(interpretation.clarificationNeeded),
      clarificationQuestion: interpretation.clarificationQuestion || '',
      responseMessage: interpretation.responseMessage,
      disabilityDetected: detectedDisability,
      needsDisabilityCheck,
      disabilityQuestion,
      isPrivilegedRole: interpretation.isPrivilegedRole,
      requiresAuthorization: interpretation.requiresAuthorization,
      supportedRoles: SUPPORTED_ROLES
    };
  }
}

export const onboardingService = new OnboardingService();
