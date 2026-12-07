import React, { useState } from 'react';
import { Volume2, Plus, Minus, Flame, ShieldAlert, Sparkles } from 'lucide-react';
import { voiceService } from '../services/voiceService';
import { translations } from '../data/translations';

export default function MenuCard({
  dish,
  lang,
  profile,
  speechRate,
  cartQuantity,
  onAddToCart,
  onUpdateQuantity,
  onAskAI
}) {
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const t = translations[lang] || translations.en;

  const dishName = dish.name[lang] || dish.name.en;
  const dishDesc = dish.description[lang] || dish.description.en;
  const simpleExp = dish.simpleExplanation[lang] || dish.simpleExplanation.en;

  const handleReadAloud = () => {
    if (isPlayingAudio) {
      voiceService.stopSpeaking();
      setIsPlayingAudio(false);
      return;
    }

    const textToRead = `${dishName}. Price ${dish.price} Rupees. Spice level ${dish.spiceLevel}. ${simpleExp}. Ingredients: ${dish.ingredients.join(', ')}.`;
    setIsPlayingAudio(true);
    voiceService.speak(textToRead, lang, speechRate, () => {
      setIsPlayingAudio(false);
    });
  };

  const isMotor = profile === 'motor';

  return (
    <div className={`group rounded-3xl border transition-all duration-200 p-5 flex flex-col justify-between bg-slate-900 ${
      profile === 'visual'
        ? 'border-amber-400/60 bg-slate-900 shadow-xl'
        : 'border-slate-800 hover:border-slate-700 hover:shadow-2xl'
    }`}>
      
      {/* Top Details */}
      <div className="space-y-3">
        
        {/* Badges Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {dish.isVeg && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-500/40 text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                Veg
              </span>
            )}
            {dish.isJain && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-950 text-purple-300 border border-purple-500/40 text-[11px] font-bold">
                Jain
              </span>
            )}
            {dish.isNutFree ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-500/40 text-[11px] font-bold">
                Nut-Free
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-500/40 text-[11px] font-bold">
                <ShieldAlert className="w-3 h-3 text-amber-400" />
                Has Nuts
              </span>
            )}
          </div>

          {/* Spice Rating */}
          <div className="flex items-center gap-1 text-xs font-bold text-amber-400 bg-slate-950 px-2.5 py-1 rounded-full border border-slate-800">
            <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>{dish.spiceLevel}</span>
          </div>
        </div>

        {/* Name & Price */}
        <div className="flex items-start justify-between gap-3 pt-1">
          <h3 className="text-lg font-bold text-white group-hover:text-amber-300 transition-colors">
            {dishName}
          </h3>
          <div className="text-xl font-extrabold text-amber-400 bg-slate-950 px-3 py-1 rounded-xl border border-slate-800">
            ₹{dish.price}
          </div>
        </div>

        {/* Description */}
        <p className="text-xs text-slate-300 leading-relaxed">
          {profile === 'ageing' ? simpleExp : dishDesc}
        </p>

        {/* Ingredients Pills */}
        <div className="flex flex-wrap gap-1 pt-1">
          {dish.ingredients.slice(0, 4).map((ing, idx) => (
            <span key={idx} className="text-[10px] bg-slate-950 text-slate-400 px-2 py-0.5 rounded-md border border-slate-800">
              {ing}
            </span>
          ))}
        </div>
      </div>

      {/* Action Controls Footer */}
      <div className="pt-5 space-y-2 border-t border-slate-800/80 mt-4">
        
        {/* Read Aloud & Ask AI buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleReadAloud}
            aria-label={`Read aloud details for ${dishName}`}
            className={`flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold transition-all border ${
              isMotor ? 'py-3 text-sm' : 'py-2'
            } ${
              isPlayingAudio
                ? 'bg-amber-400 text-slate-950 border-amber-400 animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>{isPlayingAudio ? t.stopReading : t.readAloud}</span>
          </button>

          <button
            onClick={() => onAskAI(dish)}
            className={`flex items-center justify-center gap-1 px-3 rounded-xl text-xs font-bold transition-all bg-slate-950 hover:bg-slate-800 text-amber-300 border border-amber-400/30 ${
              isMotor ? 'py-3 text-sm' : 'py-2'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Ask AI</span>
          </button>
        </div>

        {/* Add to Cart / Quantity controls */}
        {cartQuantity === 0 ? (
          <button
            onClick={() => onAddToCart(dish)}
            className={`w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold rounded-2xl flex items-center justify-center gap-2 shadow-md transition-all focus:ring-4 focus:ring-amber-300 ${
              isMotor ? 'py-4 text-base' : 'py-2.5 text-xs'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>{t.addToCart}</span>
          </button>
        ) : (
          <div className="flex items-center justify-between bg-slate-950 p-1.5 rounded-2xl border border-amber-400/40">
            <button
              onClick={() => onUpdateQuantity(dish.id, -1)}
              aria-label={`Decrease quantity of ${dishName}`}
              className={`bg-slate-800 hover:bg-slate-700 text-white rounded-xl flex items-center justify-center font-bold border border-slate-700 ${
                isMotor ? 'w-12 h-12 text-lg' : 'w-9 h-9 text-sm'
              }`}
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="text-base font-extrabold text-amber-400 px-3">
              {cartQuantity} in Order
            </span>
            <button
              onClick={() => onUpdateQuantity(dish.id, 1)}
              aria-label={`Increase quantity of ${dishName}`}
              className={`bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl flex items-center justify-center font-bold ${
                isMotor ? 'w-12 h-12 text-lg' : 'w-9 h-9 text-sm'
              }`}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}

      </div>
    </div>
  );
}

