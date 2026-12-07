import React from 'react';
import { useContextAssistance } from '../hooks/useContextAssistance';
import { ProactiveAssistanceBar } from '../components/ProactiveAssistanceBar';

export function AccessibleHomeView({
  onNavigate,
  onStartVoice,
  onLoadSampleDocument,
  documentText = '',
  lang = 'en',
  profile = 'visual',
  proactiveHelpEnabled = true
}) {
  const { suggestions, message } = useContextAssistance({
    activeTab: 'home',
    documentText,
    lang,
    profile,
    proactiveEnabled: proactiveHelpEnabled
  });

  const handleProactiveAction = (action) => {
    if (action === 'START_VOICE' || action === 'NAV_ASSISTANT' || action === 'NAV_UPLOAD' || action === 'NAV_ASK') {
      onNavigate('assistant');
    } else if (action === 'LOAD_SAMPLE') {
      if (onLoadSampleDocument) onLoadSampleDocument();
      onNavigate('assistant');
    } else if (action === 'NAV_SETTINGS') {
      onNavigate('settings');
    }
  };

  const content = {
    en: {
      tagline: 'Voice-First AI Accessibility Layer',
      headline: 'Interact with documents, dining menus, and images using voice and AI.',
      btnVoice: '🎙️ Open AI Assistant',
      btnUpload: '🤖 Explore Drishti Assistant',
      sampleTitle: 'Or load a sample accessible dining menu:',
      btnSample: 'Load Sample Menu'
    },
    te: {
      tagline: 'వాయిస్-ఫస్ట్ AI యాక్సెసిబిలిటీ లేయర్',
      headline: 'వాయిస్ మరియు AI ద్వారా పత్రాలు మరియు మెనూలను ఉపయోగించండి.',
      btnVoice: '🎙️ AI అసిస్టెంట్ ప్రారంభించండి',
      btnUpload: '🤖 దృష్టి అసిస్టెంట్ తెరవండి',
      sampleTitle: 'ఉదాహరణ మెనూను ఉపయోగించండి:',
      btnSample: 'శాంపిల్ మెనూ'
    },
    hi: {
      tagline: 'वॉयस-फर्स्ट AI एक्सेसिबिलिटी लेयर',
      headline: 'वॉयस और AI के माध्यम से दस्तावेज़ों और मेनू का उपयोग करें।',
      btnVoice: '🎙️ AI सहायक खोलें',
      btnUpload: '🤖 दृष्टि सहायक देखें',
      sampleTitle: 'नमूना मेनू लोड करें:',
      btnSample: 'नमूना मेनू'
    }
  };

  const t = content[lang] || content.en;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Proactive Guidance Bar */}
      <ProactiveAssistanceBar
        suggestions={suggestions}
        message={message}
        onAction={handleProactiveAction}
      />

      {/* Primary Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-10 space-y-6 shadow-xl text-center sm:text-left">
        <div className="inline-flex items-center gap-2 bg-amber-400/10 border border-amber-400/30 px-3 py-1 rounded-full text-xs font-bold text-amber-300">
          {t.tagline} • Mode: {profile.toUpperCase()}
        </div>

        <h1 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight">
          {t.headline}
        </h1>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <button
            onClick={() => onNavigate('assistant')}
            className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold py-4 px-6 rounded-2xl text-base sm:text-lg shadow transition-all"
          >
            <span>{t.btnVoice}</span>
          </button>

          <button
            onClick={() => onNavigate('assistant')}
            className="w-full bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 font-bold py-4 px-6 rounded-2xl text-base sm:text-lg shadow transition-all"
          >
            <span>{t.btnUpload}</span>
          </button>
        </div>
      </div>

      {/* Quick Sample Document Load */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-200">{t.sampleTitle}</h3>
        </div>
        <button
          onClick={() => {
            if (onLoadSampleDocument) onLoadSampleDocument();
            onNavigate('assistant');
          }}
          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-sm shadow"
        >
          {t.btnSample}
        </button>
      </div>
    </div>
  );
}
