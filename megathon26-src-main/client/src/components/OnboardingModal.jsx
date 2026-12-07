import React, { useState, useEffect, useRef } from 'react';
import { Volume2, Sparkles, Mic, CheckCircle2, X, Send, Eye } from 'lucide-react';
import { voiceService } from '../services/voiceService';
import { apiClient } from '../services/apiClient';

export default function OnboardingModal({
  isOpen,
  onClose,
  profile,
  setProfile,
  lang,
  setLang,
  speechRate,
  userRole = 'customer',
  setUserRole
}) {
  const [isListening, setIsListening] = useState(false);
  const [inputText, setInputText] = useState('');
  const [drishtiMessage, setDrishtiMessage] = useState('');
  const [userTranscript, setUserTranscript] = useState('');
  const [detectedProfile, setDetectedProfile] = useState(profile || 'visual');
  const [audioPlayed, setAudioPlayed] = useState(false);
  const hasStartedRef = useRef(false);

  // Welcome & Disability Audio Prompt for Blind & Visually Impaired Users
  const getWelcomeAudioPrompt = (language) => {
    if (language === 'te') {
      return 'దృష్టికి స్వాగతం. దయచేసి చెప్పండి, మీకు అంధత్వం లేదా దృష్టి లోపం, వయోవృద్ధుల సంరక్షణ లేదా చేతుల మోటార్ సహాయం వంటి ఏదైనా వైకల్యం లేదా ప్రాప్యత అవసరాలు ఉన్నాయా?';
    }
    if (language === 'hi') {
      return 'दृष्टि में आपका स्वागत है। कृपया बताएं, क्या आपको दृष्टिबाधित, अंधापन, वरिष्ठ नागरिक, या मोटर सहायता जैसी कोई दिव्यांगता या सुलभता आवश्यकता है?';
    }
    return 'Welcome to Drishti. Please tell me, do you have any disability or accessibility needs, like blindness, visual impairment, senior care, or motor assistance?';
  };

  const playWelcomeAudio = () => {
    const prompt = getWelcomeAudioPrompt(lang);
    setDrishtiMessage(prompt);
    setAudioPlayed(true);

    console.log('[DRISHTI-VOICE] Playing welcome audio and asking about disability aloud:', prompt);

    voiceService.speak(prompt, lang, speechRate, () => {
      console.log('[DRISHTI-VOICE] Finished welcome audio, automatically listening for user response...');
      startListeningForResponse();
    });
  };

  // 1. Automatic start on modal open: Play welcome & disability audio immediately
  useEffect(() => {
    if (!isOpen) {
      hasStartedRef.current = false;
      return;
    }

    if (hasStartedRef.current) return;
    hasStartedRef.current = true;

    const prompt = getWelcomeAudioPrompt(lang);
    setDrishtiMessage(prompt);

    // Attempt direct audio playback
    playWelcomeAudio();

    // Browser Autoplay Policy Fallback for Blind Users:
    // If browser pauses audio until first user gesture, any keypress, tap, or touch anywhere immediately triggers playback
    const handleFirstGesture = () => {
      voiceService.unlockAudioContext();
      if (!audioPlayed) {
        playWelcomeAudio();
      }
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };

    window.addEventListener('pointerdown', handleFirstGesture);
    window.addEventListener('keydown', handleFirstGesture);

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      voiceService.stopListening();
      voiceService.stopSpeaking();
    };
  }, [isOpen, lang]);

  // 2. Automatic listening for user's response
  const startListeningForResponse = () => {
    setIsListening(true);

    voiceService.startListening(
      (transcript) => {
        setIsListening(false);
        setUserTranscript(transcript);
        processUserResponse(transcript);
      },
      (err) => {
        setIsListening(false);
        console.warn('[DRISHTI-VOICE] Speech recognition warning:', err);
      },
      lang
    );
  };

  // 3. Process user's response (detecting blindness, disability, or general profile)
  const processUserResponse = async (rawText) => {
    const text = String(rawText || '').toLowerCase().trim();
    if (!text) return;

    let chosenProfile = 'visual';
    let isNone = false;

    // Detect disability from user speech
    if (
      text.includes('blind') ||
      text.includes('visual') ||
      text.includes('sight') ||
      text.includes('low vision') ||
      text.includes('eyesight') ||
      text.includes('अंधे') ||
      text.includes('अंधा') ||
      text.includes('दृष्टिबाधित') ||
      text.includes('कम दृष्टि') ||
      text.includes('అంధులు') ||
      text.includes('దృష్టి లోపం') ||
      text.includes('కళ్ళు')
    ) {
      chosenProfile = 'visual';
    } else if (
      text.includes('senior') ||
      text.includes('elderly') ||
      text.includes('old age') ||
      text.includes('old') ||
      text.includes('ageing') ||
      text.includes('aging') ||
      text.includes('बुजुर्ग') ||
      text.includes('वरिष्ठ') ||
      text.includes('వృద్ధులు') ||
      text.includes('వయస్సు')
    ) {
      chosenProfile = 'ageing';
    } else if (
      text.includes('motor') ||
      text.includes('hand tremor') ||
      text.includes('hand') ||
      text.includes('tremor') ||
      text.includes('shaky') ||
      text.includes('हाथ') ||
      text.includes('कंपन') ||
      text.includes('చేతులు') ||
      text.includes('వణకడం')
    ) {
      chosenProfile = 'motor';
    } else if (
      text === 'no' ||
      text === 'none' ||
      text.includes('no disability') ||
      text.includes('not any') ||
      text.includes('dont have') ||
      text.includes('kuch nahi') ||
      text.includes('nahi') ||
      text.includes('లేదు') ||
      text.includes('ఏమీ లేదు') ||
      text.includes('normal')
    ) {
      isNone = true;
      chosenProfile = 'visual'; // Standard mode with full accessibility
    }

    setProfile(chosenProfile);
    setDetectedProfile(chosenProfile);
    localStorage.setItem('drishti_profile', chosenProfile);

    // Also send to backend to extract role or update preferences if mentioned
    try {
      const res = await apiClient.onboardUser({
        transcript: text,
        language: lang,
        currentRole: userRole,
        userId: 'user_megathon_demo'
      });
      if (res.success && res.data) {
        if (res.data.detectedLanguage && ['en', 'te', 'hi'].includes(res.data.detectedLanguage)) {
          setLang(res.data.detectedLanguage);
        }
        if (res.data.likelyRole && setUserRole) {
          setUserRole(res.data.likelyRole);
        }
      }
    } catch (e) {}

    // Formulate spoken voice-over confirmation
    let confirmMsg = '';
    if (chosenProfile === 'visual' && !isNone) {
      confirmMsg = lang === 'te'
        ? 'దృష్టి వైకల్యం ప్రొఫైల్ ప్రారంభించబడింది. అధిక కాంట్రాస్ట్ మరియు ఆటో-ఆడియో సహాయం సక్రియం చేయబడింది. దృష్టికి స్వాగతం!'
        : lang === 'hi'
        ? 'दृष्टिबाधित सुलभता प्रोफ़ाइल सक्षम की गई। उच्च कंट्रास्ट और वॉयस सहायता सक्रिय है। दृष्टि में आपका स्वागत है!'
        : 'Visual impairment profile configured with high contrast and voice-first audio. Welcome to Drishti!';
    } else if (chosenProfile === 'ageing') {
      confirmMsg = lang === 'te'
        ? 'వయోవృద్ధుల సంరక్షణ ప్రొఫైల్ ప్రారంభించబడింది. పెద్ద అక్షరాలు మరియు నెమ్మదిగా ప్రసంగం సక్రియం చేయబడింది. దృష్టికి స్వాగతం!'
        : lang === 'hi'
        ? 'वरिष्ठ नागरिक प्रोफ़ाइल सक्षम की गई। बड़ा फ़ॉन्ट और स्पष्ट भाषण दर सेट की गई। दृष्टि में आपका स्वागत है!'
        : 'Senior care profile configured with enlarged text and slow clear speech rate. Welcome to Drishti!';
    } else if (chosenProfile === 'motor') {
      confirmMsg = lang === 'te'
        ? 'చేతుల మోటార్ ప్రొఫైల్ ప్రారంభించబడింది. పెద్ద టచ్ బటన్లు సక్రియం చేయబడ్డాయి. దృష్టికి స్వాగతం!'
        : lang === 'hi'
        ? 'हाथ-मोटर प्रोफ़ाइल सक्षम की गई। बड़े टच बटन सक्रिय हैं। दृष्टि में आपका स्वागत है!'
        : 'Hand-motor profile configured with large touch targets. Welcome to Drishti!';
    } else {
      confirmMsg = lang === 'te'
        ? 'సరే! మీ ప్రొఫైల్ సెట్ చేయబడింది. దృష్టికి స్వాగతం!'
        : lang === 'hi'
        ? 'ठीक है! आपकी प्रोफ़ाइल सेट कर दी गई है। दृष्टि में आपका स्वागत है!'
        : 'All set! Standard profile configured. Welcome to Drishti!';
    }

    setDrishtiMessage(confirmMsg);

    // Speak confirmation, then automatically transition into the application
    voiceService.speak(confirmMsg, lang, speechRate, () => {
      setTimeout(() => {
        onClose();
      }, 1000);
    });
  };

  const handleTypedSubmit = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    const text = inputText.trim();
    setInputText('');
    setUserTranscript(text);
    processUserResponse(text);
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-xl flex items-center justify-center p-4"
      onClick={() => {
        if (!audioPlayed) playWelcomeAudio();
      }}
    >
      <div 
        className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 text-white shadow-2xl relative space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Screen Reader Voice-Over Alert Announcer */}
        <div 
          role="alert" 
          aria-live="assertive" 
          aria-atomic="true"
          className="sr-only"
        >
          {drishtiMessage}
        </div>

        {/* Accessible Voice-Over Quick Tap Bar (for Blind Users) */}
        <button
          onClick={playWelcomeAudio}
          className="w-full bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/30 rounded-2xl p-3 flex items-center justify-center gap-2 text-xs font-bold text-amber-300 transition-all focus:ring-4 focus:ring-amber-400/50"
          aria-label="Tap to play voice over audio: Welcome to Drishti and disability assistance"
        >
          <Volume2 className="w-4 h-4 text-amber-400" />
          <span>🔊 Voice-Over: Tap to Replay Welcome & Disability Audio</span>
        </button>

        {/* Subtle Dismiss Cross */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 p-1.5 rounded-full hover:bg-slate-800 transition-colors"
          aria-label="Close onboarding modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* AI Voice Visualizer Header */}
        <div className="flex flex-col items-center justify-center text-center space-y-3 pt-1">
          <div className="relative">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${
              isListening
                ? 'bg-red-500/20 text-red-400 ring-4 ring-red-500/50 animate-pulse'
                : 'bg-amber-400/20 text-amber-300 ring-4 ring-amber-400/30'
            }`}>
              {isListening ? (
                <Mic className="w-10 h-10 animate-bounce" />
              ) : (
                <Eye className="w-10 h-10 text-amber-400" />
              )}
            </div>

            {/* Glowing ripple when speaking or listening */}
            <span className="absolute -inset-1 rounded-full bg-amber-400/20 animate-ping pointer-events-none" />
          </div>

          <div>
            <h2 className="text-xl font-bold tracking-tight text-white">Drishti AI Voice-Over</h2>
            <p className="text-xs font-semibold text-amber-400">
              {isListening
                ? '🎙️ Listening to you... speak your answer'
                : '🔊 Speaking audio aloud...'}
            </p>
          </div>
        </div>

        {/* Conversational Speech Transcript Bubble */}
        <div className="space-y-3 bg-slate-950 p-4 rounded-2xl border border-slate-800 text-sm">
          {/* Drishti AI's Spoken Message */}
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-full bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
              D
            </div>
            <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl rounded-tl-sm p-3 text-slate-200">
              <p className="leading-relaxed font-medium">{drishtiMessage || 'Loading...'}</p>
            </div>
          </div>

          {/* User's Spoken Response */}
          {userTranscript && (
            <div className="flex items-start gap-2.5 justify-end">
              <div className="bg-amber-400/10 border border-amber-400/30 rounded-2xl rounded-tr-sm p-3 text-amber-200 max-w-[85%]">
                <span className="text-[10px] text-amber-400/80 font-bold block uppercase tracking-wider mb-0.5">
                  You said
                </span>
                <p className="italic font-medium">"{userTranscript}"</p>
              </div>
              <div className="w-7 h-7 rounded-full bg-slate-800 text-slate-300 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                U
              </div>
            </div>
          )}
        </div>

        {/* Live Detected State Pill */}
        <div className="flex items-center justify-between text-xs text-slate-400 px-2">
          <span>Profile: <strong className="text-amber-300 capitalize">{detectedProfile} Mode</strong></span>
          <span>Language: <strong className="text-slate-200 uppercase">{lang}</strong></span>
        </div>

        {/* Optional Typed Input Fallback */}
        <form onSubmit={handleTypedSubmit} className="flex gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type answer e.g. I am blind / Senior / None..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={!inputText.trim()}
            className="bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-1 transition-all"
            aria-label="Send answer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

      </div>
    </div>
  );
}
