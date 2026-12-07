/**
 * Wake Word Utilities & Multilingual Localization Helpers
 * Supports English (en-IN), Telugu (te-IN), and Hindi (hi-IN)
 */

export const DEFAULT_WAKE_PHRASES = {
  en: 'Hello Drishti',
  te: 'హలో దృష్టి',
  hi: 'नमस्ते दृष्टि'
};

export const SUPPORTED_WAKE_LANGUAGES = [
  { code: 'en', label: 'English (en-IN)', defaultPhrase: 'Hello Drishti' },
  { code: 'te', label: 'తెలుగు (te-IN)', defaultPhrase: 'హలో దృష్టి' },
  { code: 'hi', label: 'हिंदी (hi-IN)', defaultPhrase: 'नमस्ते दृष्टि' }
];

/**
 * Get localized default phrase for language code
 */
export function getDefaultWakePhrase(lang = 'en') {
  return DEFAULT_WAKE_PHRASES[lang] || DEFAULT_WAKE_PHRASES.en;
}

/**
 * Normalize wake phrase text across multilingual inputs
 * Performs Unicode NFKC normalization, lowercasing, punctuation stripping, and space collapsing.
 */
export function normalizeWakePhrase(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?'"॥।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Check if spoken transcript matches target wake phrase with phonetic tolerance
 */
export function matchesWakePhrase(transcript, targetPhrase) {
  const normTranscript = normalizeWakePhrase(transcript);
  const normTarget = normalizeWakePhrase(targetPhrase);

  if (!normTarget || !normTranscript) return false;

  // 1. Direct substring match
  if (normTranscript.includes(normTarget)) {
    return true;
  }

  // 2. Phonetic matching for default "Hello Drishti" variants across ASR engines
  const isDefaultCheck = normTarget.includes('drishti') || normTarget.includes('దృష్టి') || normTarget.includes('दृष्टि');

  if (isDefaultCheck) {
    const drishtiVariants = ['drishti', 'dristi', 'drushti', 'drishthi', 'dristhi', 'drishty', 'drishi', 'dristy', 'drishtee', 'దృష్టి', 'दृष्टि'];
    const greetingVariants = ['hello', 'hi', 'hey', 'ok', 'okay', 'namaste', 'హలో', 'నమస్తే', 'नमस्ते', 'हेलो'];

    const hasDrishtiVariant = drishtiVariants.some(variant => normTranscript.includes(variant));
    const hasGreetingVariant = greetingVariants.some(greeting => normTranscript.includes(greeting));

    if (hasDrishtiVariant && (hasGreetingVariant || normTranscript.length < 20)) {
      return true;
    }
  }

  return false;
}
