/**
 * Voice Interaction Service (Web Speech API + Multilingual Fallback)
 * Handles speech synthesis (TTS), speech recognition (ASR), and continuous wake word detection.
 */

import { normalizeWakePhrase, matchesWakePhrase, getDefaultWakePhrase } from '../utils/wakeWordUtils';

class VoiceService {
  constructor() {
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.recognition = null;
    this.autoRecognition = null;
    this.wakeRecognition = null;
    this.isListening = false;
    this.isSpeaking = false;
    this.currentUtterance = null;
    this.safetyTtsTimer = null;

    // Automatic Voice Interaction State Machine
    // States: 'initializing' | 'requesting_permission' | 'listening' | 'processing' | 'speaking' | 'paused' | 'error'
    this.voiceState = 'paused';
    this.voiceErrorMessage = '';
    this.autoListeningActive = false;
    this.autoListeningPaused = false;
    this.isAutoRecognitionRunning = false;
    this.currentLang = 'en';
    this.audioCtx = null;
    this.lastTranscript = '';
    this.lastTranscriptTime = 0;
    this.consecutiveErrors = 0;
    this.currentSpeechBuffer = '';
    this.silenceTimer = null;

    this.onAutoStateChange = null;
    this.onAutoTranscript = null;
    this.onAutoInterim = null;
    this.onAutoError = null;

    // Wake Word State
    this.isWakeDetectionActive = false;
    this.isWakePaused = false;
    this.wakePhrase = 'Hello Drishti';
    this.wakeLang = 'en';
    this.wakeStatus = 'disabled'; // 'disabled' | 'ready' | 'listening' | 'unavailable'
    this.lastWakeTime = 0;
    this.onWakeDetected = null;
    this.onWakeStatusChange = null;
    
    // Initialize Web Speech API if supported
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = false;
        this.recognition.interimResults = false;
      }
    }
  }

  isWakeSupported() {
    return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  isSpeechRecognitionSupported() {
    return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  getWakeStatus() {
    if (!this.isWakeSupported()) return 'unavailable';
    if (!this.isWakeDetectionActive) return 'disabled';
    return this.wakeStatus;
  }

  setVoiceState(newState, errorMessage = '') {
    const oldState = this.voiceState;
    this.voiceState = newState;
    this.voiceErrorMessage = errorMessage;
    console.log(`[DRISHTI-VOICE] Listening state changed: ${oldState} -> ${newState}${errorMessage ? ` (${errorMessage})` : ''}`);
    if (this.onAutoStateChange) {
      this.onAutoStateChange(newState, errorMessage);
    }
  }

  /**
   * Check microphone permission status without prompt where supported
   */
  async checkMicrophonePermission() {
    console.log('[DRISHTI-VOICE] Checking microphone permission status...');
    if (typeof navigator === 'undefined') return 'unavailable';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return 'unavailable';
    }

    if (navigator.permissions && navigator.permissions.query) {
      try {
        const status = await navigator.permissions.query({ name: 'microphone' });
        console.log('[DRISHTI-VOICE] Microphone permission query result:', status.state);
        return status.state; // 'granted' | 'denied' | 'prompt'
      } catch (e) {
        // Fallback if browser throws on query({ name: 'microphone' })
      }
    }
    return 'prompt';
  }

  /**
   * Request explicit microphone permission from the user
   */
  async requestMicrophonePermission() {
    console.log('[DRISHTI-VOICE] Requesting microphone permission via getUserMedia...');
    if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
        console.log('[DRISHTI-VOICE] Microphone permission granted successfully');
        return { granted: true };
      } catch (err) {
        console.warn('[DRISHTI-VOICE] Microphone permission denied or unavailable:', err);
        const errType = err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
          ? 'PERMISSION_DENIED'
          : err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError'
          ? 'NO_MICROPHONE'
          : 'MICROPHONE_UNAVAILABLE';
        return { granted: false, error: errType, message: err.message };
      }
    }
    return { granted: false, error: 'UNSUPPORTED' };
  }

  /**
   * Start continuous wake word detection
   */
  async startWakeWordDetection({ phrase, lang = 'en', onDetected, onError, onStatusChange }) {
    this.stopWakeWordDetection();

    if (!this.isWakeSupported()) {
      this.wakeStatus = 'unavailable';
      if (onStatusChange) onStatusChange('unavailable');
      if (onError) onError('Web Speech API is not supported in this browser.');
      return false;
    }

    const permStatus = await this.checkMicrophonePermission();
    if (permStatus !== 'granted') {
      const permRes = await this.requestMicrophonePermission();
      if (!permRes.granted) {
        this.wakeStatus = 'unavailable';
        this.isWakeDetectionActive = false;
        if (onStatusChange) onStatusChange('unavailable');
        if (onError) onError('Microphone permission denied by browser.');
        return false;
      }
    }

    const langMap = {
      en: 'en-IN',
      te: 'te-IN',
      hi: 'hi-IN'
    };

    this.wakePhrase = phrase || getDefaultWakePhrase(lang);
    this.wakeLang = lang;
    this.onWakeDetected = onDetected;
    this.onWakeStatusChange = onStatusChange;
    this.isWakeDetectionActive = true;
    this.isWakePaused = false;

    console.log(`[DRISHTI-VOICE] Starting recognition session (wake_word): phrase="${this.wakePhrase}", lang=${lang}`);

    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      this.wakeRecognition = new SpeechRecognition();
      this.wakeRecognition.continuous = true;
      this.wakeRecognition.interimResults = true;
      this.wakeRecognition.lang = langMap[lang] || 'en-IN';

      this.wakeRecognition.onstart = () => {
        this.wakeStatus = 'listening';
        console.log('[DRISHTI-VOICE] Recognition session started (wake_word)');
        if (this.onWakeStatusChange) this.onWakeStatusChange('listening');
      };

      this.wakeRecognition.onresult = (event) => {
        // Suppress wake detection if TTS is speaking, manual/auto command listening is active, or paused
        if (this.isSpeaking || this.isListening || this.autoListeningActive || this.isWakePaused) {
          return;
        }

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          const transcript = item && item[0] ? item[0].transcript : '';
          if (!transcript) continue;

          console.log(`[DRISHTI-VOICE] Raw transcript received (wake_word): "${transcript}" (isFinal: ${item.isFinal})`);

          if (matchesWakePhrase(transcript, this.wakePhrase)) {
            const now = Date.now();
            console.log(`[DRISHTI-VOICE] Wake-phrase detected in transcript: "${transcript}"`);
            // 2.0s debounce cooldown to prevent duplicate triggers
            if (now - this.lastWakeTime > 2000) {
              this.lastWakeTime = now;
              this.pauseWakeWordDetection();
              if (this.onWakeDetected) {
                // Check if user spoke a command immediately after wake phrase (e.g., "Hello Drishti open camera")
                const lowerTranscript = transcript.toLowerCase();
                const lowerPhrase = this.wakePhrase.toLowerCase();
                let trailingCommand = '';
                const phraseIdx = lowerTranscript.indexOf(lowerPhrase);
                if (phraseIdx !== -1) {
                  trailingCommand = transcript.substring(phraseIdx + lowerPhrase.length).trim();
                }
                this.onWakeDetected({ transcript, command: trailingCommand });
              }
            }
          }
        }
      };

      this.wakeRecognition.onerror = (event) => {
        console.warn('[DRISHTI-VOICE] Recognition onerror (wake_word):', event.error);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          this.wakeStatus = 'unavailable';
          this.isWakeDetectionActive = false;
          if (this.onWakeStatusChange) this.onWakeStatusChange('unavailable');
          if (onError) onError('Microphone access denied for wake word detection.');
        } else {
          this.wakeStatus = 'ready';
          if (this.onWakeStatusChange) this.onWakeStatusChange('ready');
        }
      };

      this.wakeRecognition.onend = () => {
        console.log('[DRISHTI-VOICE] Recognition onend (wake_word)');
        // DO NOT restart wake recognition if auto-listening is active or wake is paused
        if (this.isWakeDetectionActive && !this.isWakePaused && !this.isListening && !this.autoListeningActive) {
          console.log('[DRISHTI-VOICE] Recognition restart attempt (wake_word)');
          setTimeout(() => {
            if (this.isWakeDetectionActive && !this.isWakePaused && !this.isListening && !this.autoListeningActive && this.wakeRecognition) {
              try {
                this.wakeRecognition.start();
              } catch (e) {
                console.warn('[DRISHTI-VOICE] Wake recognition restart caught:', e.message);
              }
            }
          }, 300);
        } else {
          this.wakeStatus = this.isWakeDetectionActive ? 'ready' : 'disabled';
          if (this.onWakeStatusChange) this.onWakeStatusChange(this.wakeStatus);
        }
      };

      this.wakeRecognition.start();
      this.wakeStatus = 'listening';
      if (this.onWakeStatusChange) this.onWakeStatusChange('listening');
      return true;
    } catch (err) {
      console.warn('[DRISHTI-VOICE] Wake word detection start failed:', err);
      this.wakeStatus = 'ready';
      if (this.onWakeStatusChange) this.onWakeStatusChange('ready');
      return false;
    }
  }

  /**
   * Pause wake word detection during command listening or TTS playback
   */
  pauseWakeWordDetection() {
    this.isWakePaused = true;
    if (this.wakeRecognition) {
      try {
        this.wakeRecognition.stop();
      } catch (e) {}
    }
  }

  /**
   * Resume wake word detection after command processing completes
   */
  resumeWakeWordDetection() {
    // If auto-listening session is active, keep wake word paused to avoid mic conflicts
    if (this.autoListeningActive) {
      this.isWakePaused = true;
      return;
    }

    this.isWakePaused = false;
    if (this.isWakeDetectionActive && this.wakeRecognition) {
      console.log('[DRISHTI-VOICE] Recognition restart attempt (wake_word)');
      try {
        this.wakeRecognition.start();
        this.wakeStatus = 'listening';
        if (this.onWakeStatusChange) this.onWakeStatusChange('listening');
      } catch (e) {
        console.warn('[DRISHTI-VOICE] Wake resume notice:', e.message);
      }
    }
  }

  /**
   * Stop wake word detection completely
   */
  stopWakeWordDetection() {
    this.isWakeDetectionActive = false;
    this.isWakePaused = false;
    if (this.wakeRecognition) {
      try {
        this.wakeRecognition.stop();
      } catch (err) {}
      this.wakeRecognition = null;
    }
    this.wakeStatus = 'disabled';
    if (this.onWakeStatusChange) this.onWakeStatusChange('disabled');
  }

  /**
   * Quick test for wake phrase recognition
   */
  testWakePhrase({ phrase, lang = 'en', onResult }) {
    if (!this.isWakeSupported()) {
      if (onResult) {
        onResult({
          success: false,
          recognizedText: '',
          message: 'Speech recognition is not supported in this browser. Manual mic remains available.'
        });
      }
      return;
    }

    const testPhrase = phrase || getDefaultWakePhrase(lang);
    this.pauseWakeWordDetection();
    this.stopListening();
    this.stopSpeaking();

    const langMap = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' };
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const testRec = new SpeechRecognition();
    testRec.continuous = false;
    testRec.interimResults = false;
    testRec.lang = langMap[lang] || 'en-IN';

    let timer = setTimeout(() => {
      try { testRec.stop(); } catch (e) {}
      this.resumeWakeWordDetection();
      if (onResult) {
        onResult({
          success: false,
          recognizedText: '',
          message: `Test timeout: Wake phrase "${testPhrase}" was not heard within 5 seconds.`
        });
      }
    }, 6000);

    testRec.onresult = (event) => {
      clearTimeout(timer);
      this.resumeWakeWordDetection();
      const transcript = event.results[0][0].transcript;
      const isMatch = matchesWakePhrase(transcript, testPhrase);
      if (onResult) {
        onResult({
          success: isMatch,
          recognizedText: transcript,
          message: isMatch
            ? `✓ Success! Wake phrase recognized ("${transcript}")`
            : `❌ Heard: "${transcript}". Expected phrase matching "${testPhrase}".`
        });
      }
    };

    testRec.onerror = (event) => {
      clearTimeout(timer);
      this.resumeWakeWordDetection();
      if (onResult) {
        onResult({
          success: false,
          recognizedText: '',
          message: `Test notice: ${event.error || 'No speech heard'}`
        });
      }
    };

    try {
      testRec.start();
    } catch (err) {
      clearTimeout(timer);
      this.resumeWakeWordDetection();
      if (onResult) {
        onResult({
          success: false,
          recognizedText: '',
          message: 'Could not start microphone test.'
        });
      }
    }
  }

  /**
   * Speak text aloud using browser TTS
   */
  speak(text, lang = 'en', speed = 1.0, onEnd = null) {
    this.stopSpeaking();

    if (!text) {
      if (onEnd) onEnd();
      this.resumeListeningAfterSpeech();
      this.resumeWakeWordDetection();
      return;
    }

    // Immediately suppress any active speech recognition to prevent loopbacks
    if (this.autoRecognition && this.isAutoRecognitionRunning) {
      try {
        this.autoRecognition.stop();
      } catch (e) {}
      this.isAutoRecognitionRunning = false;
    }

    this.pauseWakeWordDetection();
    this.setVoiceState('speaking');
    this.isSpeaking = true;
    console.log(`[DRISHTI-VOICE] Speaking response aloud (${lang}): "${text.substring(0, 70)}${text.length > 70 ? '...' : ''}"`);

    const handleSpeechFinished = () => {
      if (this.safetyTtsTimer) {
        clearTimeout(this.safetyTtsTimer);
        this.safetyTtsTimer = null;
      }
      this.isSpeaking = false;
      this.currentUtterance = null;
      console.log('[DRISHTI-VOICE] Speech playback finished');
      if (onEnd) onEnd();
      this.resumeListeningAfterSpeech();
      this.resumeWakeWordDetection();
    };

    // Broadcast to screen readers (Voice-Over / TalkBack / NVDA)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('drishti-voiceover-speak', { detail: { text, lang } }));
    }

    if (this.synth) {
      // Clear any stuck pending utterances in browser speech queue
      try {
        if (this.synth.speaking || this.synth.pending) {
          this.synth.cancel();
        }
        if (this.synth.paused) {
          this.synth.resume();
        }
      } catch (e) {}

      const utterance = new SpeechSynthesisUtterance(text);
      
      const langMap = {
        en: 'en-IN',
        te: 'te-IN',
        hi: 'hi-IN'
      };
      
      utterance.lang = langMap[lang] || 'en-IN';
      utterance.rate = speed;
      utterance.pitch = 1.0;

      // Select matching voice if available
      try {
        const voices = this.synth.getVoices() || [];
        const targetLang = (langMap[lang] || lang).toLowerCase();
        const matchedVoice = voices.find(v => v.lang && v.lang.toLowerCase() === targetLang) ||
                             voices.find(v => v.lang && v.lang.toLowerCase().startsWith(lang.toLowerCase())) ||
                             voices.find(v => v.lang && v.lang.toLowerCase().includes('in'));
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }
      } catch (e) {}

      utterance.onstart = () => {
        this.isSpeaking = true;
        this.setVoiceState('speaking');
      };

      utterance.onend = () => {
        handleSpeechFinished();
      };

      utterance.onerror = (err) => {
        console.warn('[DRISHTI-VOICE] Speech synthesis notice:', err);
        handleSpeechFinished();
      };

      this.currentUtterance = utterance;

      // Chrome long-utterance keep-alive / safety fallback timer
      const durationEstimateMs = Math.max(3000, ((text.length / 8) * 1000 / speed) + 2000);
      this.safetyTtsTimer = setTimeout(() => {
        if (this.isSpeaking) {
          console.warn('[DRISHTI-VOICE] [TTS TIMEOUT FALLBACK] Forcing speech finish callback');
          handleSpeechFinished();
        }
      }, durationEstimateMs);

      try {
        if (this.synth.paused) {
          this.synth.resume();
        }
        this.synth.speak(utterance);
      } catch (synthErr) {
        console.warn('[DRISHTI-VOICE] Speech synthesis invocation error:', synthErr);
        handleSpeechFinished();
      }
    } else {
      const durationMs = Math.max(1500, (text.length / 12) * 1000 / speed);
      setTimeout(() => {
        handleSpeechFinished();
      }, durationMs);
    }
  }

  /**
   * Cancel any active audio playback
   */
  stopSpeaking() {
    if (this.safetyTtsTimer) {
      clearTimeout(this.safetyTtsTimer);
      this.safetyTtsTimer = null;
    }
    if (this.synth) {
      try {
        this.synth.cancel();
      } catch (e) {}
    }
    this.isSpeaking = false;
    this.currentUtterance = null;
  }

  /**
   * Unlock suspended browser audio context upon user gesture
   */
  unlockAudioContext() {
    if (typeof window !== 'undefined') {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          if (!this.audioCtx) this.audioCtx = new AudioCtx();
          if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
          }
        }
        if (this.synth) {
          if (this.synth.paused) this.synth.resume();
        }
        console.log('[DRISHTI-VOICE] Audio context unlocked successfully');
      } catch (e) {
        console.warn('[DRISHTI-VOICE] Audio context unlock notice:', e.message);
      }
    }
  }

  /**
   * Speak initial welcome greeting aloud with autoplay policy detection
   */
  speakGreeting(text, lang = 'en', speed = 1.0, onEnd = null, onBlocked = null) {
    console.log(`[DRISHTI-VOICE] Startup and greeting: "${text}"`);
    this.stopSpeaking();

    if (!text || !this.synth) {
      if (onEnd) onEnd();
      return;
    }

    let started = false;
    const utterance = new SpeechSynthesisUtterance(text);
    const langMap = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' };
    utterance.lang = langMap[lang] || 'en-IN';
    utterance.rate = speed;
    utterance.pitch = 1.0;

    try {
      const voices = this.synth.getVoices() || [];
      const targetLang = (langMap[lang] || lang).toLowerCase();
      const matched = voices.find(v => v.lang && v.lang.toLowerCase() === targetLang) ||
                      voices.find(v => v.lang && v.lang.toLowerCase().startsWith(lang.toLowerCase())) ||
                      voices.find(v => v.lang && v.lang.toLowerCase().includes('in'));
      if (matched) utterance.voice = matched;
    } catch (e) {}

    utterance.onstart = () => {
      started = true;
      this.isSpeaking = true;
      this.setVoiceState('speaking');
      console.log('[DRISHTI-VOICE] TTS playback start (greeting)');
    };

    utterance.onend = () => {
      console.log('[DRISHTI-VOICE] TTS playback completion (greeting)');
      this.isSpeaking = false;
      this.currentUtterance = null;
      if (onEnd) onEnd();
    };

    utterance.onerror = (err) => {
      console.warn('[DRISHTI-VOICE] TTS playback failure (greeting):', err);
      this.isSpeaking = false;
      this.currentUtterance = null;
      if (!started && onBlocked) {
        onBlocked();
      } else if (onEnd) {
        onEnd();
      }
    };

    this.currentUtterance = utterance;

    // Detect browser autoplay block (if onstart doesn't fire within 800ms)
    const blockCheckTimer = setTimeout(() => {
      if (!started) {
        console.log('[DRISHTI-VOICE] Autoplay blocked by browser policy');
        try { this.synth.cancel(); } catch (e) {}
        this.isSpeaking = false;
        this.currentUtterance = null;
        if (onBlocked) onBlocked();
      }
    }, 800);

    const origOnStart = utterance.onstart;
    utterance.onstart = (e) => {
      clearTimeout(blockCheckTimer);
      origOnStart(e);
    };

    try {
      if (this.synth.paused) this.synth.resume();
      this.synth.speak(utterance);
    } catch (e) {
      clearTimeout(blockCheckTimer);
      if (onBlocked) onBlocked();
    }
  }

  /**
   * Automatically restart speech recognition after TTS finishes
   */
  resumeListeningAfterSpeech() {
    if (!this.autoListeningActive || this.autoListeningPaused) {
      return;
    }

    console.log('[DRISHTI-VOICE] Automatic listening restart (300ms acoustic dampening buffer)...');
    setTimeout(() => {
      if (this.autoListeningActive && !this.autoListeningPaused && !this.isSpeaking) {
        this._startRecognitionInstance();
      }
    }, 300);
  }

  /**
   * Start hands-free automatic listening session for continuous conversation
   */
  async startAutoListeningSession({
    lang = 'en',
    onStateChange,
    onTranscript,
    onInterim,
    onError
  }) {
    this.stopAutoListeningSession();
    this.pauseWakeWordDetection();
    if (!this.isSpeaking) {
      this.stopSpeaking();
    }

    this.onAutoStateChange = onStateChange;
    this.onAutoTranscript = onTranscript;
    this.onAutoInterim = onInterim;
    this.onAutoError = onError;
    this.currentLang = lang;
    this.autoListeningActive = true;
    this.autoListeningPaused = false;
    this.consecutiveErrors = 0;

    console.log(`[DRISHTI-VOICE] Starting recognition session (auto_listening): lang=${lang}`);

    const SpeechRecognition = typeof window !== 'undefined'
      ? (window.SpeechRecognition || window.webkitSpeechRecognition)
      : null;

    if (!SpeechRecognition) {
      const msg = 'Speech recognition is not supported in this browser. Please use Chrome, Edge, or type your message.';
      this.setVoiceState('error', msg);
      if (onError) onError(msg);
      return false;
    }

    // 1. Permission Check & Request
    this.setVoiceState('requesting_permission');
    const permStatus = await this.checkMicrophonePermission();

    if (permStatus === 'denied') {
      const msg = 'Microphone permission was denied. Please allow microphone access in your browser address bar.';
      this.setVoiceState('error', msg);
      if (onError) onError(msg);
      return false;
    }

    if (permStatus !== 'granted') {
      const permResult = await this.requestMicrophonePermission();
      if (!permResult.granted) {
        const msg = permResult.error === 'PERMISSION_DENIED'
          ? 'Microphone permission denied. Please allow microphone access in your browser address bar.'
          : permResult.error === 'NO_MICROPHONE'
          ? 'No microphone found on this device. Please connect a microphone.'
          : 'Microphone is unavailable or blocked by browser policy.';
        this.setVoiceState('error', msg);
        if (onError) onError(msg);
        return false;
      }
    }

    // 2. Start initial recognition instance
    return this._startRecognitionInstance();
  }

  /**
   * Internal worker: creates and launches a fresh SpeechRecognition instance
   */
  _startRecognitionInstance() {
    if (!this.autoListeningActive || this.autoListeningPaused || this.isSpeaking) {
      return false;
    }

    const SpeechRecognition = typeof window !== 'undefined'
      ? (window.SpeechRecognition || window.webkitSpeechRecognition)
      : null;

    if (!SpeechRecognition) return false;

    // Safely abort any lingering previous instance
    if (this.autoRecognition) {
      try {
        this.autoRecognition.onstart = null;
        this.autoRecognition.onresult = null;
        this.autoRecognition.onerror = null;
        this.autoRecognition.onend = null;
        this.autoRecognition.abort();
      } catch (e) {}
      this.autoRecognition = null;
    }

    const langMap = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' };
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = langMap[this.currentLang] || 'en-IN';
    recognition.maxAlternatives = 1;
    this.autoRecognition = recognition;

    recognition.onstart = () => {
      this.isAutoRecognitionRunning = true;
      this.consecutiveErrors = 0;
      console.log('[DRISHTI-VOICE] Recognition start (auto_listening)');
      if (this.voiceState !== 'processing' && this.voiceState !== 'speaking' && !this.autoListeningPaused) {
        this.setVoiceState('listening');
      }
    };

    recognition.onresult = (event) => {
      // Feedback loop guard: strictly ignore incoming audio while TTS is speaking or processing
      if (this.isSpeaking || this.voiceState === 'speaking' || this.voiceState === 'processing' || this.autoListeningPaused) {
        return;
      }

      let interim = '';
      let finalized = '';

      // Correctly read only newly changed results using event.resultIndex
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const item = event.results[i];
        if (item && item[0]) {
          const text = item[0].transcript;
          if (item.isFinal) {
            finalized += text + ' ';
          } else {
            interim += text + ' ';
          }
        }
      }

      const interimText = interim.trim();
      const finalText = finalized.trim();

      if (interimText) {
        console.log(`[DRISHTI-VOICE] Interim transcript: "${interimText}"`);
        this.currentSpeechBuffer = interimText;
        if (this.onAutoInterim) {
          this.onAutoInterim(interimText);
        }

        // Silence debounce timer (1.2s after user pauses speaking)
        if (this.silenceTimer) clearTimeout(this.silenceTimer);
        this.silenceTimer = setTimeout(() => {
          if (this.currentSpeechBuffer && this.voiceState === 'listening' && !this.isSpeaking) {
            console.log('[DRISHTI-VOICE] Silence detected, committing buffered speech:', this.currentSpeechBuffer);
            this.commitTranscript(this.currentSpeechBuffer);
          }
        }, 1200);
      }

      if (finalText) {
        console.log(`[DRISHTI-VOICE] Final transcript: "${finalText}"`);
        if (this.silenceTimer) clearTimeout(this.silenceTimer);
        this.commitTranscript(finalText);
      }
    };

    recognition.onerror = (event) => {
      console.warn('[DRISHTI-VOICE] ASR error (auto_listening):', event.error);

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        this.autoListeningActive = false;
        const msg = 'Microphone permission blocked. Click "Enable Mic" to grant access.';
        this.setVoiceState('error', msg);
        if (this.onAutoError) this.onAutoError(msg);
        return;
      }

      if (event.error === 'no-speech') {
        // Normal silence timeout; let onend restart cleanly
        return;
      }

      if (event.error === 'network') {
        this.consecutiveErrors++;
        if (this.consecutiveErrors > 5) {
          this.setVoiceState('error', 'Speech recognition network error. Please check your connection.');
        }
      }
    };

    recognition.onend = () => {
      this.isAutoRecognitionRunning = false;
      console.log('[DRISHTI-VOICE] Recognition stop (auto_listening)');

      // If speech buffer has text and we are listening, commit it now
      if (this.currentSpeechBuffer && this.currentSpeechBuffer.trim() && this.voiceState === 'listening' && !this.isSpeaking) {
        console.log('[DRISHTI-VOICE] Uncommitted buffer on end, committing:', this.currentSpeechBuffer);
        this.commitTranscript(this.currentSpeechBuffer);
        return;
      }

      // If still supposed to be listening (and not speaking or processing), restart cleanly
      if (this.autoListeningActive && !this.autoListeningPaused && this.voiceState === 'listening' && !this.isSpeaking) {
        setTimeout(() => {
          if (this.autoListeningActive && !this.autoListeningPaused && this.voiceState === 'listening' && !this.isSpeaking) {
            console.log('[DRISHTI-VOICE] Automatic listening restart');
            this._startRecognitionInstance();
          }
        }, 150);
      }
    };

    try {
      this.setVoiceState('listening');
      recognition.start();
      console.log('[DRISHTI-VOICE] Recognition start invoked successfully');
      return true;
    } catch (startErr) {
      console.warn('[DRISHTI-VOICE] Speech recognition start error:', startErr);
      this.setVoiceState('error', 'Could not activate speech recognition.');
      return false;
    }
  }

  /**
   * Commit recognized text from buffer or argument and dispatch to assistant
   */
  commitTranscript(rawText) {
    const cleaned = (rawText || this.currentSpeechBuffer || '').trim();
    if (!cleaned) return false;

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    this.currentSpeechBuffer = '';

    const now = Date.now();
    // Guard against duplicate submissions within 2 seconds
    if (cleaned.toLowerCase() === this.lastTranscript.toLowerCase() && (now - this.lastTranscriptTime) < 2000) {
      console.log('[DRISHTI-VOICE] Duplicate transcript suppressed:', cleaned);
      return false;
    }

    this.lastTranscript = cleaned;
    this.lastTranscriptTime = now;

    console.log('[DRISHTI-VOICE] Transcript submission:', cleaned);

    // Transition immediately to processing state
    this.setVoiceState('processing');

    if (this.autoRecognition) {
      try {
        this.autoRecognition.stop();
      } catch (e) {}
    }
    this.isAutoRecognitionRunning = false;

    if (this.onAutoTranscript) {
      this.onAutoTranscript(cleaned);
      return true;
    }
    return false;
  }

  /**
   * Commit any buffered speech if present (e.g. when user clicks mic off)
   */
  commitCurrentBufferIfPresent() {
    if (this.currentSpeechBuffer && this.currentSpeechBuffer.trim()) {
      return this.commitTranscript(this.currentSpeechBuffer.trim());
    }
    return false;
  }

  /**
   * Pause automatic voice listening
   */
  pauseAutoListening() {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    this.autoListeningPaused = true;
    this.setVoiceState('paused');
    if (this.autoRecognition) {
      try {
        this.autoRecognition.stop();
      } catch (e) {}
    }
    this.isAutoRecognitionRunning = false;
  }

  /**
   * Resume automatic voice listening
   */
  resumeAutoListening() {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    this.currentSpeechBuffer = '';
    this.autoListeningPaused = false;
    this.setVoiceState('listening');
    this._startRecognitionInstance();
  }

  /**
   * Stop automatic listening session completely
   */
  stopAutoListeningSession() {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    this.currentSpeechBuffer = '';
    this.autoListeningActive = false;
    this.autoListeningPaused = false;
    if (this.autoRecognition) {
      try {
        this.autoRecognition.onstart = null;
        this.autoRecognition.onresult = null;
        this.autoRecognition.onerror = null;
        this.autoRecognition.onend = null;
        this.autoRecognition.abort();
      } catch (e) {}
      this.autoRecognition = null;
    }
    this.isAutoRecognitionRunning = false;
    this.voiceState = 'paused';
    this.resumeWakeWordDetection();
  }

  /**
   * Start microphone voice recognition
   */
  startListening(onResult, onError, lang = 'en') {
    if (!this.recognition) {
      if (onError) onError('Speech recognition is not supported in this browser.');
      return;
    }

    this.pauseWakeWordDetection();
    this.stopSpeaking();

    const langMap = {
      en: 'en-IN',
      te: 'te-IN',
      hi: 'hi-IN'
    };

    this.recognition.lang = langMap[lang] || 'en-IN';
    this.isListening = true;

    this.recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      this.isListening = false;
      if (onResult) onResult(transcript);
    };

    this.recognition.onerror = (err) => {
      this.isListening = false;
      if (onError) onError(err);
      this.resumeWakeWordDetection();
    };

    this.recognition.onend = () => {
      this.isListening = false;
      this.resumeWakeWordDetection();
    };

    try {
      this.recognition.start();
    } catch (err) {
      console.warn('Microphone error:', err);
      this.isListening = false;
      if (onError) onError(err);
      this.resumeWakeWordDetection();
    }
  }

  /**
   * Stop microphone voice recognition
   */
  stopListening() {
    this.isListening = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (err) {}
    }
    this.resumeWakeWordDetection();
  }

  /**
   * Fallback: Simulates voice recognition with sample phrases for demo & offline testing
   */
  simulateListen(sampleText, onResult, onError) {
    this.isListening = true;
    this.pauseWakeWordDetection();
    setTimeout(() => {
      this.isListening = false;
      if (sampleText) {
        if (onResult) onResult(sampleText);
      } else {
        if (onError) onError('No speech detected');
      }
      this.resumeWakeWordDetection();
    }, 1500);
  }
}

export const voiceService = new VoiceService();
