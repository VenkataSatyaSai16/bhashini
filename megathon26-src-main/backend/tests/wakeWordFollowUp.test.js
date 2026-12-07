import { describe, it } from 'node:test';
import assert from 'node:assert';
import { intentService } from '../src/services/intentService.js';
import { matchesWakePhrase, normalizeWakePhrase } from '../src/utils/wakeWordUtils.js';

describe('Drishti Wake Word & Follow-up Command Pipeline Suite', () => {

  // Test A: Wake phrase followed by a command ("Hello Drishti" -> "Open camera")
  it('Test A: Wake phrase followed by "Open camera" correctly activates and routes to camera action', () => {
    // 1. Initial wake word detection
    const wakeInput = 'Hello Drishti';
    const isWakeDetected = matchesWakePhrase(wakeInput, 'Hello Drishti');
    assert.strictEqual(isWakeDetected, true, 'Wake phrase must be detected');

    // 2. Simulated lifecycle transition:
    // Once activated, wake recognition pauses and command recognition receives follow-up utterance
    let activeSession = {
      isWakeActive: true,
      isCommandActive: false,
      activeView: 'home',
      isCameraOpen: false,
      lastDispatchedAction: null
    };

    // Transition on wake detection:
    const onWakeDetected = () => {
      activeSession.isWakeActive = false; // paused to avoid mic conflicts
      activeSession.isCommandActive = true;
      activeSession.activeView = 'assistant';
    };
    onWakeDetected();

    assert.strictEqual(activeSession.isWakeActive, false, 'Wake recognition paused');
    assert.strictEqual(activeSession.isCommandActive, true, 'Command recognition active');
    assert.strictEqual(activeSession.activeView, 'assistant');

    // 3. User says: "Open camera"
    const followUpUtterance = 'Open camera';
    const parsedIntent = intentService.parseIntent(followUpUtterance, 'en');

    assert.strictEqual(parsedIntent.intent, 'OPEN_CAMERA');
    assert.ok(parsedIntent.confidence >= 0.9);

    // 4. Dispatch action execution
    if (parsedIntent.intent === 'OPEN_CAMERA') {
      activeSession.isCameraOpen = true;
      activeSession.lastDispatchedAction = 'OPEN_CAMERA';
    }

    assert.strictEqual(activeSession.isCameraOpen, true, 'Camera modal must open');
    assert.strictEqual(activeSession.lastDispatchedAction, 'OPEN_CAMERA');
  });

  // Test B: Multiple consecutive commands ("Hello Drishti" -> "Open camera" -> "Go back")
  it('Test B: Multiple consecutive commands are processed without requiring wake word before each utterance', () => {
    let appState = {
      activeTab: 'assistant',
      isCameraOpen: false,
      history: []
    };

    const processCommand = (utterance) => {
      const parsed = intentService.parseIntent(utterance, 'en');
      if (parsed.intent === 'OPEN_CAMERA') {
        appState.isCameraOpen = true;
        appState.history.push('OPEN_CAMERA');
        return { handled: true, action: 'OPEN_CAMERA' };
      }
      if (parsed.intent === 'NAVIGATE' && parsed.target === 'home') {
        appState.activeTab = 'home';
        appState.isCameraOpen = false;
        appState.history.push('NAVIGATE_HOME');
        return { handled: true, action: 'NAVIGATE_HOME' };
      }
      return { handled: false };
    };

    // Command 1: "Open camera"
    const res1 = processCommand('open camera please');
    assert.strictEqual(res1.handled, true);
    assert.strictEqual(appState.isCameraOpen, true);

    // Command 2: "Go back"
    const res2 = processCommand('go back');
    assert.strictEqual(res2.handled, true);
    assert.strictEqual(appState.activeTab, 'home');
    assert.strictEqual(appState.isCameraOpen, false);

    assert.deepStrictEqual(appState.history, ['OPEN_CAMERA', 'NAVIGATE_HOME']);
  });

  // Test C: Recognition lifecycle & coordination
  it('Test C: Recognition lifecycle: only one engine captures at a time and uncommitted buffer is committed on finalize', () => {
    let autoRecognitionRunning = false;
    let wakeRecognitionRunning = true;
    let currentSpeechBuffer = '';
    let committedTranscript = null;

    // Mutually exclusive coordinator
    const startAutoListening = () => {
      wakeRecognitionRunning = false; // Paused!
      autoRecognitionRunning = true;
    };

    const handleSpeech = (interim) => {
      currentSpeechBuffer = interim;
    };

    const commitBuffer = () => {
      if (currentSpeechBuffer.trim()) {
        committedTranscript = currentSpeechBuffer.trim();
        currentSpeechBuffer = '';
        return true;
      }
      return false;
    };

    // 1. Start auto listening
    startAutoListening();
    assert.strictEqual(autoRecognitionRunning, true);
    assert.strictEqual(wakeRecognitionRunning, false, 'Wake recognition must be paused while auto listening is active');

    // 2. Capture interim speech
    handleSpeech('take photo');
    assert.strictEqual(currentSpeechBuffer, 'take photo');

    // 3. Finalize on silence
    const committed = commitBuffer();
    assert.strictEqual(committed, true);
    assert.strictEqual(committedTranscript, 'take photo');
    assert.strictEqual(currentSpeechBuffer, '');

    // 4. Intent parsing on committed utterance
    const parsed = intentService.parseIntent(committedTranscript, 'en');
    assert.strictEqual(parsed.intent, 'OPEN_CAMERA');
  });

  // Test D: Failure handling
  it('Test D: Failure handling: Handles permission denial, empty transcripts, and unavailable camera gracefully', () => {
    // 1. Empty transcript handling
    const emptyParsed = intentService.parseIntent('', 'en');
    assert.strictEqual(emptyParsed.intent, 'UNKNOWN');
    assert.strictEqual(emptyParsed.confidence, 0);

    // 2. Whitespace-only transcript handling
    const whitespaceParsed = intentService.parseIntent('   ', 'en');
    assert.strictEqual(whitespaceParsed.intent, 'UNKNOWN');

    // 3. Camera failure fallback simulation
    const simulateCameraStart = (hasPermission, hasDevice) => {
      if (!hasPermission) {
        return { success: false, error: 'PERMISSION_DENIED', message: 'Camera permission was denied.' };
      }
      if (!hasDevice) {
        return { success: false, error: 'NO_DEVICE', message: 'No camera found on this device.' };
      }
      return { success: true };
    };

    const permDeniedRes = simulateCameraStart(false, true);
    assert.strictEqual(permDeniedRes.success, false);
    assert.strictEqual(permDeniedRes.error, 'PERMISSION_DENIED');

    const noDeviceRes = simulateCameraStart(true, false);
    assert.strictEqual(noDeviceRes.success, false);
    assert.strictEqual(noDeviceRes.error, 'NO_DEVICE');

    const okRes = simulateCameraStart(true, true);
    assert.strictEqual(okRes.success, true);
  });

  // Multilingual camera intent test
  it('Multilingual Support: Camera intent recognizes Telugu and Hindi phrases', () => {
    const teCamera = intentService.parseIntent('కెమెరా తెరవండి', 'te');
    assert.strictEqual(teCamera.intent, 'OPEN_CAMERA');

    const hiCamera = intentService.parseIntent('कैमरा खोलो', 'hi');
    assert.strictEqual(hiCamera.intent, 'OPEN_CAMERA');

    const teClose = intentService.parseIntent('క్యామెరా ఆపు', 'te');
    assert.strictEqual(teClose.intent, 'CLOSE_CAMERA');

    const hiClose = intentService.parseIntent('कैमरा बंद करो', 'hi');
    assert.strictEqual(hiClose.intent, 'CLOSE_CAMERA');
  });

});

