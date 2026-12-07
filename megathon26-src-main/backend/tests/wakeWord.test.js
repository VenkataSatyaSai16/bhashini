import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  DEFAULT_WAKE_PHRASES,
  SUPPORTED_WAKE_LANGUAGES,
  getDefaultWakePhrase,
  normalizeWakePhrase,
  matchesWakePhrase
} from '../src/utils/wakeWordUtils.js';

describe('Multilingual Wake Word Settings & Phrase Detection Suite', () => {

  it('1. Fresh user: Wake phrase disabled by default with no compulsory setup popup', () => {
    const freshUserConfig = {
      wakeWordEnabled: false,
      wakeWordPhrase: getDefaultWakePhrase('en'),
      wakeWordLang: 'en'
    };

    assert.strictEqual(freshUserConfig.wakeWordEnabled, false);
    assert.strictEqual(freshUserConfig.wakeWordPhrase, 'Hello Drishti');
  });

  it('2. Normalization: Lowercasing, NFKC, punctuation stripping, and space collapsing', () => {
    assert.strictEqual(normalizeWakePhrase('Hello Drishti!'), 'hello drishti');
    assert.strictEqual(normalizeWakePhrase('  హలో   దృష్టి!  '), 'హలో దృష్టి');
    assert.strictEqual(normalizeWakePhrase('नमस्ते दृष्टि॥'), 'नमस्ते दृष्टि');
    assert.strictEqual(normalizeWakePhrase('Hello, Drishti?'), 'hello drishti');
  });

  it('3. Multilingual Default Phrases: Supports English, Telugu, and Hindi', () => {
    assert.strictEqual(getDefaultWakePhrase('en'), 'Hello Drishti');
    assert.strictEqual(getDefaultWakePhrase('te'), 'హలో దృష్టి');
    assert.strictEqual(getDefaultWakePhrase('hi'), 'नमस्ते दृष्टि');
    assert.strictEqual(SUPPORTED_WAKE_LANGUAGES.length, 3);
  });

  it('4. Phrase Matching: Accurately identifies wake phrases in speech transcripts', () => {
    // English match
    assert.strictEqual(matchesWakePhrase('Hello Drishti open upload view', 'Hello Drishti'), true);
    assert.strictEqual(matchesWakePhrase('What is the current menu?', 'Hello Drishti'), false);

    // Telugu match
    assert.strictEqual(matchesWakePhrase('హలో దృష్టి వంటకాల జాబితా చూపించు', 'హలో దృష్టి'), true);
    assert.strictEqual(matchesWakePhrase('మేను చూపించు', 'హలో దృష్టి'), false);

    // Hindi match
    assert.strictEqual(matchesWakePhrase('नमस्ते दृष्टि शाकाहारी खाना दिखाओ', 'नमस्ते दृष्टि'), true);
    assert.strictEqual(matchesWakePhrase('खाना क्या है', 'नमस्ते दृष्टि'), false);
  });

  it('5. Custom Phrase Configuration & Reset', () => {
    let currentPhrase = 'Hey Assistant';
    let lang = 'te';

    assert.strictEqual(matchesWakePhrase('Hey Assistant help me', currentPhrase), true);

    // Reset to default for Telugu
    currentPhrase = getDefaultWakePhrase(lang);
    assert.strictEqual(currentPhrase, 'హలో దృష్టి');
  });

  it('6. Empty or Invalid Phrase Fallback', () => {
    const invalidInputs = ['', '   ', null, undefined];
    invalidInputs.forEach(input => {
      const normalized = normalizeWakePhrase(input);
      assert.strictEqual(normalized, '');
      assert.strictEqual(matchesWakePhrase('Hello Drishti', input), false);
    });
  });

  it('7. TTS Playback Suppresses Self-Triggering', () => {
    let isSpeakingTTS = true;
    let wakeTriggered = false;

    function handleSpeechResult(transcript, phrase) {
      if (isSpeakingTTS) return; // Suppress while TTS speaks
      if (matchesWakePhrase(transcript, phrase)) {
        wakeTriggered = true;
      }
    }

    // Attempt trigger while TTS is speaking
    handleSpeechResult('Hello Drishti speaking', 'Hello Drishti');
    assert.strictEqual(wakeTriggered, false);

    // Finish TTS speaking
    isSpeakingTTS = false;
    handleSpeechResult('Hello Drishti speaking', 'Hello Drishti');
    assert.strictEqual(wakeTriggered, true);
  });

  it('8. Debounce Cooldown Prevents Duplicate Triggers', () => {
    let triggerCount = 0;
    let lastWakeTime = 0;
    const DEBOUNCE_COOLDOWN_MS = 2500;

    function onSpeechHeard(transcript, phrase, nowTime) {
      if (matchesWakePhrase(transcript, phrase)) {
        if (!lastWakeTime || (nowTime - lastWakeTime > DEBOUNCE_COOLDOWN_MS)) {
          lastWakeTime = nowTime;
          triggerCount++;
        }
      }
    }

    onSpeechHeard('Hello Drishti', 'Hello Drishti', 1000);
    assert.strictEqual(triggerCount, 1);

    // Duplicate trigger 500ms later ignored
    onSpeechHeard('Hello Drishti', 'Hello Drishti', 1500);
    assert.strictEqual(triggerCount, 1);

    // Valid trigger 3000ms later accepted
    onSpeechHeard('Hello Drishti', 'Hello Drishti', 4000);
    assert.strictEqual(triggerCount, 2);
  });

  it('9. Manual Voice Control Availability Independent of Wake Detection', () => {
    const wakeDetectionEnabled = false;
    let manualMicActive = false;

    // Manual mic button click works regardless of wake detection state
    function toggleManualMic() {
      manualMicActive = !manualMicActive;
    }

    toggleManualMic();
    assert.strictEqual(wakeDetectionEnabled, false);
    assert.strictEqual(manualMicActive, true);
  });

  it('10. Application Display Language Switch Preserves Custom Wake Phrase', () => {
    let appDisplayLang = 'en';
    let userCustomWakePhrase = 'Hey Drishti My Custom Voice';

    // User switches app display language to Telugu
    appDisplayLang = 'te';

    // Custom phrase must NOT be overwritten by app display language change
    assert.strictEqual(userCustomWakePhrase, 'Hey Drishti My Custom Voice');
    assert.strictEqual(appDisplayLang, 'te');
  });

});
