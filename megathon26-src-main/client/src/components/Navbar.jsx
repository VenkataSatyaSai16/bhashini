import React from 'react';
import { 
  Home, 
  Upload, 
  Bot, 
  Mic, 
  Settings, 
  Eye, 
  Hand, 
  HeartPulse 
} from 'lucide-react';
import { translations } from '../data/translations';

export default function Navbar({
  activeTab,
  setActiveTab,
  profile,
  setProfile,
  lang,
  setLang
}) {
  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'assistant', label: 'AI Assistant', icon: Bot },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-4 py-3 shadow-xl">
      <div className="max-w-7xl mx-auto space-y-3">
        
        {/* Top Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          
          {/* Brand Logo & Title (Clickable Home Action) */}
          <button 
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-3 hover:opacity-90 transition-opacity text-left cursor-pointer"
            title="Drishti AI - Go to Home"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-400 to-emerald-400 flex items-center justify-center text-slate-950 shadow-md">
              <Eye className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                Drishti AI
              </h1>
            </div>
          </button>

          {/* Right Action Tools & Profile Selection */}
          <div className="flex items-center gap-2 flex-wrap">
            
            {/* Accessibility Profile Selection */}
            <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800" role="tablist">
              <button
                onClick={() => setProfile('visual')}
                role="tab"
                aria-selected={profile === 'visual'}
                title="Visual Impairment Mode"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  profile === 'visual'
                    ? 'bg-amber-400 text-slate-950 font-bold shadow'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Eye className="w-4 h-4" />
                <span className="hidden md:inline">Visual</span>
              </button>
              
              <button
                onClick={() => setProfile('motor')}
                role="tab"
                aria-selected={profile === 'motor'}
                title="Hand-Motor Impairment Mode"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  profile === 'motor'
                    ? 'bg-blue-500 text-white font-bold shadow'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Hand className="w-4 h-4" />
                <span className="hidden md:inline">Motor</span>
              </button>
              
              <button
                onClick={() => setProfile('ageing')}
                role="tab"
                aria-selected={profile === 'ageing'}
                title="Ageing Mode"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  profile === 'ageing'
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                <HeartPulse className="w-4 h-4" />
                <span className="hidden md:inline">Ageing</span>
              </button>
            </div>

            {/* Language Switcher */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              {[
                { code: 'en', label: 'EN' },
                { code: 'te', label: 'తెలుగు' },
                { code: 'hi', label: 'हिंदी' }
              ].map(l => (
                <button
                  key={l.code}
                  onClick={() => setLang(l.code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    lang === l.code
                      ? 'bg-slate-800 text-amber-400 border border-amber-400/30 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 5 Core Application Sections Navigation Bar */}
        <nav className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto pt-1 pb-1 border-t border-slate-800/80">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-amber-400 text-slate-950 shadow-md'
                    : 'bg-slate-950/60 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

      </div>
    </header>
  );
}
