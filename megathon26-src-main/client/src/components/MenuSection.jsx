import React from 'react';
import { Search, Filter, Leaf, ShieldAlert, Sparkles, Utensils } from 'lucide-react';
import MenuCard from './MenuCard';
import { translations } from '../data/translations';

export default function MenuSection({
  dishes,
  cart,
  category,
  setCategory,
  vegOnly,
  setVegOnly,
  jainOnly,
  setJainOnly,
  nutFree,
  setNutFree,
  searchQuery,
  setSearchQuery,
  lang,
  profile,
  speechRate,
  onAddToCart,
  onUpdateQuantity,
  onAskAI
}) {
  const t = translations[lang] || translations.en;

  const categories = [
    { id: 'all', label: t.categories.all },
    { id: 'starters', label: t.categories.starters },
    { id: 'mains', label: t.categories.mains },
    { id: 'thali', label: t.categories.thali },
    { id: 'desserts', label: t.categories.desserts }
  ];

  const getCartQty = (dishId) => {
    const item = cart.find(c => c.dish.id === dishId);
    return item ? item.quantity : 0;
  };

  return (
    <section className="space-y-6">
      
      {/* Category Tabs & Dietary Filter Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
        
        {/* Category Selector Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none" role="tablist" aria-label="Menu Categories">
          {categories.map(c => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              role="tab"
              aria-selected={category === c.id}
              className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                category === c.id
                  ? 'bg-amber-400 text-slate-950 shadow-md ring-2 ring-amber-400'
                  : 'bg-slate-950 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Search & Dietary Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
          
          {/* Search Box */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes or ingredients..."
              className="w-full bg-slate-950 text-white placeholder-slate-500 pl-10 pr-4 py-2.5 rounded-2xl border border-slate-800 text-xs sm:text-sm focus:border-amber-400 focus:outline-none"
            />
          </div>

          {/* Dietary Filter Toggles */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setVegOnly(!vegOnly)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold transition-all border ${
                vegOnly
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-500 ring-1 ring-emerald-500'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
              }`}
            >
              <Leaf className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t.vegOnly}</span>
            </button>

            <button
              onClick={() => setJainOnly(!jainOnly)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold transition-all border ${
                jainOnly
                  ? 'bg-purple-950 text-purple-300 border-purple-500 ring-1 ring-purple-500'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span>{t.jainOnly}</span>
            </button>

            <button
              onClick={() => setNutFree(!nutFree)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold transition-all border ${
                nutFree
                  ? 'bg-blue-950 text-blue-300 border-blue-500 ring-1 ring-blue-500'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-blue-400" />
              <span>{t.nutFree}</span>
            </button>
          </div>

        </div>

      </div>

      {/* Dish Grid Header */}
      <div className="flex items-center justify-between px-2">
        <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
          <Utensils className="w-5 h-5 text-amber-400" />
          <span>{t.menuHeader}</span>
          <span className="text-xs font-normal text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
            {dishes.length} items
          </span>
        </h2>
      </div>

      {/* Dish Cards Grid */}
      {dishes.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
          <p className="text-slate-400 font-bold">No dishes match your selected filters.</p>
          <button
            onClick={() => { setCategory('all'); setVegOnly(false); setJainOnly(false); setNutFree(false); setSearchQuery(''); }}
            className="text-amber-400 underline text-xs font-bold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {dishes.map(dish => (
            <MenuCard
              key={dish.id}
              dish={dish}
              lang={lang}
              profile={profile}
              speechRate={speechRate}
              cartQuantity={getCartQty(dish.id)}
              onAddToCart={onAddToCart}
              onUpdateQuantity={onUpdateQuantity}
              onAskAI={onAskAI}
            />
          ))}
        </div>
      )}

    </section>
  );
}

