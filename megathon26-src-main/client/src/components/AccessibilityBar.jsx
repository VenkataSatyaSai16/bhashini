import React from 'react';
import { Mic, Bot, Eye, Hand, HeartPulse, Sliders } from 'lucide-react';

export default function AccessibilityBar({
  profile,
  onOpenMic,
  onOpenAssistant,
  onOpenSettings
}) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900/90 backdrop-blur-md border-2 border-amber-400/50 p-2 sm:p-2.5 rounded-full shadow-2xl flex items-center gap-3">
      
      {/* Mic trigger button */}
      <button
        onClick={onOpenMic}
        aria-label="Open Voice AI Assistant"
        title="Activate Voice Assistant"
        className="w-12 h-12 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95 focus:ring-4 focus:ring-amber-300"
      >
        <Mic className="w-6 h-6" />
      </button>

      {/* Profile Indicator Badge */}
      <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950 border border-slate-800 text-xs font-bold text-amber-300">
        {profile === 'visual' && <Eye className="w-4 h-4 text-amber-400" />}
        {profile === 'motor' && <Hand className="w-4 h-4 text-blue-400" />}
        {profile === 'ageing' && <HeartPulse className="w-4 h-4 text-emerald-400" />}
        <span className="capitalize">{profile} Mode</span>
      </div>

      {/* AI Assistant Quick Button */}
      <button
        onClick={onOpenAssistant}
        aria-label="Open Drishti AI Assistant"
        title="Open AI Assistant"
        className="w-10 h-10 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-400 flex items-center justify-center border border-slate-700 transition-colors"
      >
        <Bot className="w-5 h-5" />
      </button>

      {/* Settings Button */}
      <button
        onClick={onOpenSettings}
        aria-label="Open Settings and Voice Controls"
        title="Settings & Voice Controls"
        className="w-10 h-10 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center border border-slate-700 transition-colors"
      >
        <Sliders className="w-5 h-5" />
      </button>

    </div>
  );
}

