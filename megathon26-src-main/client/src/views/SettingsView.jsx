import React, { useState, useEffect } from 'react';
import { voiceService } from '../services/voiceService';
import { apiClient } from '../services/apiClient';
import { SUPPORTED_WAKE_LANGUAGES, getDefaultWakePhrase } from '../utils/wakeWordUtils';
import {
  fetchUserMemories,
  saveUserMemory,
  confirmUserMemory,
  deleteUserMemory,
  clearAllUserMemories,
  togglePersonalizationStatus
} from '../services/memoryService';
import {
  fetchUserPermissions,
  updateUserPermissions,
  fetchAuditLogs
} from '../services/securityService';

export function SettingsView({
  profile,
  setProfile,
  lang,
  setLang,
  textScale,
  setTextScale,
  speechRate,
  setSpeechRate,
  highContrast,
  setHighContrast,
  proactiveHelpEnabled,
  setProactiveHelpEnabled,
  wakeWordEnabled = false,
  setWakeWordEnabled,
  wakeWordPhrase = 'Hello Drishti',
  setWakeWordPhrase,
  wakeWordLang = 'en',
  setWakeWordLang,
  wakeWordStatus = 'disabled',
  saveWakeWordConfig,
  resetWakeWordConfig
}) {
  const [enabledState, setEnabledState] = useState(Boolean(wakeWordEnabled));
  const [phraseInput, setPhraseInput] = useState(() => {
    return wakeWordPhrase || localStorage.getItem('drishti_wakeword_phrase') || 'Hello Drishti';
  });
  const [selectedLang, setSelectedLang] = useState(wakeWordLang);
  const [testFeedback, setTestFeedback] = useState(null);
  const [isTesting, setIsTesting] = useState(false);

  // Unified Voice Controls & Intent Tester State
  const [voiceTestCommand, setVoiceTestCommand] = useState('');
  const [voiceParsedResult, setVoiceParsedResult] = useState(null);
  const [isVoiceTestingMic, setIsVoiceTestingMic] = useState(false);
  const [commandCategoryFilter, setCommandCategoryFilter] = useState('all');

  useEffect(() => {
    setEnabledState(Boolean(wakeWordEnabled));
  }, [wakeWordEnabled]);

  const handleToggleEnabled = () => {
    const nextState = !enabledState;
    setEnabledState(nextState);
    if (saveWakeWordConfig) {
      saveWakeWordConfig({
        enabled: nextState,
        phrase: phraseInput,
        lang: selectedLang
      });
    }
  };

  const handleLangChange = (newLang) => {
    setSelectedLang(newLang);
    const isCurrentDefault = Object.values({ en: 'Hello Drishti', te: 'హలో దృష్టి', hi: 'नमस्ते दृष्टि' }).includes(phraseInput);
    const targetPhrase = (isCurrentDefault || !phraseInput.trim()) ? getDefaultWakePhrase(newLang) : phraseInput;
    if (isCurrentDefault || !phraseInput.trim()) {
      setPhraseInput(targetPhrase);
    }
    if (saveWakeWordConfig) {
      saveWakeWordConfig({
        enabled: enabledState,
        phrase: targetPhrase,
        lang: newLang
      });
    }
  };

  const handleSave = () => {
    const finalPhrase = (phraseInput && phraseInput.trim()) ? phraseInput.trim() : getDefaultWakePhrase(selectedLang);
    if (saveWakeWordConfig) {
      saveWakeWordConfig({
        enabled: enabledState,
        phrase: finalPhrase,
        lang: selectedLang
      });
      setTestFeedback({
        type: 'success',
        text: `✓ Voice wake settings saved! Wake phrase: "${finalPhrase}"`
      });
    }
  };

  const handleReset = () => {
    if (resetWakeWordConfig) {
      const defaultP = resetWakeWordConfig(selectedLang);
      setPhraseInput(defaultP);
      setTestFeedback({
        type: 'info',
        text: `✓ Reset wake phrase to default for ${selectedLang.toUpperCase()}: "${defaultP}"`
      });
    } else {
      const defaultP = getDefaultWakePhrase(selectedLang);
      setPhraseInput(defaultP);
    }
  };

  const handleTest = () => {
    setIsTesting(true);
    setTestFeedback({
      type: 'info',
      text: `🎙️ Listening for 5s... Speak your wake phrase: "${phraseInput}"`
    });

    voiceService.testWakePhrase({
      phrase: phraseInput,
      lang: selectedLang,
      onResult: (res) => {
        setIsTesting(false);
        setTestFeedback({
          type: res.success ? 'success' : 'error',
          text: res.message
        });
      }
    });
  };

  const handleVoiceTestCommand = async (cmd = voiceTestCommand) => {
    if (!cmd.trim()) return;
    try {
      const res = await apiClient.parseVoiceIntent({ commandText: cmd, language: lang });
      if (res.success) {
        setVoiceParsedResult(res.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleVoiceMicTest = () => {
    if (isVoiceTestingMic) {
      voiceService.stopListening();
      setIsVoiceTestingMic(false);
      return;
    }

    setIsVoiceTestingMic(true);
    voiceService.startListening(
      (transcript) => {
        setVoiceTestCommand(transcript);
        setIsVoiceTestingMic(false);
        handleVoiceTestCommand(transcript);
      },
      (err) => {
        setIsVoiceTestingMic(false);
      },
      lang
    );
  };

  const commandsList = [
    { category: 'Navigation', en: '"Go to Home" / "Home"', te: '"మొదటి పేజీ"', hi: '"होम"', action: 'Navigates to Accessible Home' },
    { category: 'Navigation', en: '"Open AI Assistant" / "Ask AI"', te: '"అసిస్టెంట్"', hi: '"सहायक"', action: 'Opens Drishti AI Assistant & Chat' },
    { category: 'Navigation', en: '"Settings" / "Profile"', te: '"సెట్టింగ్స్"', hi: '"सेटिंग्स"', action: 'Opens Accessibility & Voice Settings' },
    { category: 'Document Reading', en: '"Read Document" / "Read page"', te: '"కంటెంట్ చదువు"', hi: '"पढ़ो"', action: 'Reads active document text aloud' },
    { category: 'Document Reading', en: '"Read answer" / "Repeat"', te: '"మళ్లీ చెప్పు"', hi: '"फिर से बताओ"', action: 'Replays the last AI answer' },
    { category: 'Controls', en: '"Pause" / "Stop"', te: '"ఆపు"', hi: '"रुकिए"', action: 'Pauses active text-to-speech output' },
    { category: 'Controls', en: '"Resume" / "Play"', te: '"చూపించు"', hi: '"चालू"', action: 'Resumes text-to-speech audio' },
    { category: 'Preferences', en: '"Change language to Telugu / Hindi"', te: '"భాష మార్చు"', hi: '"भाषा बदलो"', action: 'Switches UI & voice language' },
    { category: 'Preferences', en: '"Faster" / "Slower"', te: '"వేగంగా / నెమ్మదిగా"', hi: '"तेज़ / धीमा"', action: 'Adjusts speech playback rate' },
    { category: 'Display', en: '"Make text bigger / smaller"', te: '"పెద్ద అక్షరాలు / చిన్న అక్షరాలు"', hi: '"बड़े शब्द / छोटे शब्द"', action: 'Scales typography size' },
    { category: 'Display', en: '"High contrast"', te: '"కంట్రాస్ట్"', hi: '"कंट्रास्ट"', action: 'Toggles high-contrast theme' },
  ];

  const filteredCommands = commandCategoryFilter === 'all' 
    ? commandsList 
    : commandsList.filter(c => c.category.toLowerCase() === commandCategoryFilter.toLowerCase());

  const categories = ['all', 'Navigation', 'Document Reading', 'Controls', 'Preferences', 'Display'];

  const profiles = [
    {
      id: 'visual',
      title: '👁️ Visual Impairment',
      desc: 'Screen reader live regions, high contrast focus rings, and auto voice prompts.'
    },
    {
      id: 'motor',
      title: '🖐️ Hand-Motor Impairment',
      desc: 'Enlarged touch targets (>56px), generous spacing, and keyboard shortcuts.'
    },
    {
      id: 'ageing',
      title: '👵 Ageing & Senior Care',
      desc: 'Larger typography (1.4x), slow speech rate (0.75x), and simplified controls.'
    }
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Accessibility Settings & Preferences</h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Customize profiles, language preference, custom voice wake phrases, and audio assistance.
        </p>
      </div>

      {/* 1. Target Accessibility Profiles */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
          1. Accessibility Profile
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {profiles.map((p) => {
            const isSelected = profile === p.id;
            return (
              <button
                key={p.id}
                onClick={() => setProfile(p.id)}
                className={`p-5 rounded-2xl border-2 text-left transition-all flex flex-col justify-between space-y-2 ${
                  isSelected
                    ? 'bg-amber-400/10 border-amber-400 text-white shadow-lg'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm sm:text-base">{p.title}</span>
                    {isSelected && <span className="text-[10px] bg-amber-400 text-slate-950 font-bold px-2 py-0.5 rounded-full uppercase">Active</span>}
                  </div>
                  <p className="text-xs text-slate-400">{p.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Application Language Selection */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
          2. Application Language Preference
        </h3>

        <div className="grid grid-cols-3 gap-3 max-w-lg">
          {[
            { code: 'en', label: 'English' },
            { code: 'te', label: 'తెలుగు' },
            { code: 'hi', label: 'हिंदी' }
          ].map((item) => (
            <button
              key={item.code}
              onClick={() => setLang(item.code)}
              className={`py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm border transition-all ${
                lang === item.code
                  ? 'bg-amber-400 text-slate-950 border-amber-400 shadow'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Voice Controls, Intent Recognition & Command Reference */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <span>🎙️ Voice Controls & Natural Intent Recognition Engine</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Drishti uses an explicit deterministic intent engine to translate natural voice and typed commands into actions.
          </p>
        </div>

        {/* Interactive Command Tester */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
            Test Natural Voice Intent Parser
          </h4>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <input
              type="text"
              value={voiceTestCommand}
              onChange={(e) => setVoiceTestCommand(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleVoiceTestCommand()}
              placeholder="Speak or type a command (e.g. 'open assistant', 'read document', 'make text bigger')..."
              className="flex-1 bg-slate-900 text-white px-4 py-2.5 rounded-xl border border-slate-800 focus:border-amber-400 text-xs sm:text-sm font-medium"
            />

            <button
              onClick={handleVoiceMicTest}
              className={`p-2.5 rounded-xl font-bold transition-all ${
                isVoiceTestingMic ? 'bg-red-500 text-white animate-pulse' : 'bg-slate-800 text-amber-400 border border-amber-400/30'
              }`}
              title="Test microphone input"
            >
              <span>🎙️</span>
            </button>

            <button
              onClick={() => handleVoiceTestCommand()}
              className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs sm:text-sm shadow"
            >
              Parse Intent
            </button>
          </div>

          {voiceParsedResult && (
            <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-800 font-mono text-xs text-emerald-400 space-y-1">
              <div>✓ Detected Intent: <span className="font-bold text-white">{voiceParsedResult.intent}</span></div>
              {voiceParsedResult.target && <div>Target Destination: <span className="text-amber-300">{voiceParsedResult.target}</span></div>}
              {voiceParsedResult.direction && <div>Direction: <span className="text-amber-300">{voiceParsedResult.direction}</span></div>}
              {voiceParsedResult.profile && <div>Profile: <span className="text-amber-300">{voiceParsedResult.profile}</span></div>}
              {voiceParsedResult.lang && <div>Language: <span className="text-amber-300">{voiceParsedResult.lang}</span></div>}
              <div>Confidence: {(voiceParsedResult.confidence * 100).toFixed(0)}%</div>
            </div>
          )}
        </div>

        {/* Supported Voice Commands Reference Table */}
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Supported Spoken Voice Commands
            </h4>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCommandCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    commandCategoryFilter.toLowerCase() === cat.toLowerCase()
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  {cat === 'all' ? 'All Commands' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-950 border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Category</th>
                  <th className="py-2.5 px-3 font-semibold">English Phrase</th>
                  <th className="py-2.5 px-3 font-semibold">Telugu (తెలుగు)</th>
                  <th className="py-2.5 px-3 font-semibold">Hindi (हिंदी)</th>
                  <th className="py-2.5 px-3 font-semibold">Action Triggered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                {filteredCommands.map((cmd, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/40 transition-colors text-slate-300">
                    <td className="py-2.5 px-3 font-bold text-amber-400/90">{cmd.category}</td>
                    <td className="py-2.5 px-3 font-medium text-white">{cmd.en}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-300">{cmd.te}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-300">{cmd.hi}</td>
                    <td className="py-2.5 px-3 text-slate-400">{cmd.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. Optional Multilingual Wake Phrase Settings */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span>🗣️ Hands-Free Voice Wake Phrase</span>
              <span className="text-[10px] bg-slate-800 text-amber-300 font-semibold px-2 py-0.5 rounded-md">Optional</span>
            </h3>
            <p className="text-xs text-slate-400">
              Configure hands-free voice wake detection in English, Telugu, or Hindi. Disabled by default.
            </p>
          </div>

          {/* Status Badge Indicator */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">Status:</span>
            {wakeWordStatus === 'disabled' && (
              <span className="bg-slate-800 text-slate-400 font-bold text-xs px-3 py-1 rounded-full border border-slate-700">
                ⚪ Disabled
              </span>
            )}
            {wakeWordStatus === 'ready' && (
              <span className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-bold text-xs px-3 py-1 rounded-full">
                🟢 Ready
              </span>
            )}
            {wakeWordStatus === 'listening' && (
              <span className="bg-amber-400 text-slate-950 font-black text-xs px-3 py-1 rounded-full animate-pulse">
                🎙️ Listening...
              </span>
            )}
            {wakeWordStatus === 'unavailable' && (
              <span className="bg-red-950 border border-red-500/40 text-red-300 font-bold text-xs px-3 py-1 rounded-full">
                ⚠️ Browser Unavailable
              </span>
            )}
          </div>
        </div>

        {/* Wake Phrase Activation Toggle */}
        <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
          <div>
            <span className="text-sm font-bold text-slate-200 block">Wake Phrase Activation</span>
            <span className="text-xs text-slate-400 block">Listen continuously for your custom wake phrase while active</span>
          </div>
          <button
            onClick={handleToggleEnabled}
            className={`w-12 h-7 flex items-center rounded-full p-1 transition-colors ${
              enabledState ? 'bg-amber-400 justify-end' : 'bg-slate-800 justify-start border border-slate-700'
            }`}
          >
            <div className="w-5 h-5 rounded-full bg-slate-950" />
          </button>
        </div>

        {/* Wake Phrase Input & Language Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Custom Phrase Input */}
          <div className="space-y-1.5">
            <label htmlFor="custom-wake-phrase-input" className="block text-xs font-bold text-amber-300 uppercase">
              Custom Wake Phrase
            </label>
            <input
              id="custom-wake-phrase-input"
              type="text"
              value={phraseInput}
              onChange={(e) => setPhraseInput(e.target.value)}
              onBlur={handleSave}
              placeholder="e.g. Hello Drishti / హలో దృష్టి / नमस्ते दृष्टि"
              className="w-full bg-slate-950 text-white px-4 py-2.5 rounded-xl border border-slate-800 focus:border-amber-400 text-sm font-medium"
            />
          </div>

          {/* Recognition Language Selector */}
          <div className="space-y-1.5">
            <label htmlFor="wake-phrase-lang-select" className="block text-xs font-bold text-amber-300 uppercase">
              Recognition Language Locale
            </label>
            <select
              id="wake-phrase-lang-select"
              value={selectedLang}
              onChange={(e) => handleLangChange(e.target.value)}
              className="w-full bg-slate-950 text-white px-4 py-2.5 rounded-xl border border-slate-800 focus:border-amber-400 text-sm font-medium"
            >
              {SUPPORTED_WAKE_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} (Default: "{l.defaultPhrase}")
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Action Buttons: Test, Save, Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <div className="flex items-center gap-2">
            <button
              onClick={handleTest}
              disabled={isTesting}
              className="bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold px-4 py-2 rounded-xl text-xs border border-amber-400/30 transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              <span>{isTesting ? '🎙️ Testing...' : '🎙️ Test Wake Phrase'}</span>
            </button>

            <button
              onClick={handleReset}
              className="bg-slate-950 hover:bg-slate-800 text-slate-300 font-medium px-3.5 py-2 rounded-xl text-xs border border-slate-800 transition-all"
            >
              🔄 Reset to Default
            </button>
          </div>

          <button
            onClick={handleSave}
            className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-5 py-2 rounded-xl text-xs shadow transition-all"
          >
            💾 Save Voice Settings
          </button>
        </div>

        {/* Test / Feedback Message Banner */}
        {testFeedback && (
          <div className={`p-3 rounded-xl text-xs font-semibold ${
            testFeedback.type === 'error' ? 'bg-red-950/70 border border-red-500/40 text-red-300' :
            testFeedback.type === 'success' ? 'bg-emerald-950/70 border border-emerald-500/40 text-emerald-300' :
            'bg-slate-950 border border-slate-800 text-amber-300'
          }`}>
            {testFeedback.text}
          </div>
        )}
      </div>

      {/* 5. Display & Proactive Guidance Adjustments */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
        <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
          5. Proactive Assistance & Sound Adjustments
        </h3>

        {/* Proactive Guidance Toggle */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <span className="text-sm font-bold text-white block">Proactive Suggestions</span>
            <span className="text-xs text-slate-400 block">Show contextual next-step suggestion pills on views</span>
          </div>
          <button
            onClick={() => setProactiveHelpEnabled(!proactiveHelpEnabled)}
            className={`w-12 h-7 flex items-center rounded-full p-1 transition-colors ${
              proactiveHelpEnabled ? 'bg-amber-400 justify-end' : 'bg-slate-800 justify-start border border-slate-700'
            }`}
          >
            <div className="w-5 h-5 rounded-full bg-slate-950" />
          </button>
        </div>

        {/* Text Scale Slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-bold text-slate-300">
            <span>Text Scale:</span>
            <span className="text-amber-400">{Math.round(textScale * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.9"
            max="1.5"
            step="0.05"
            value={textScale}
            onChange={(e) => setTextScale(parseFloat(e.target.value))}
            className="w-full accent-amber-400 bg-slate-950 rounded-lg cursor-pointer h-2"
          />
        </div>

        {/* Speech Rate Slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-bold text-slate-300">
            <span>Voice Speech Speed:</span>
            <span className="text-amber-400">{speechRate}x</span>
          </div>
          <input
            type="range"
            min="0.6"
            max="1.4"
            step="0.05"
            value={speechRate}
            onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
            className="w-full accent-amber-400 bg-slate-950 rounded-lg cursor-pointer h-2"
          />
        </div>
      </div>

      {/* 5. Personalization & Persistent User Memory */}
      <MemorySettingsCard />

      {/* 6. Security, Risk Policies & Server Audit Trail */}
      <SecuritySettingsCard />
    </div>
  );
}

function MemorySettingsCard() {
  const [memories, setMemories] = useState([]);
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
  const [selectedDomain, setSelectedDomain] = useState('all');
  const [loading, setLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  // New Memory Form State
  const [newDomain, setNewDomain] = useState('food');
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');

  const loadMemories = async () => {
    setLoading(true);
    const data = await fetchUserMemories('guest_user', selectedDomain);
    setMemories(data.memories || []);
    setPersonalizationEnabled(Boolean(data.personalizationEnabled));
    setLoading(false);
  };

  useEffect(() => {
    loadMemories();
  }, [selectedDomain]);

  const handleTogglePersonalization = async () => {
    const nextState = !personalizationEnabled;
    setPersonalizationEnabled(nextState);
    await togglePersonalizationStatus('guest_user', nextState);
  };

  const handleConfirm = async (id, confirm) => {
    await confirmUserMemory(id, 'guest_user', confirm);
    await loadMemories();
  };

  const handleDelete = async (id) => {
    await deleteUserMemory(id, 'guest_user');
    await loadMemories();
  };

  const handleClearAll = async () => {
    if (window.confirm('Are you sure you want to clear all saved user memories?')) {
      await clearAllUserMemories('guest_user', selectedDomain);
      await loadMemories();
    }
  };

  const handleAddMemory = async (e) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;

    await saveUserMemory({
      userId: 'guest_user',
      domain: newDomain,
      key: newKey.trim(),
      value: newValue.trim(),
      source: 'EXPLICIT_USER',
      provenance: 'Manually added in Settings UI'
    });

    setNewKey('');
    setNewValue('');
    setShowAddForm(false);
    await loadMemories();
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div>
          <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
            6. Personalization & Persistent User Memory
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Drishti remembers preferences with consent to personalize dining, shopping, accessibility, and travel.
          </p>
        </div>
        <button
          onClick={handleTogglePersonalization}
          className={`w-12 h-7 flex items-center rounded-full p-1 transition-colors ${
            personalizationEnabled ? 'bg-amber-400 justify-end' : 'bg-slate-800 justify-start border border-slate-700'
          }`}
          aria-label="Toggle Personalization"
        >
          <div className="w-5 h-5 rounded-full bg-slate-950" />
        </button>
      </div>

      {!personalizationEnabled && (
        <div className="bg-amber-950/40 border border-amber-500/30 p-3.5 rounded-xl text-xs text-amber-300">
          ⚠️ Personalization is currently disabled. Saved memories will not be used to customize responses until enabled.
        </div>
      )}

      {/* Domain Filters & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['all', 'food', 'ecommerce', 'accessibility', 'travel', 'general'].map((dom) => (
            <button
              key={dom}
              onClick={() => setSelectedDomain(dom)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all ${
                selectedDomain === dom
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {dom === 'all' ? 'All Domains' : dom}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-3 py-1.5 rounded-xl text-xs shadow transition-all"
          >
            {showAddForm ? '❌ Cancel' : '➕ Add Memory'}
          </button>
          {memories.length > 0 && (
            <button
              onClick={handleClearAll}
              className="bg-red-950/60 hover:bg-red-900/60 text-red-300 font-medium px-3 py-1.5 rounded-xl text-xs border border-red-500/30 transition-all"
            >
              🗑️ Clear All
            </button>
          )}
        </div>
      </div>

      {/* Add Memory Modal/Form */}
      {showAddForm && (
        <form onSubmit={handleAddMemory} className="bg-slate-950 border border-amber-400/30 p-4 rounded-xl space-y-3">
          <h4 className="text-xs font-bold text-amber-300 uppercase">Add New Memory Preference</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Domain</label>
              <select
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                className="w-full bg-slate-900 text-white px-3 py-2 rounded-lg border border-slate-800 text-xs font-medium"
              >
                <option value="food">Food & Dining</option>
                <option value="ecommerce">E-Commerce</option>
                <option value="accessibility">Accessibility</option>
                <option value="travel">Travel</option>
                <option value="general">General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Key Name</label>
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="e.g. dietary_preference, shoe_size"
                className="w-full bg-slate-900 text-white px-3 py-2 rounded-lg border border-slate-800 text-xs font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Value</label>
              <input
                type="text"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder="e.g. vegetarian, UK 8, nut_allergy"
                className="w-full bg-slate-900 text-white px-3 py-2 rounded-lg border border-slate-800 text-xs font-medium"
              />
            </div>
          </div>
          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-4 py-1.5 rounded-lg text-xs"
            >
              Save Memory
            </button>
          </div>
        </form>
      )}

      {/* Memory Items List */}
      {loading ? (
        <div className="text-center py-6 text-xs text-slate-400">Loading user memories...</div>
      ) : memories.length === 0 ? (
        <div className="text-center py-6 bg-slate-950/60 rounded-xl border border-slate-800 text-xs text-slate-400">
          No saved memories found for {selectedDomain === 'all' ? 'any domain' : selectedDomain}. Add a memory or speak to Drishti!
        </div>
      ) : (
        <div className="space-y-2.5">
          {memories.map((mem) => {
            const valDisplay = typeof mem.value === 'object' ? (mem.value.type || mem.value.val || JSON.stringify(mem.value)) : String(mem.value);
            const isProposed = mem.status === 'PROPOSED';

            return (
              <div
                key={mem.id}
                className={`p-3.5 rounded-xl border transition-all flex flex-wrap items-center justify-between gap-3 ${
                  isProposed
                    ? 'bg-amber-950/20 border-amber-500/40 text-amber-200'
                    : 'bg-slate-950 border-slate-800 text-white'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-xs text-white">{mem.key}</span>
                    <span className="bg-slate-800 text-amber-300 text-[10px] font-bold uppercase px-2 py-0.5 rounded">
                      {mem.domain}
                    </span>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                      isProposed ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    }`}>
                      {isProposed ? 'Proposed Suggestion' : 'Confirmed'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 font-medium">
                    Value: <span className="text-amber-300 font-bold">{valDisplay}</span>
                  </div>
                  {mem.provenance && (
                    <div className="text-[11px] text-slate-500 italic">
                      Source: {mem.source} ({mem.provenance})
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {isProposed && (
                    <>
                      <button
                        onClick={() => handleConfirm(mem.id, true)}
                        className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold px-2.5 py-1 rounded-lg text-xs border border-emerald-500/30"
                      >
                        ✓ Confirm
                      </button>
                      <button
                        onClick={() => handleConfirm(mem.id, false)}
                        className="bg-red-500/20 hover:bg-red-500/30 text-red-300 font-bold px-2.5 py-1 rounded-lg text-xs border border-red-500/30"
                      >
                        ✕ Reject
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => handleDelete(mem.id)}
                    className="bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-red-400 p-1.5 rounded-lg text-xs transition-colors"
                    title="Delete Memory"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SecuritySettingsCard() {
  const [permissions, setPermissions] = useState({
    allowMemoryPersonalization: true,
    allowOrderExecution: true,
    allowDataExport: true
  });
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadSecurityData = async () => {
    setLoading(true);
    const perms = await fetchUserPermissions('guest_user');
    const logs = await fetchAuditLogs('guest_user', 15);
    setPermissions(perms);
    setAuditLogs(logs);
    setLoading(false);
  };

  useEffect(() => {
    loadSecurityData();
  }, []);

  const handleTogglePermission = async (key) => {
    const updatedPerms = { ...permissions, [key]: !permissions[key] };
    setPermissions(updatedPerms);
    await updateUserPermissions('guest_user', updatedPerms);
    await loadSecurityData();
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
      <div className="pb-3 border-b border-slate-800">
        <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
          7. Security, Risk Policies & Server Audit Trail
        </h3>
        <p className="text-xs text-slate-400 mt-0.5">
          Backend-enforced security permission policies, financial safeguards, and live security event audit log.
        </p>
      </div>

      {/* Permission Toggles */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold text-slate-300 uppercase">Capability Permission Toggles</h4>

        <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl border border-slate-800">
          <div>
            <span className="text-xs font-bold text-white block">Allow Order Execution & Payments</span>
            <span className="text-[11px] text-slate-400 block">Require server confirmation tokens before placing binding dining orders</span>
          </div>
          <button
            onClick={() => handleTogglePermission('allowOrderExecution')}
            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
              permissions.allowOrderExecution ? 'bg-amber-400 justify-end' : 'bg-slate-800 justify-start border border-slate-700'
            }`}
          >
            <div className="w-4 h-4 rounded-full bg-slate-950" />
          </button>
        </div>

        <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl border border-slate-800">
          <div>
            <span className="text-xs font-bold text-white block">Allow Memory Personalization</span>
            <span className="text-[11px] text-slate-400 block">Allow agent to retrieve confirmed memory preferences to customize answers</span>
          </div>
          <button
            onClick={() => handleTogglePermission('allowMemoryPersonalization')}
            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
              permissions.allowMemoryPersonalization ? 'bg-amber-400 justify-end' : 'bg-slate-800 justify-start border border-slate-700'
            }`}
          >
            <div className="w-4 h-4 rounded-full bg-slate-950" />
          </button>
        </div>

        <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl border border-slate-800">
          <div>
            <span className="text-xs font-bold text-white block">Allow Private Data Export</span>
            <span className="text-[11px] text-slate-400 block">Require explicit confirmation before exporting user data records</span>
          </div>
          <button
            onClick={() => handleTogglePermission('allowDataExport')}
            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
              permissions.allowDataExport ? 'bg-amber-400 justify-end' : 'bg-slate-800 justify-start border border-slate-700'
            }`}
          >
            <div className="w-4 h-4 rounded-full bg-slate-950" />
          </button>
        </div>
      </div>

      {/* Security Audit Trail */}
      <div className="space-y-3 pt-2 border-t border-slate-800">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-300 uppercase">Live Security Audit Log Feed</h4>
          <button
            onClick={loadSecurityData}
            className="text-[11px] font-bold text-amber-300 hover:underline"
          >
            🔄 Refresh Audit Trail
          </button>
        </div>

        {loading ? (
          <div className="text-center py-4 text-xs text-slate-400">Loading audit events...</div>
        ) : auditLogs.length === 0 ? (
          <div className="text-center py-4 bg-slate-950/60 rounded-xl border border-slate-800 text-xs text-slate-400">
            No security audit events recorded yet.
          </div>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {auditLogs.map((log) => {
              const isAllowed = log.decision === 'ALLOWED';
              const isDenied = log.decision === 'DENIED';

              return (
                <div key={log.id} className="p-2.5 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{log.action}</span>
                      <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        isAllowed ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30' :
                        isDenied ? 'bg-red-950 text-red-300 border border-red-500/30' :
                        'bg-amber-950 text-amber-300 border border-amber-500/30'
                      }`}>
                        {log.decision}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      Risk: {log.riskLevel} | Reason: {log.reasonCode}
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}


