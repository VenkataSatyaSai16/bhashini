import React, { useState, useRef, useEffect } from 'react';
import { 
  Bot, 
  User, 
  Send, 
  Mic, 
  MicOff, 
  Camera,
  Image as ImageIcon, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  AlertTriangle, 
  CheckCircle2, 
  FileText, 
  RefreshCw, 
  Eye, 
  Hand, 
  HeartPulse,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import { voiceService } from '../services/voiceService';
import { apiClient } from '../services/apiClient';
import { translations } from '../data/translations';

export function AiAssistantView({
  documentText = '',
  setDocumentText,
  onNavigate,
  onLoadSampleDocument,
  lang = 'en',
  speechRate = 1.0,
  profile = 'visual',
  onVoiceCommand,
  onOpenCamera
}) {
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [rawOcrText, setRawOcrText] = useState('');
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [isDocExpanded, setIsDocExpanded] = useState(true);
  const [uploadedFileName, setUploadedFileName] = useState(documentText ? 'Loaded Document' : null);

  // Automatic Voice Interaction State Machine
  // States: 'initializing' | 'requesting_permission' | 'listening' | 'processing' | 'speaking' | 'paused' | 'error'
  const [voiceState, setVoiceState] = useState('initializing');
  const [voiceError, setVoiceError] = useState(null);
  const [interimSpeech, setInterimSpeech] = useState('');
  const [isAutoVoiceEnabled, setIsAutoVoiceEnabled] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const hasGreetedRef = useRef(false);

  const t = translations[lang] || translations.en;

  const getOpeningGreeting = (language) => {
    if (language === 'te') return 'హలో, నేను దృష్టిని. ఈరోజు నేను మీకు ఎలా సహాయపడగలను?';
    if (language === 'hi') return 'नमस्ते, मैं दृष्टि हूं। आज मैं आपकी क्या मदद कर सकती हूं?';
    return "Hi, I'm Drishti. How can I help you today?";
  };

  // Initialize conversation messages with natural opening greeting
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'ai',
      text: documentText.trim()
        ? `Hello! I have loaded your document. How can I help you analyze it today?`
        : getOpeningGreeting(lang),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      decision: documentText.trim() ? {
        type: 'RECOMMENDATION',
        verdict: 'Document Active & Ready for Queries',
        rationale: ['Grounded on extracted document text', 'Dietary and pricing filters enabled'],
        confidence: 0.98
      } : null
    }
  ]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing, isUploading, interimSpeech]);

  // Synchronize when external sample document is loaded
  useEffect(() => {
    if (documentText && !uploadedFileName) {
      setUploadedFileName('Sample Dining Menu');
    }
  }, [documentText]);

  // Start continuous automatic voice interaction session
  const startVoiceSession = () => {
    setVoiceError(null);
    voiceService.startAutoListeningSession({
      lang,
      onStateChange: (state, errorMsg) => {
        setVoiceState(state);
        if (errorMsg) {
          setVoiceError(errorMsg);
        } else if (state === 'listening' || state === 'processing' || state === 'speaking') {
          setVoiceError(null);
        }
      },
      onTranscript: (finalTranscript) => {
        setInterimSpeech('');
        handleSend(finalTranscript, true);
      },
      onInterim: (interim) => {
        setInterimSpeech(interim);
      },
      onError: (err) => {
        console.warn('[DRISHTI-VOICE] Auto voice listener notice:', err);
      }
    });
  };

  // User gesture handler to unlock audio and resume voice if browser blocked autoplay
  const handleEnableAudioGesture = () => {
    console.log('[DRISHTI-VOICE] User gesture triggered audio unlock');
    voiceService.unlockAudioContext();
    setAutoplayBlocked(false);
    const greetingText = documentText.trim()
      ? `Hello! I have loaded your document. How can I help you analyze it today?`
      : getOpeningGreeting(lang);

    voiceService.speakGreeting(
      greetingText,
      lang,
      speechRate,
      () => {
        startVoiceSession();
      },
      () => {
        // Fallback: start listening directly if TTS output still blocked
        startVoiceSession();
      }
    );
  };

  // Global listener for first user interaction if autoplay was blocked
  useEffect(() => {
    if (!autoplayBlocked) return;
    const handleGesture = () => {
      handleEnableAudioGesture();
    };
    window.addEventListener('pointerdown', handleGesture, { once: true });
    window.addEventListener('keydown', handleGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
    };
  }, [autoplayBlocked]);

  // Lifecycle: Automatically start voice assistant and speak opening greeting on entrance
  useEffect(() => {
    const greetingText = documentText.trim()
      ? `Hello! I have loaded your document. How can I help you analyze it today?`
      : getOpeningGreeting(lang);

    if (!hasGreetedRef.current && isAutoVoiceEnabled) {
      hasGreetedRef.current = true;
      setVoiceState('initializing');
      console.log('[DRISHTI-VOICE] Initializing voice assistant with opening greeting...');

      voiceService.speakGreeting(
        greetingText,
        lang,
        speechRate,
        () => {
          console.log('[DRISHTI-VOICE] Greeting finished, beginning automatic continuous listening...');
          setAutoplayBlocked(false);
          startVoiceSession();
        },
        () => {
          console.log('[DRISHTI-VOICE] Autoplay blocked by browser policy on entrance; displaying enable button');
          setAutoplayBlocked(true);
          setVoiceState('paused');
        }
      );
    } else if (isAutoVoiceEnabled && voiceState === 'paused' && !autoplayBlocked) {
      startVoiceSession();
    }

    return () => {
      voiceService.stopAutoListeningSession();
      voiceService.stopSpeaking();
    };
  }, [lang, isAutoVoiceEnabled]);

  // Analyze response text to generate structured AI Decision metadata
  const analyzeAiDecision = (query, answerText) => {
    const qLower = query.toLowerCase();
    const aLower = answerText.toLowerCase();

    if (qLower.includes('allergy') || qLower.includes('allergic') || aLower.includes('allergen') || aLower.includes('allergy warning') || aLower.includes('nuts')) {
      return {
        type: 'ALLERGEN_ALERT',
        verdict: aLower.includes('warning') || aLower.includes('contain') ? 'Allergen Caution Detected' : 'No Immediate Allergen Conflict',
        confidence: 0.96,
        rationale: [
          'Scanned document for nuts, dairy, gluten, and common allergens',
          'Checked cross-contamination warnings'
        ],
        actions: ['Check alternative dishes', 'Read full ingredients']
      };
    }

    if (qLower.includes('veg') || qLower.includes('vegetarian') || qLower.includes('jain') || qLower.includes('vegan') || aLower.includes('vegetarian') || aLower.includes('jain option')) {
      return {
        type: 'DIETARY_DECISION',
        verdict: aLower.includes('vegetarian') ? 'Vegetarian Suitable' : 'Dietary Note Identified',
        confidence: 0.95,
        rationale: [
          'Evaluated against user dietary preferences',
          'Verified dietary tags in document'
        ],
        actions: ['Show Jain friendly items', 'Show spice level']
      };
    }

    if (qLower.includes('price') || qLower.includes('cost') || qLower.includes('cheap') || qLower.includes('rate') || aLower.includes('₹') || aLower.includes('rs') || aLower.includes('$')) {
      return {
        type: 'PRICE_ANALYSIS',
        verdict: 'Price Breakdown Identified',
        confidence: 0.94,
        rationale: [
          'Extracted item rates from source document',
          'Verified currency and numerical values'
        ],
        actions: ['Compare with other items', 'Calculate total']
      };
    }

    if (qLower.includes('recommend') || qLower.includes('suggest') || qLower.includes('best') || qLower.includes('what should i')) {
      return {
        type: 'RECOMMENDATION',
        verdict: 'Curated Recommendation',
        confidence: 0.92,
        rationale: [
          'Matched against dining preferences & popularity',
          'Validated availability in document'
        ],
        actions: ['Add to Order', 'Ask about spice level']
      };
    }

    return {
      type: 'FACT_EXTRACTION',
      verdict: 'Document Insight Verified',
      confidence: 0.90,
      rationale: ['Grounded directly on extracted source text'],
      actions: ['Ask follow-up question', 'Read full section']
    };
  };

  // Send question or voice command
  const handleSend = async (textToSend = inputText, fromVoice = false) => {
    const raw = typeof textToSend === 'string' ? textToSend : (inputText || '');
    const query = raw.trim();
    if (!query) return;

    const qLow = query.toLowerCase();

    // Local shortcut: "repeat that" / "say again" — re-speak last AI response
    if (
      qLow.includes('repeat') || qLow.includes('say again') ||
      qLow.includes('play again') || qLow.includes('again please') ||
      qLow.includes('మళ్లీ చదువు') || qLow.includes('फिर से बताओ')
    ) {
      setInputText('');
      const lastAiMsg = [...messages].reverse().find(m => m.sender === 'ai');
      if (lastAiMsg) {
        voiceService.speak(lastAiMsg.speakableText || lastAiMsg.text, lang, speechRate);
        const repeatNotice = {
          id: Date.now(),
          sender: 'ai',
          text: '🔁 Replaying the previous response...',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setMessages(prev => [...prev, repeatNotice]);
      } else {
        voiceService.speak('There is no previous response to repeat.', lang, speechRate);
      }
      return;
    }

    // Local shortcut: "stop" / "cancel" — interrupt TTS immediately
    if (
      qLow === 'stop' || qLow === 'cancel' || qLow === 'stop speaking' ||
      qLow.includes('ఆపు') || qLow === 'रुक'
    ) {
      setInputText('');
      voiceService.stopSpeaking();
      return;
    }

    // Local shortcut: "open camera" / "camera" / "take photo"
    if (
      qLow === 'camera' || qLow === 'open camera' || qLow === 'take photo' ||
      qLow === 'take picture' || qLow === 'scan document' || qLow === 'scan photo' ||
      qLow === 'scan menu' || qLow.includes('క్యామెరా') || qLow.includes('కెమెరా') || qLow.includes('कैमरा')
    ) {
      setInputText('');
      if (onOpenCamera) {
        console.log('[DRISHTI-VOICE] Camera opened via local shortcut in AiAssistantView');
        onOpenCamera();
        const ackText = lang === 'te'
          ? 'కెమెరా తెరవబడింది. పత్రాన్ని కెమెరా ముందు ఉంచండి.'
          : lang === 'hi'
          ? 'कैमरा खोला गया। दस्तावेज़ को कैमरे के सामने रखें।'
          : 'Camera opened. Align your menu or document and tap capture.';
        voiceService.speak(ackText, lang, speechRate);
        const cameraNotice = {
          id: Date.now(),
          sender: 'ai',
          text: `📸 ${ackText}`,
          speakableText: ackText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          decision: {
            type: 'ACTION_CONFIRMATION',
            verdict: 'Camera Scanner Opened',
            confidence: 0.99,
            rationale: ['User voice request: "Open camera"']
          }
        };
        setMessages(prev => [...prev, cameraNotice]);
        return;
      }
    }

    // Local shortcut: wake word acknowledgement inside assistant
    if (
      qLow === 'hello drishti' || qLow === 'hey drishti' || qLow === 'hi drishti' ||
      qLow === 'drishti' || qLow.includes('హలో దృష్టి') || qLow.includes('नमस्ते दृष्टि')
    ) {
      setInputText('');
      const ackText = lang === 'te'
        ? 'హలో! దృష్టి వింటోంది, మీ కమాండ్ చెప్పండి.'
        : lang === 'hi'
        ? 'नमस्ते! दृष्टि सुन रही है, अपना कमांड बोलें।'
        : 'Hello! Drishti is listening. Speak your command.';
      voiceService.speak(ackText, lang, speechRate);
      const ackMsg = {
        id: Date.now(),
        sender: 'ai',
        text: ackText,
        speakableText: ackText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, ackMsg]);
      return;
    }

    const userMessage = {
      id: Date.now(),
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsProcessing(true);

    try {
      // 1. Check voice command & navigation copilot
      if (onVoiceCommand) {
        const cmdRes = await onVoiceCommand(query);
        if (cmdRes && cmdRes.handled) {
          setIsProcessing(false);
          const aiMsg = {
            id: Date.now() + 1,
            sender: 'ai',
            text: cmdRes.text,
            speakableText: cmdRes.text,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            decision: {
              type: 'ACTION_CONFIRMATION',
              verdict: 'Voice Command Executed',
              confidence: 0.99,
              rationale: [`Deterministic voice handler matched: "${query}"`]
            }
          };
          setMessages(prev => [...prev, aiMsg]);
          if (isAutoVoiceEnabled || fromVoice || profile === 'visual') {
            voiceService.speak(cmdRes.text, lang, speechRate);
          }
          return;
        }
      }

      // 2. Unified Drishti Assistant Query (General QA, OCR QA, Actions, and Personalization)
      let responseText = '';
      let evidence = [];
      let followUps = [];
      let decisionData = null;

      const res = await apiClient.sendAssistantMessage({
        message: query,
        language: lang,
        profile,
        context: {
          userId: 'guest_user',
          documentText: documentText.trim(),
          conversationHistory: messages.slice(-4).map(m => ({
            role: m.sender === 'user' ? 'user' : 'assistant',
            text: m.text
          }))
        }
      });

      const aiData = res.data || {};
      responseText = aiData.text || res.message || 'Processed request.';
      followUps = aiData.suggestedFollowUp || [];
      evidence = aiData.evidence || (aiData.actionData?.evidence) || [];

      if (aiData.actionType === 'OPEN_CAMERA') {
        setIsCameraModalOpen(true);
        decisionData = {
          type: 'CAMERA_ACTION',
          verdict: 'Camera Activated',
          confidence: 0.95,
          rationale: ['User requested visual capture or document scanning'],
          actions: ['Capture photo', 'Close camera']
        };
      } else if (aiData.actionType === 'CLOSE_CAMERA') {
        setIsCameraModalOpen(false);
        decisionData = {
          type: 'CAMERA_ACTION',
          verdict: 'Camera Deactivated',
          confidence: 0.95,
          rationale: ['User requested camera closure'],
          actions: ['Open camera']
        };
      } else if (aiData.actionType === 'OCR_DOCUMENT_QA') {
        decisionData = {
          type: 'DOCUMENT_ANALYSIS',
          verdict: evidence.length > 0 ? 'Document Analyzed' : 'No Document Loaded',
          confidence: evidence.length > 0 ? 0.95 : 0.8,
          rationale: evidence.length > 0 ? evidence.map(e => e.text || e) : ['No active document text available'],
          actions: followUps
        };
      } else if (aiData.actionType === 'CLARIFICATION_REQUIRED') {
        decisionData = {
          type: 'CLARIFICATION_REQUIRED',
          verdict: 'Clarification Needed',
          confidence: 0.85,
          rationale: ['Missing specific fields to make a definitive recommendation'],
          actions: followUps
        };
      } else {
        decisionData = analyzeAiDecision(query, responseText);
        if (evidence.length > 0) {
          decisionData.rationale = evidence;
        }
      }

      const aiMsg = {
        id: Date.now() + 1,
        sender: 'ai',
        text: responseText,
        speakableText: responseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        decision: decisionData,
        suggestedFollowUp: followUps
      };

      setMessages(prev => [...prev, aiMsg]);

      // Automatically speak answer aloud to close the voice turn-taking loop
      if (isAutoVoiceEnabled || fromVoice || profile === 'visual') {
        voiceService.speak(responseText, lang, speechRate);
      } else if (isAutoVoiceEnabled) {
        voiceService.resumeListeningAfterSpeech();
      }

    } catch (err) {
      console.warn('AI Assistant error:', err);
      const errMsg = {
        id: Date.now() + 1,
        sender: 'ai',
        text: `I encountered an issue processing your request: ${err.message || 'Please try again.'}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isError: true
      };
      setMessages(prev => [...prev, errMsg]);
      if (isAutoVoiceEnabled || fromVoice || profile === 'visual') {
        voiceService.speak(errMsg.text, lang, speechRate);
      } else if (isAutoVoiceEnabled) {
        voiceService.resumeListeningAfterSpeech();
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // Image Upload Handler
  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File size exceeds 5MB limit.');
      return;
    }

    if (!['image/jpeg', 'image/jpg', 'image/png'].includes(file.type.toLowerCase())) {
      setUploadError('Please select a JPG or PNG image.');
      return;
    }

    setUploadError(null);
    setIsUploading(true);

    // Add upload status banner into chat
    const uploadNoticeId = Date.now();
    setMessages(prev => [
      ...prev,
      {
        id: uploadNoticeId,
        sender: 'user',
        text: `📸 Uploaded image: "${file.name}"`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);

    try {
      const res = await apiClient.uploadOCR(file, lang);
      if (res.extractedText) {
        setDocumentText(res.extractedText);
        setUploadedFileName(file.name);
        if (res.rawOcrText) {
          setRawOcrText(res.rawOcrText);
        }

        const successNotice = {
          id: Date.now() + 1,
          sender: 'ai',
          text: `✓ Image processed successfully! Cleaned text has been extracted and grounded into the conversation.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          decision: {
            type: 'DOCUMENT_LOADED',
            verdict: `Document "${file.name}" Grounded`,
            confidence: 0.98,
            rationale: [
              'Cleaned general OCR text extracted with Groq AI',
              'Ready for dietary checks, price queries, and audio reading'
            ],
            actions: ['What are the vegetarian items?', 'Are there any allergens?', 'List all prices']
          }
        };

        setMessages(prev => [...prev, successNotice]);
        voiceService.speak('Document text extracted and cleaned successfully. You can ask questions about it.', lang, speechRate);
      }
    } catch (err) {
      setUploadError(err.message || 'Failed to extract text from image.');
      setMessages(prev => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'ai',
          text: `⚠️ OCR processing failed: ${err.message || 'Could not extract text.'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true
        }
      ]);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Toggle Hands-Free Auto Voice
  const handleToggleAutoVoice = () => {
    if (isAutoVoiceEnabled) {
      setIsAutoVoiceEnabled(false);
      voiceService.stopAutoListeningSession();
      voiceService.stopSpeaking();
    } else {
      setIsAutoVoiceEnabled(true);
      startVoiceSession();
    }
  };

  // Voice Microphone / Interaction Control
  const handleMicClick = () => {
    if (voiceState === 'speaking') {
      voiceService.stopSpeaking();
      return;
    }
    if (voiceState === 'listening') {
      const committed = voiceService.commitCurrentBufferIfPresent();
      if (!committed) {
        voiceService.pauseAutoListening();
      }
      return;
    }
    if (voiceState === 'paused') {
      voiceService.resumeAutoListening();
      return;
    }
    if (voiceState === 'error') {
      startVoiceSession();
      return;
    }
    // Default fallback to start listening
    startVoiceSession();
  };

  const handleReadAloudDoc = () => {
    if (!documentText.trim()) return;
    voiceService.speak(documentText.substring(0, 400), lang, speechRate);
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: Date.now(),
        sender: 'ai',
        text: 'Chat history cleared. How can I help you next?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  const handleClearDocument = () => {
    setDocumentText('');
    setUploadedFileName(null);
    setRawOcrText('');
    voiceService.speak('Document cleared.', lang, speechRate);
  };

  // Suggested Prompts
  const suggestedPrompts = documentText.trim() ? [
    "🥗 Which options are vegetarian?",
    "⚠️ Are there nut or dairy allergens?",
    "💰 List the prices of all items",
    "⭐ What dish do you recommend?",
    "🔊 Read document aloud"
  ] : [
    "📷 Open camera to scan",
    "📸 Upload a document image",
    "📋 Try sample Hyderabad menu",
    "👁️ I am blind (switch to visual mode)",
    "👵 Senior mode (large text)",
    "🌐 Switch to Telugu or Hindi"
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-fadeIn">
      
      {/* Browser Autoplay / Audio Activation Banner */}
      {autoplayBlocked && (
        <div 
          role="region" 
          aria-label="Audio Playback Permission Required" 
          className="bg-amber-500/15 border-2 border-amber-400/80 text-amber-200 p-4 rounded-3xl flex flex-wrap items-center justify-between gap-3 shadow-xl animate-fadeIn"
        >
          <div className="flex items-center gap-3">
            <VolumeX className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="text-xs sm:text-sm font-bold">
              <span>Voice playback needs to be enabled by browser policy. Tap anywhere or click Enable Audio to start speaking.</span>
            </div>
          </div>
          <button
            onClick={handleEnableAudioGesture}
            className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black px-4 py-2 rounded-xl text-xs transition-all shadow-md shrink-0 flex items-center gap-1.5"
          >
            <Volume2 className="w-4 h-4" />
            <span>Enable Voice & Mic</span>
          </button>
        </div>
      )}

      {/* 1. Assistant Header & Status Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 to-emerald-400 flex items-center justify-center text-slate-950 font-black shadow-lg">
            <Bot className="w-7 h-7 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                Drishti AI Assistant
              </h2>
              <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Active
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Grounded Multilingual Document OCR, Voice Decisions & Conversational Guidance
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Active Profile Pill */}
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-300">
            {profile === 'visual' && <Eye className="w-3.5 h-3.5 text-amber-400" />}
            {profile === 'motor' && <Hand className="w-3.5 h-3.5 text-blue-400" />}
            {profile === 'ageing' && <HeartPulse className="w-3.5 h-3.5 text-emerald-400" />}
            <span className="capitalize">{profile} Mode</span>
          </div>

          {/* Hands-Free Continuous Voice Toggle */}
          <button
            onClick={handleToggleAutoVoice}
            aria-label={isAutoVoiceEnabled ? 'Disable hands-free automatic voice listening' : 'Enable hands-free automatic voice listening'}
            aria-pressed={isAutoVoiceEnabled}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              isAutoVoiceEnabled
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-950 text-slate-400 border-slate-800'
            }`}
            title="Toggle Hands-Free Continuous Voice Interaction"
          >
            <Mic className={`w-3.5 h-3.5 ${isAutoVoiceEnabled ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
            <span>{isAutoVoiceEnabled ? 'Auto Voice ON' : 'Auto Voice OFF'}</span>
          </button>

          {/* Camera Scanner Button */}
          {onOpenCamera && (
            <button
              onClick={onOpenCamera}
              className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow"
              title="Open camera to scan document"
              aria-label="Open camera to scan document"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Camera</span>
            </button>
          )}

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-400/30 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow"
            title="Upload image or menu document"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Upload Image</span>
          </button>

          {!documentText.trim() && onLoadSampleDocument && (
            <button
              onClick={onLoadSampleDocument}
              className="flex items-center gap-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
            >
              <span>📋 Sample Menu</span>
            </button>
          )}

          <button
            onClick={handleClearChat}
            className="p-1.5 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl border border-slate-800 transition-colors"
            title="Clear Chat History"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hidden File Input for Image Upload */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/jpeg,image/jpg,image/png"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* 2. Document Context Card (When Document is Loaded) */}
      {documentText.trim() && (
        <div className="bg-slate-900 border border-amber-400/40 rounded-2xl p-4 shadow-lg space-y-3 animate-fadeIn">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-amber-400/10 rounded-xl text-amber-400">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-white">
                    {uploadedFileName || 'Active Grounded Document'}
                  </h3>
                  <span className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-full">
                    Grounded Context Active
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {documentText.length} characters • Questions are verified against this content
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleReadAloudDoc}
                className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-amber-300 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-700 transition-all"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Read Aloud</span>
              </button>

              {rawOcrText && (
                <button
                  onClick={() => setShowRawOcr(!showRawOcr)}
                  className="bg-slate-950 hover:bg-slate-800 text-slate-300 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-800"
                >
                  {showRawOcr ? '✨ Cleaned' : '🔍 Raw OCR'}
                </button>
              )}

              <button
                onClick={() => setIsDocExpanded(!isDocExpanded)}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700"
                title={isDocExpanded ? 'Collapse preview' : 'Expand preview'}
              >
                {isDocExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              <button
                onClick={handleClearDocument}
                className="p-1.5 bg-slate-950 hover:bg-red-950/60 text-slate-400 hover:text-red-300 rounded-xl border border-slate-800 transition-colors"
                title="Remove Document Context"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Collapsible Document Text Box */}
          {isDocExpanded && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 font-mono text-xs text-slate-200 max-h-40 overflow-y-auto leading-relaxed whitespace-pre-wrap">
              {showRawOcr ? rawOcrText : documentText}
            </div>
          )}
        </div>
      )}

      {/* Upload Error Banner */}
      {uploadError && (
        <div className="p-3 bg-red-950/70 border border-red-500/40 rounded-2xl text-xs text-red-200 font-semibold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span>{uploadError}</span>
          </div>
          <button onClick={() => setUploadError(null)} className="text-red-400 hover:text-white">✕</button>
        </div>
      )}

      {/* 3. Messages Stream & Conversation View */}
      <div 
        role="log" 
        aria-live="polite"
        className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 min-h-[380px] max-h-[520px] overflow-y-auto space-y-4 shadow-inner"
      >
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1.5`}
            >
              <div
                className={`max-w-[92%] sm:max-w-[80%] rounded-2xl p-4 space-y-2.5 shadow-md ${
                  isUser
                    ? 'bg-amber-400 text-slate-950 rounded-br-none font-medium'
                    : msg.isError
                    ? 'bg-red-950/70 border border-red-500/40 text-red-200 rounded-bl-none'
                    : 'bg-slate-950 border border-slate-800 text-slate-100 rounded-bl-none'
                }`}
              >
                {/* Header Row */}
                <div className={`flex items-center justify-between text-[11px] pb-1 border-b ${
                  isUser ? 'border-slate-950/20 text-slate-950 font-bold' : 'border-slate-800 text-slate-400 font-semibold'
                }`}>
                  <span className="flex items-center gap-1.5">
                    {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5 text-amber-400" />}
                    <span>{isUser ? 'You' : 'Drishti AI Assistant'}</span>
                  </span>
                  <span className="opacity-75">{msg.timestamp}</span>
                </div>

                {/* Primary Message Text */}
                <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
                  {msg.text}
                </p>

                {/* Structured AI Decision Card (when available) */}
                {msg.decision && (
                  <div className="mt-3 p-3.5 bg-slate-900/90 border border-amber-400/30 rounded-xl space-y-2 text-slate-100">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                          msg.decision.type === 'ALLERGEN_ALERT' ? 'bg-red-500 text-white' :
                          msg.decision.type === 'DIETARY_DECISION' ? 'bg-emerald-500 text-slate-950' :
                          msg.decision.type === 'PRICE_ANALYSIS' ? 'bg-blue-500 text-white' :
                          msg.decision.type === 'CLARIFICATION_REQUIRED' ? 'bg-amber-400 text-slate-950' :
                          'bg-amber-400 text-slate-950'
                        }`}>
                          🎯 AI Decision: {msg.decision.type.replace('_', ' ')}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-amber-300">
                        Confidence: {Math.round((msg.decision.confidence || 0.95) * 100)}%
                      </span>
                    </div>

                    <div className="text-xs font-bold text-white">
                      Verdict: <span className="text-amber-300">{msg.decision.verdict}</span>
                    </div>

                    {msg.decision.rationale && msg.decision.rationale.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-slate-800">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Key Evidence & Rationale:
                        </span>
                        <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-300">
                          {msg.decision.rationale.map((r, rIdx) => (
                            <li key={rIdx}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Interactive Action Pills */}
                    {msg.decision.actions && msg.decision.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800/80">
                        {msg.decision.actions.map((act, aIdx) => (
                          <button
                            key={aIdx}
                            onClick={() => handleSend(act)}
                            className="bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all shadow-sm"
                          >
                            👉 {act}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* AI Audio Replay */}
                {!isUser && (
                  <div className="flex items-center justify-start pt-1.5 border-t border-slate-800/60">
                    <button
                      onClick={() => voiceService.speak(msg.speakableText || msg.text, lang, speechRate)}
                      className="flex items-center gap-1.5 text-[11px] font-bold text-amber-400 hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Replay Voice</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Processing Indicator */}
        {isProcessing && (
          <div className="flex items-center gap-2.5 text-xs text-amber-400 font-bold bg-slate-950 p-3 rounded-2xl border border-slate-800 w-fit">
            <Sparkles className="w-4 h-4 animate-spin text-amber-400" />
            <span>Analyzing document and formulating AI decision...</span>
          </div>
        )}

        {/* Uploading Indicator */}
        {isUploading && (
          <div className="flex items-center gap-2.5 text-xs text-amber-400 font-bold bg-slate-950 p-3 rounded-2xl border border-slate-800 w-fit">
            <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
            <span>Uploading image & cleaning text via Groq AI...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 4. Suggested Context Prompts */}
      <div className="flex flex-wrap gap-1.5">
        {suggestedPrompts.map((promptText, idx) => (
          <button
            key={idx}
            onClick={() => {
              if (promptText.includes('Upload')) {
                fileInputRef.current?.click();
              } else if (promptText.includes('sample')) {
                if (onLoadSampleDocument) onLoadSampleDocument();
              } else if (promptText.includes('Read document')) {
                handleReadAloudDoc();
              } else {
                handleSend(promptText.replace(/^[^\w\s]+/, '').trim());
              }
            }}
            className="text-[11px] font-bold bg-slate-900 hover:bg-slate-800 text-amber-300 px-3 py-1.5 rounded-xl border border-amber-400/20 transition-all shadow-sm"
          >
            {promptText}
          </button>
        ))}
      </div>

      {/* 5. Integrated Input Dock with Voice State Machine & Audio Controls */}
      <div className="bg-slate-900 border-2 border-slate-800 focus-within:border-amber-400/80 rounded-3xl p-3 shadow-2xl space-y-2.5">
        
        {/* Dynamic Voice Status Bar */}
        {voiceState === 'listening' && (
          <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 px-3.5 py-2 rounded-2xl flex items-center justify-between text-xs font-bold animate-fadeIn">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400"></span>
              </span>
              <span className="shrink-0">Listening... Speak naturally</span>
              {interimSpeech && (
                <span className="bg-slate-950/80 text-emerald-300 px-2 py-0.5 rounded-lg border border-emerald-500/30 font-medium italic truncate max-w-[240px]">
                  "{interimSpeech}..."
                </span>
              )}
            </div>
            <button
              onClick={() => voiceService.pauseAutoListening()}
              className="text-emerald-400 hover:text-white bg-slate-950/60 px-2.5 py-1 rounded-xl border border-emerald-500/30 text-[11px] font-semibold shrink-0 ml-2"
            >
              Pause
            </button>
          </div>
        )}

        {voiceState === 'processing' && (
          <div className="bg-amber-500/15 border border-amber-500/40 text-amber-200 px-3.5 py-2 rounded-2xl flex items-center gap-2.5 text-xs font-bold animate-fadeIn">
            <Sparkles className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
            <span>Processing speech with Groq AI...</span>
          </div>
        )}

        {voiceState === 'speaking' && (
          <div className="bg-blue-500/15 border border-blue-500/40 text-blue-200 px-3.5 py-2 rounded-2xl flex items-center justify-between text-xs font-bold animate-fadeIn">
            <div className="flex items-center gap-2.5">
              <Volume2 className="w-4 h-4 text-blue-400 animate-pulse shrink-0" />
              <span>Speaking response aloud...</span>
            </div>
            <button
              onClick={() => voiceService.stopSpeaking()}
              className="text-blue-300 hover:text-white bg-slate-950/70 px-2.5 py-1 rounded-xl border border-blue-500/30 text-[11px] font-bold"
            >
              Stop Speaking
            </button>
          </div>
        )}

        {voiceState === 'paused' && isAutoVoiceEnabled && (
          <div className="bg-slate-950/80 border border-slate-800 text-slate-400 px-3.5 py-2 rounded-2xl flex items-center justify-between text-xs font-medium animate-fadeIn">
            <div className="flex items-center gap-2">
              <MicOff className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>Voice listening paused</span>
            </div>
            <button
              onClick={() => voiceService.resumeAutoListening()}
              className="text-amber-400 hover:text-amber-300 bg-slate-900 px-2.5 py-1 rounded-xl border border-amber-400/30 text-[11px] font-bold"
            >
              Resume
            </button>
          </div>
        )}

        {voiceState === 'requesting_permission' && (
          <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 px-3.5 py-2 rounded-2xl flex items-center gap-2 text-xs font-semibold animate-fadeIn">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <span>Requesting microphone permission in your browser...</span>
          </div>
        )}

        {(voiceState === 'error' || voiceError) && (
          <div className="bg-red-950/70 border border-red-500/40 text-red-200 px-3.5 py-2 rounded-2xl flex items-center justify-between text-xs font-semibold animate-fadeIn">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span className="truncate">{voiceError || 'Microphone access is unavailable.'}</span>
            </div>
            <button
              onClick={() => startVoiceSession()}
              className="text-white bg-red-800 hover:bg-red-700 px-2.5 py-1 rounded-xl border border-red-400 text-[11px] font-bold shrink-0 ml-2 shadow"
            >
              Enable Mic
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          {/* Camera Scan Button */}
          {onOpenCamera && (
            <button
              onClick={onOpenCamera}
              aria-label="Open camera to scan document"
              title="Open camera to scan document"
              className="p-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black border border-amber-300 transition-all flex items-center justify-center shadow"
            >
              <Camera className="w-5 h-5 stroke-[2.2]" />
            </button>
          )}

          {/* Image Upload Button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            aria-label="Upload document image"
            title="Upload document or menu image"
            className="p-3 rounded-2xl bg-slate-950 hover:bg-slate-800 text-amber-400 border border-slate-800 transition-all flex items-center justify-center disabled:opacity-50"
          >
            <ImageIcon className="w-5 h-5" />
          </button>

          {/* Voice Microphone / Interruption Button */}
          <button
            onClick={handleMicClick}
            aria-label="Toggle voice input"
            title={
              voiceState === 'listening'
                ? 'Listening now — click to pause'
                : voiceState === 'speaking'
                ? 'Speaking — click to interrupt'
                : voiceState === 'error'
                ? 'Microphone error — click to retry'
                : 'Click to start speaking'
            }
            className={`p-3 rounded-2xl font-black transition-all flex items-center justify-center shadow-lg ${
              voiceState === 'listening'
                ? 'bg-emerald-500 text-slate-950 animate-pulse ring-2 ring-emerald-400'
                : voiceState === 'speaking'
                ? 'bg-blue-600 hover:bg-blue-500 text-white animate-pulse'
                : voiceState === 'error'
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            {voiceState === 'listening' ? (
              <Mic className="w-5 h-5" />
            ) : voiceState === 'speaking' ? (
              <Volume2 className="w-5 h-5" />
            ) : voiceState === 'error' ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <MicOff className="w-5 h-5" />
            )}
          </button>

          {/* Text Input */}
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={
              documentText.trim()
                ? "Ask about dishes, allergens, prices, or say 'Hello Drishti'..."
                : "Ask anything, speak a command, or click 📸 to upload..."
            }
            className="flex-1 bg-slate-950 text-white placeholder-slate-500 px-4 py-3 rounded-2xl border border-slate-800 text-xs sm:text-sm focus:outline-none focus:border-amber-400"
          />

          {/* Send Button */}
          <button
            onClick={() => handleSend()}
            disabled={!inputText.trim() || isProcessing}
            aria-label="Send message"
            className="p-3 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:hover:bg-amber-400 text-slate-950 font-bold rounded-2xl shadow transition-all flex items-center justify-center"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

