import React from 'react';

export function ProactiveAssistanceBar({ suggestions = [], message = null, onAction }) {
  if (!message && suggestions.length === 0) return null;

  return (
    <div className="bg-slate-900 border border-amber-400/20 rounded-2xl p-4 shadow-lg space-y-2 animate-fadeIn">
      {message && (
        <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
          <span>{message}</span>
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {suggestions.map((s) => (
            <button
              key={s.id}
              onClick={() => onAction(s.action)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs px-3.5 py-1.5 rounded-xl font-bold transition-all shadow-sm flex items-center gap-1.5 focus:ring-2 focus:ring-amber-400"
            >
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

