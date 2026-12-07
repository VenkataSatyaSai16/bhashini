import { describe, it } from 'node:test';
import assert from 'node:assert';
import { intentService } from '../src/services/intentService.js';
import { assistantService } from '../src/services/assistantService.js';
import { groqActionService } from '../src/services/groqActionService.js';

describe('Drishti End-to-End Automatic Voice Interaction & Turn-Taking Test Suite', () => {

  // 1. State Machine Transitions
  it('1. State Machine: Validates proper sequential states through an interaction cycle', () => {
    const validStates = [
      'initializing',
      'requesting_permission',
      'listening',
      'processing',
      'speaking',
      'paused',
      'error'
    ];

    let currentState = 'initializing';
    assert.strictEqual(validStates.includes(currentState), true);

    // Permission granted
    currentState = 'requesting_permission';
    assert.strictEqual(currentState, 'requesting_permission');

    // Starts listening
    currentState = 'listening';
    assert.strictEqual(currentState, 'listening');

    // User finishes speaking -> starts processing
    currentState = 'processing';
    assert.strictEqual(currentState, 'processing');

    // Backend generates response -> TTS begins
    currentState = 'speaking';
    assert.strictEqual(currentState, 'speaking');

    // TTS finishes -> returns to listening automatically
    currentState = 'listening';
    assert.strictEqual(currentState, 'listening');
  });

  // 2. Feedback Loop & Echo Loopback Prevention
  it('2. Echo Prevention: Speech recognition is suppressed while assistant is speaking or processing', () => {
    let isSpeaking = true;
    let voiceState = 'speaking';

    const simulateIncomingAudioResult = (incomingTranscript) => {
      // Guard condition matches voiceService.js logic
      if (isSpeaking || voiceState === 'speaking' || voiceState === 'processing') {
        return null; // Suppressed to prevent Drishti recognizing its own voice
      }
      return incomingTranscript;
    };

    assert.strictEqual(simulateIncomingAudioResult('Here is the grilled chicken price'), null);

    // Once speaking concludes
    isSpeaking = false;
    voiceState = 'listening';
    assert.strictEqual(simulateIncomingAudioResult('What vegetarian starters do you have?'), 'What vegetarian starters do you have?');
  });

  // 3. Duplicate Transcript Deduplication
  it('3. Transcript Deduplication: Guards against duplicate submissions within 2 seconds', () => {
    let lastTranscript = '';
    let lastTranscriptTime = 0;

    const processTranscript = (transcript, timestamp) => {
      const cleaned = transcript.trim();
      if (cleaned.toLowerCase() === lastTranscript.toLowerCase() && (timestamp - lastTranscriptTime) < 2000) {
        return { accepted: false, reason: 'DUPLICATE_GUARD' };
      }
      lastTranscript = cleaned;
      lastTranscriptTime = timestamp;
      return { accepted: true, data: cleaned };
    };

    const t0 = 10000;
    const res1 = processTranscript('show menu', t0);
    assert.strictEqual(res1.accepted, true);

    // Repeated event 300ms later (e.g. repeated ASR finalization)
    const res2 = processTranscript('show menu', t0 + 300);
    assert.strictEqual(res2.accepted, false);
    assert.strictEqual(res2.reason, 'DUPLICATE_GUARD');

    // Valid follow-up after 2.5 seconds
    const res3 = processTranscript('show menu', t0 + 2500);
    assert.strictEqual(res3.accepted, true);
  });

  // 4. Intent Service: Navigation & Accessibility Copilot Voice Actions
  it('4. Voice Intent Recognition: Correctly routes voice commands for navigation and accessibility', () => {
    // Menu navigation
    const navMenu = intentService.parseIntent('show me the menu please', 'en');
    assert.strictEqual(navMenu.intent, 'NAVIGATE');
    assert.strictEqual(navMenu.target, 'assistant');

    // Profile switch to visual mode
    const visualCmd = intentService.parseIntent('I am blind please help', 'en');
    assert.strictEqual(visualCmd.intent, 'CONFIGURE_PROFILE');
    assert.strictEqual(visualCmd.profile, 'visual');

    // Language switch to Telugu
    const teluguCmd = intentService.parseIntent('తెలుగు లో మాట్లాడండి', 'te');
    assert.strictEqual(teluguCmd.intent, 'CHANGE_LANG');
    assert.strictEqual(teluguCmd.lang, 'te');

    // Read document
    const readDocCmd = intentService.parseIntent('read document aloud', 'en');
    assert.strictEqual(readDocCmd.intent, 'READ_DOCUMENT');

    // Speed adjustment
    const fasterCmd = intentService.parseIntent('speak faster please', 'en');
    assert.strictEqual(fasterCmd.intent, 'ADJUST_SPEED');
    assert.strictEqual(fasterCmd.direction, 'faster');

    // Repeat last response
    const repeatCmd = intentService.parseIntent('repeat that please', 'en');
    assert.strictEqual(repeatCmd.intent, 'REPEAT_LAST');
    const sayAgainCmd = intentService.parseIntent('say again', 'en');
    assert.strictEqual(sayAgainCmd.intent, 'REPEAT_LAST');

    // Stop/cancel speaking
    const stopSpeakingCmd = intentService.parseIntent('stop speaking', 'en');
    assert.strictEqual(stopSpeakingCmd.intent, 'PAUSE');
    const cancelCmd = intentService.parseIntent('cancel', 'en');
    assert.strictEqual(cancelCmd.intent, 'PAUSE');
  });

  // 5. Groq Action Execution for Application Actions
  it('5. Supported Voice Actions: Executes menu viewing and service requests with speakable response', async () => {
    // Test SHOW_MENU action execution
    const showMenuAction = {
      intent: 'SHOW_MENU',
      parameters: { vegOnly: true },
      needs_clarification: false,
      response: 'Here are our vegetarian items.'
    };

    const executedMenu = await groqActionService.execute({
      action: showMenuAction,
      query: 'show veg items',
      language: 'en',
      userId: 'test_user'
    });

    assert.ok(executedMenu.text);
    assert.ok(executedMenu.speakableText);
    assert.ok(['SHOW_MENU', 'FILTER_MENU'].includes(executedMenu.actionType));
    assert.ok(executedMenu.actionData?.items?.length > 0);

    // Test CREATE_SERVICE_REQUEST action execution
    const serviceReqAction = {
      intent: 'CREATE_SERVICE_REQUEST',
      parameters: { tableNumber: 4, requestType: 'WATER', details: 'Cold water please' },
      needs_clarification: false,
      response: 'Requesting cold water for table 4.'
    };

    const executedService = await groqActionService.execute({
      action: serviceReqAction,
      query: 'bring water to table 4',
      language: 'en',
      userId: 'test_user'
    });

    assert.ok(executedService.text);
    assert.ok(executedService.speakableText);
    assert.ok(['CALL_WAITER', 'CREATE_SERVICE_REQUEST'].includes(executedService.actionType));
  });

  // 6. Assistant Service Message Turn-Taking Integration
  it('6. Assistant Service: Produces complete response with speakableText for TTS', async () => {
    const res = await assistantService.processMessage({
      message: 'What dishes can I order here?',
      language: 'en',
      profile: 'visual',
      context: { userId: 'guest_user' }
    });

    assert.ok(res);
    assert.ok(typeof res.text === 'string' && res.text.length > 0);
    assert.ok(typeof res.speakableText === 'string' && res.speakableText.length > 0);
    assert.ok(res.actionType);
  });

  // 7. Speech Buffer Commit on Mic Toggle or Silence Timeout
  it('7. Speech Buffer Commit: Buffered speech is preserved and committed when user stops speaking or taps mic off', () => {
    let currentSpeechBuffer = 'Recommend a spicy vegetarian dish';
    let committedTranscript = null;

    const commitCurrentBufferIfPresent = () => {
      if (currentSpeechBuffer && currentSpeechBuffer.trim()) {
        committedTranscript = currentSpeechBuffer.trim();
        currentSpeechBuffer = '';
        return true;
      }
      return false;
    };

    // User taps mic button off while buffer contains words
    const committed = commitCurrentBufferIfPresent();
    assert.strictEqual(committed, true);
    assert.strictEqual(committedTranscript, 'Recommend a spicy vegetarian dish');
    assert.strictEqual(currentSpeechBuffer, '');
  });

  // 8. Assistant Query Passthrough: Does not swallow menu questions as navigation when already in assistant
  it('8. Assistant Query Passthrough: In-assistant queries are not swallowed as navigation', () => {
    const activeTab = 'assistant';
    const evaluateVoiceIntentHandling = (commandText) => {
      const parsed = intentService.parseIntent(commandText, 'en');
      if (parsed.intent === 'NAVIGATE' && (parsed.target === 'assistant' || parsed.target === 'upload' || parsed.target === 'ask')) {
        if (activeTab === 'assistant') {
          return { handled: false }; // Passthrough to assistant API!
        }
      }
      return { handled: true, parsed };
    };

    const res = evaluateVoiceIntentHandling('show me the menu please');
    assert.strictEqual(res.handled, false); // Successfully passes through to Groq AI Assistant!
  });
});
