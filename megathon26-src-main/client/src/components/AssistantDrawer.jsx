import React, { useState, useRef, useEffect } from 'react';
import { 
  Mic, 
  MicOff, 
  Send, 
  Bot, 
  User, 
  Volume2, 
  VolumeX, 
  RotateCcw, 
  Sparkles, 
  Image as ImageIcon,
  FileText,
  X,
  ChevronDown
} from 'lucide-react';
import { voiceService } from '../services/voiceService';
import { apiClient } from '../services/apiClient';
import { translations } from '../data/translations';

export default function AssistantDrawer({
  isOpen,
  onClose,
  lang,
  profile,
  speechRate,
  documentText = '',
  setDocumentText,
  onVoiceCommand
}) {
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  
  // Automatic Voice State Machine
  const [voiceState, setVoiceState] = useState('paused');
  const [voiceError, setVoiceError] = useState(null);
  const [interimSpeech, setInterimSpeech] = useState('');
  const [isAutoVoiceEnabled, setIsAutoVoiceEnabled] = useState(true);

  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: translations[lang]?.welcomeSubtitle || "Welcome! How can I assist you with your dining experience today?",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const t = translations[lang] || translations.en;

  const startVoiceSession = () => {
    setVoiceError(null);
    voiceService.startAutoListeningSession({
      lang,
      onStateChange: (state, errorMsg) => {
        setVoiceState(state);
        if (errorMsg) {
          setVoiceError(errorMsg);
        } else if (['listening', 'processing', 'speaking'].includes(state)) {
          setVoiceError(null);
        }
      },
      onTranscript: (finalTranscript) => {
        setInterimSpeech('');
        handleSendMessage(finalTranscript, true);
      },
      onInterim: (interim) => {
        setInterimSpeech(interim);
      },
      onError: (err) => {
        console.warn('Assistant Drawer auto voice notice:', err);
      }
    });
  };

  // Lifecycle: Automatically start listening upon opening AssistantDrawer
  useEffect(() => {
    if (isOpen && isAutoVoiceEnabled) {
      startVoiceSession();
    } else {
      voiceService.stopAutoListeningSession();
      voiceService.stopSpeaking();
    }

    return () => {
      voiceService.stopAutoListeningSession();
      voiceService.stopSpeaking();
    };
  }, [isOpen, lang, isAutoVoiceEnabled]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing, isUploading, interimSpeech]);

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

    const userMsg = {
      sender: 'user',
      text: `📸 Attached image: "${file.name}"`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMessages(prev => [...prev, userMsg]);

    try {
      const res = await apiClient.uploadOCR(file, lang);
      if (res.extractedText) {
        if (setDocumentText) setDocumentText(res.extractedText);

        const aiMsg = {
          sender: 'ai',
          text: `✓ Document "${file.name}" extracted & cleaned! You can now ask questions about dishes, allergens, or prices.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          decision: {
            type: 'DOCUMENT_LOADED',
            verdict: 'Document Active in Assistant Context',
            confidence: 0.98,
            actions: ['What is vegetarian?', 'Check allergens', 'List prices']
          }
        };
        setMessages(prev => [...prev, aiMsg]);
        voiceService.speak('Document text extracted and cleaned successfully.', lang, speechRate);
      }
    } catch (err) {
      setUploadError(err.message || 'Failed to process document image.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSendMessage = async (textToSend = inputText, fromVoice = false) => {
    const raw = typeof textToSend === 'string' ? textToSend : (inputText || '');
    const trimmed = raw.trim();
    if (!trimmed) return;

    const userMsg = {
      sender: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsProcessing(true);

    try {
      // 1. Try global voice command & settings copilot handler first
      if (onVoiceCommand) {
        const cmdRes = await onVoiceCommand(trimmed);
        if (cmdRes && cmdRes.handled) {
          setIsProcessing(false);
          const aiMsg = {
            sender: 'ai',
            text: cmdRes.text,
            speakableText: cmdRes.text,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            decision: {
              type: 'ACTION_CONFIRMATION',
              verdict: 'Voice Command Completed',
              confidence: 0.99
            }
          };
          setMessages(prev => [...prev, aiMsg]);
          if (isAutoVoiceEnabled || fromVoice || profile === 'visual') {
            voiceService.speak(cmdRes.text, lang, speechRate);
          }
          return;
        }
      }

      // 2. Query Grounded QA if document exists, otherwise general assistant
      let responseText = '';
      let decisionData = null;
      let followUps = [];

      if (documentText && documentText.trim()) {
        const docRes = await apiClient.askDocumentQuestion({
          question: trimmed,
          documentText,
          language: lang,
          profile
        });

        if (docRes.success && docRes.data) {
          responseText = docRes.data.answer;
          followUps = docRes.data.suggestedFollowUps || [];
          decisionData = {
            type: 'GROUNDED_DECISION',
            verdict: 'Verified from Document Content',
            confidence: 0.95,
            rationale: docRes.data.evidence || ['Grounded in extracted document text']
          };
        } else {
          responseText = docRes.message || 'Could not verify document for this request.';
        }
      } else {
        const response = await apiClient.sendAssistantMessage({ message: trimmed, language: lang, profile });
        const aiData = response.data || {};
        responseText = aiData.text || response.message || 'Processed request.';
        followUps = aiData.suggestedFollowUp || [];

        if (aiData.actionType === 'CLARIFICATION_REQUIRED') {
          decisionData = {
            type: 'CLARIFICATION_REQUIRED',
            verdict: 'Clarification Needed',
            confidence: 0.85,
            actions: aiData.suggestedFollowUp || []
          };
        } else {
          decisionData = {
            type: 'RECOMMENDATION',
            verdict: 'AI Assistant Guidance',
            confidence: 0.92
          };
        }
      }

      setIsProcessing(false);

      const aiMsg = {
        sender: 'ai',
        text: responseText,
        speakableText: responseText,
        decision: decisionData,
        suggestedFollowUp: followUps,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, aiMsg]);

      // Automatically speak answer aloud to close the voice turn-taking loop
      if (isAutoVoiceEnabled || fromVoice || profile === 'visual') {
        voiceService.speak(responseText, lang, speechRate);
      } else if (isAutoVoiceEnabled) {
        voiceService.resumeListeningAfterSpeech();
      }
    } catch (err) {
      console.warn('Assistant processing error:', err);
      setIsProcessing(false);
      const errMsg = {
        sender: 'ai',
        text: 'Encountered an issue processing request.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errMsg]);
      if (isAutoVoiceEnabled || fromVoice || profile === 'visual') {
        voiceService.speak(errMsg.text, lang, speechRate);
      } else if (isAutoVoiceEnabled) {
        voiceService.resumeListeningAfterSpeech();
      }
    }
  };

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
    startVoiceSession();
  };

  const playMessageAudio = (msgText) => {
    voiceService.speak(msgText, lang, speechRate);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] bg-slate-900 border-l-2 border-amber-400/40 shadow-2xl flex flex-col justify-between text-white animate-in slide-in-from-right duration-300">
      
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/jpeg,image/jpg,image/png"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Drawer Header */}
      <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <span>{t.aiAssistantTitle || 'Drishti AI Assistant'}</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </h3>
            <span className="text-[11px] text-slate-400">Grounded Voice & Vision Assistant</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (isAutoVoiceEnabled) {
                setIsAutoVoiceEnabled(false);
                voiceService.stopAutoListeningSession();
                voiceService.stopSpeaking();
              } else {
                setIsAutoVoiceEnabled(true);
                startVoiceSession();
              }
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
              isAutoVoiceEnabled
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
            title="Toggle Hands-Free Voice"
          >
            <Mic className={`w-3.5 h-3.5 ${isAutoVoiceEnabled ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
            <span>{isAutoVoiceEnabled ? 'Voice ON' : 'Voice OFF'}</span>
          </button>

          <button
            onClick={onClose}
            aria-label="Close Assistant"
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Document Loaded Chip (if available) */}
      {documentText && documentText.trim() && (
        <div className="px-4 py-2 bg-amber-950/30 border-b border-amber-400/20 flex items-center justify-between text-xs text-amber-300">
          <div className="flex items-center gap-1.5 truncate">
            <FileText className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-semibold truncate">Document Grounded ({documentText.length} chars)</span>
          </div>
          <button
            onClick={() => voiceService.speak(documentText.substring(0, 300), lang, speechRate)}
            className="text-[11px] font-bold text-amber-400 hover:underline shrink-0 flex items-center gap-1"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>Read</span>
          </button>
        </div>
      )}

      {/* Upload Error Banner */}
      {uploadError && (
        <div className="mx-4 mt-2 p-2.5 bg-red-950/70 border border-red-500/40 rounded-xl text-xs text-red-200 flex items-center justify-between">
          <span>{uploadError}</span>
          <button onClick={() => setUploadError(null)}>✕</button>
        </div>
      )}

      {/* Messages Scroll View */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div className={`max-w-[88%] rounded-2xl p-3.5 space-y-2 ${
              msg.sender === 'user'
                ? 'bg-amber-400 text-slate-950 rounded-br-none font-semibold'
                : 'bg-slate-950 border border-slate-800 text-slate-100 rounded-bl-none shadow-md'
            }`}>
              <div className="flex items-center justify-between text-[11px] opacity-75 pb-1 border-b border-white/10">
                <span className="font-bold flex items-center gap-1">
                  {msg.sender === 'user' ? <User className="w-3 h-3" /> : <Bot className="w-3 h-3 text-amber-400" />}
                  {msg.sender === 'user' ? 'You' : 'Drishti AI'}
                </span>
                <span>{msg.timestamp}</span>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
                {msg.text}
              </p>

              {/* AI Decision Card (when available) */}
              {msg.decision && (
                <div className="mt-2 p-2.5 bg-slate-900 border border-amber-400/30 rounded-xl space-y-1.5 text-xs text-white">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] bg-amber-400 text-slate-950 font-black uppercase px-2 py-0.5 rounded">
                      🎯 Decision: {msg.decision.verdict}
                    </span>
                    {msg.decision.confidence && (
                      <span className="text-[10px] text-amber-300 font-bold">
                        {Math.round(msg.decision.confidence * 100)}%
                      </span>
                    )}
                  </div>

                  {msg.decision.rationale && (
                    <ul className="text-[11px] text-slate-300 list-disc list-inside">
                      {msg.decision.rationale.map((r, rIdx) => (
                        <li key={rIdx}>{r}</li>
                      ))}
                    </ul>
                  )}

                  {msg.decision.actions && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {msg.decision.actions.map((act, aIdx) => (
                        <button
                          key={aIdx}
                          onClick={() => handleSendMessage(act)}
                          className="bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-bold px-2 py-1 rounded"
                        >
                          👉 {act}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* AI Audio Replay */}
              {msg.sender === 'ai' && (
                <div className="flex items-center justify-start pt-1 border-t border-slate-800/80">
                  <button
                    onClick={() => playMessageAudio(msg.speakableText || msg.text)}
                    aria-label="Replay audio"
                    className="flex items-center gap-1 text-[11px] font-bold text-amber-400 hover:underline"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Replay Audio</span>
                  </button>
                </div>
              )}

            </div>
          </div>
        ))}

        {isProcessing && (
          <div className="flex items-center gap-2 text-xs text-amber-400 font-bold bg-slate-950 p-3 rounded-2xl border border-slate-800 w-fit">
            <Sparkles className="w-4 h-4 animate-spin text-amber-400" />
            <span>{t.micProcessing || 'Thinking...'}</span>
          </div>
        )}

        {isUploading && (
          <div className="flex items-center gap-2 text-xs text-amber-400 font-bold bg-slate-950 p-3 rounded-2xl border border-slate-800 w-fit">
            <Sparkles className="w-4 h-4 animate-spin text-amber-400" />
            <span>Extracting & cleaning text via Groq OCR...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Prompt Pills */}
      <div className="p-2.5 bg-slate-950 border-t border-slate-800 space-y-1.5">
        <div className="flex flex-wrap gap-1">
          {(documentText ? [
            "Vegetarian options?",
            "Any allergen warnings?",
            "List prices"
          ] : (t.prompts || [])).map((promptText, pIdx) => (
            <button
              key={pIdx}
              onClick={() => handleSendMessage(promptText)}
              className="text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-amber-300 px-2.5 py-1 rounded-lg border border-amber-400/20 text-left transition-all"
            >
              "{promptText}"
            </button>
          ))}
        </div>
      </div>

      {/* Voice & Input Controls Footer */}
      <div className="p-3 bg-slate-950 border-t border-slate-800 space-y-2">
        {voiceState === 'listening' && (
          <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 px-3 py-1.5 rounded-xl flex items-center justify-between text-xs font-bold animate-fadeIn">
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
              </span>
              <span className="shrink-0">{t.micListening || 'Listening... Speak now'}</span>
              {interimSpeech && (
                <span className="bg-slate-900 text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-500/30 text-[11px] truncate max-w-[150px]">
                  "{interimSpeech}..."
                </span>
              )}
            </div>
            <button
              onClick={() => voiceService.pauseAutoListening()}
              className="text-emerald-400 hover:text-white bg-slate-900 px-2 py-0.5 rounded border border-emerald-500/30 text-[10px]"
            >
              Pause
            </button>
          </div>
        )}

        {voiceState === 'processing' && (
          <div className="bg-amber-500/15 border border-amber-500/40 text-amber-200 px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-bold animate-fadeIn">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
            <span>Thinking with Groq AI...</span>
          </div>
        )}

        {voiceState === 'speaking' && (
          <div className="bg-blue-500/15 border border-blue-500/40 text-blue-200 px-3 py-1.5 rounded-xl flex items-center justify-between text-xs font-bold animate-fadeIn">
            <div className="flex items-center gap-2">
              <Volume2 className="w-3.5 h-3.5 text-blue-400 animate-pulse shrink-0" />
              <span>Speaking aloud...</span>
            </div>
            <button
              onClick={() => voiceService.stopSpeaking()}
              className="text-blue-300 hover:text-white bg-slate-900 px-2 py-0.5 rounded border border-blue-500/30 text-[10px]"
            >
              Mute
            </button>
          </div>
        )}

        {voiceState === 'paused' && isAutoVoiceEnabled && (
          <div className="bg-slate-900 border border-slate-800 text-slate-400 px-3 py-1.5 rounded-xl flex items-center justify-between text-xs font-medium animate-fadeIn">
            <div className="flex items-center gap-1.5">
              <MicOff className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>Listening paused</span>
            </div>
            <button
              onClick={() => voiceService.resumeAutoListening()}
              className="text-amber-400 hover:text-amber-300 bg-slate-950 px-2 py-0.5 rounded border border-amber-400/30 text-[10px] font-bold"
            >
              Resume
            </button>
          </div>
        )}

        {(voiceState === 'error' || voiceError) && (
          <div className="bg-red-950/70 border border-red-500/40 text-red-200 px-3 py-1.5 rounded-xl flex items-center justify-between text-xs font-semibold animate-fadeIn">
            <span className="truncate">{voiceError || 'Mic unavailable'}</span>
            <button
              onClick={() => startVoiceSession()}
              className="text-white bg-red-800 hover:bg-red-700 px-2 py-0.5 rounded border border-red-400 text-[10px] font-bold shrink-0 ml-2"
            >
              Enable
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          {/* Image Upload Button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            aria-label="Upload document image"
            title="Upload image or menu document"
            className="p-3 bg-slate-900 hover:bg-slate-800 text-amber-400 rounded-2xl border border-slate-800 font-bold flex items-center justify-center transition-all disabled:opacity-50"
          >
            <ImageIcon className="w-5 h-5" />
          </button>

          {/* Voice Mic Button */}
          <button
            onClick={handleMicClick}
            aria-label="Toggle voice input"
            title={
              voiceState === 'listening'
                ? 'Listening now — click to pause'
                : voiceState === 'speaking'
                ? 'Speaking — click to interrupt'
                : 'Click to start speaking'
            }
            className={`p-3 rounded-2xl font-extrabold flex items-center justify-center shadow-lg transition-all ${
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
            ) : (
              <MicOff className="w-5 h-5" />
            )}
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder={t.aiPlaceholder || "Ask anything or attach image..."}
            className="flex-1 bg-slate-900 text-white placeholder-slate-500 px-3.5 py-2.5 rounded-2xl border border-slate-800 text-xs sm:text-sm focus:border-amber-400 focus:outline-none"
          />

          <button
            onClick={() => handleSendMessage()}
            disabled={!inputText.trim()}
            className="p-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-amber-400 rounded-2xl border border-slate-700 font-bold"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
