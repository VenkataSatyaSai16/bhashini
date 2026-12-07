import React, { useState } from 'react';
import Navbar from './components/Navbar';
import OnboardingModal from './components/OnboardingModal';
import AssistantDrawer from './components/AssistantDrawer';
import AccessibilityBar from './components/AccessibilityBar';
import CameraCaptureModal from './components/CameraCaptureModal';

import { AccessibleHomeView } from './views/AccessibleHomeView';
import { AiAssistantView } from './views/AiAssistantView';
import { SettingsView } from './views/SettingsView';

import { useAccessibility } from './hooks/useAccessibility';
import { voiceService } from './services/voiceService';
import { apiClient } from './services/apiClient';

export default function App() {
  const {
    profile,
    setProfile,
    lang,
    setLang,
    userRole,
    setUserRole,
    textScale,
    setTextScale,
    speechRate,
    setSpeechRate,
    highContrast,
    setHighContrast,
    proactiveHelpEnabled,
    setProactiveHelpEnabled,
    wakeWordEnabled,
    setWakeWordEnabled,
    wakeWordPhrase,
    setWakeWordPhrase,
    wakeWordLang,
    setWakeWordLang,
    wakeWordStatus,
    saveWakeWordConfig,
    resetWakeWordConfig,
    liveAnnouncement
  } = useAccessibility();

  // Navigation State (AI Assistant is the default interactive voice experience)
  const [activeTab, setActiveTab] = useState('assistant');

  // Shared Document Context State
  const [documentText, setDocumentText] = useState('');

  // Modals & Assistant State
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [voiceOverAnnouncement, setVoiceOverAnnouncement] = useState('');

  // Voice-Over Screen Reader Event Listener
  React.useEffect(() => {
    const handleVoiceOver = (e) => {
      if (e.detail?.text) {
        setVoiceOverAnnouncement(e.detail.text);
      }
    };
    window.addEventListener('drishti-voiceover-speak', handleVoiceOver);
    return () => window.removeEventListener('drishti-voiceover-speak', handleVoiceOver);
  }, []);

  // Listen for continuous wake word detection events
  React.useEffect(() => {
    const handleWakeDetected = (event) => {
      console.log('[DRISHTI-VOICE] Wake phrase detected event received in App.jsx:', event.detail);
      setActiveTab('assistant');
      const trailing = event.detail?.command;
      const greeting = lang === 'te'
        ? 'హలో! దృష్టి వింటోంది.'
        : lang === 'hi'
        ? 'नमस्ते! दृष्टि सुन रही है।'
        : 'Hello! Drishti is listening. Speak your command.';

      voiceService.speak(greeting, lang, speechRate, () => {
        console.log('[DRISHTI-VOICE] Activation greeting finished, ready for follow-up command');
        if (trailing) {
          console.log('[DRISHTI-VOICE] Executing trailing command following wake phrase:', trailing);
          handleVoiceIntent(trailing);
        }
      });
    };

    window.addEventListener('drishti-wake-detected', handleWakeDetected);
    return () => {
      window.removeEventListener('drishti-wake-detected', handleWakeDetected);
    };
  }, [lang, speechRate]);

  // Global Voice Command & Settings Copilot Handler
  const handleVoiceIntent = async (commandText) => {
    try {
      console.log('[DRISHTI-VOICE] Parsing voice intent for command:', commandText);
      const res = await apiClient.parseVoiceIntent({ commandText, language: lang });
      if (res.success && res.data) {
        const { intent, target, lang: targetLang, profile: voiceProfile, direction } = res.data;
        console.log('[DRISHTI-VOICE] Action dispatch evaluating intent:', intent);

        if (intent === 'OPEN_CAMERA') {
          console.log('[DRISHTI-VOICE] Action dispatched: OPEN_CAMERA (opening camera modal)');
          setIsCameraOpen(true);
          const responseText = lang === 'te'
            ? 'కెమెరా తెరవబడింది. మీ పత్రాన్ని కెమెరా ముందు ఉంచండి.'
            : lang === 'hi'
            ? 'कैमरा खोला गया। अपना दस्तावेज़ कैमरे के सामने रखें।'
            : 'Camera opened. Align your menu or document and tap capture or say capture.';
          voiceService.speak(responseText, lang, speechRate);
          return { handled: true, text: responseText, action: 'OPEN_CAMERA' };
        }

        if (intent === 'CLOSE_CAMERA') {
          console.log('[DRISHTI-VOICE] Action dispatched: CLOSE_CAMERA (closing camera modal)');
          setIsCameraOpen(false);
          const responseText = lang === 'te' ? 'కెమెరా మూసివేయబడింది.' : lang === 'hi' ? 'कैमरा बंद कर दिया गया।' : 'Camera closed.';
          voiceService.speak(responseText, lang, speechRate);
          return { handled: true, text: responseText, action: 'CLOSE_CAMERA' };
        }

        if (intent === 'WAKE_WORD_ACK') {
          console.log('[DRISHTI-VOICE] Action dispatched: WAKE_WORD_ACK');
          const responseText = lang === 'te'
            ? 'హలో! దృష్టి వింటోంది, మీ కమాండ్ చెప్పండి.'
            : lang === 'hi'
            ? 'नमस्ते! दृष्टि सुन रही है, अपना कमांड बोलें।'
            : 'Hello! Drishti is listening. Speak your command.';
          voiceService.speak(responseText, lang, speechRate);
          return { handled: true, text: responseText };
        }

        if (intent === 'CONFIGURE_PROFILE' && voiceProfile) {
          setProfile(voiceProfile);
          const labels = { visual: 'Visual Impairment (High Contrast)', ageing: 'Senior Care (1.4x text & slow speech)', motor: 'Hand-Motor (Large touch targets)' };
          const responseText = `Profile updated to ${labels[voiceProfile] || voiceProfile}.`;
          voiceService.speak(responseText, lang, speechRate);
          return { handled: true, text: responseText };
        } 
        
        if (intent === 'CHANGE_LANG' && targetLang) {
          setLang(targetLang);
          const langNames = { en: 'English', te: 'తెలుగు (Telugu)', hi: 'हिंदी (Hindi)' };
          const responses = {
            en: 'Language changed to English.',
            te: 'భాష తెలుగుకి మార్చబడింది.',
            hi: 'भाषा हिंदी में बदली गई।'
          };
          const responseText = responses[targetLang] || `Language changed to ${langNames[targetLang]}`;
          voiceService.speak(responseText, targetLang, speechRate);
          return { handled: true, text: responseText };
        } 

        if (intent === 'NAVIGATE' && target) {
          const mappedTarget = (target === 'upload' || target === 'ask' || target === 'assistant') ? 'assistant' : (target === 'voice' || target === 'settings') ? 'settings' : 'home';
          if (activeTab === 'assistant' && mappedTarget === 'assistant') {
            // User is already in the AI Assistant view; let the query pass through to the assistant API
            return { handled: false };
          }
          setActiveTab(mappedTarget);
          const sectionLabel = mappedTarget === 'assistant' ? 'AI Assistant' : mappedTarget.toUpperCase();
          const responseText = `Opened ${sectionLabel} section.`;
          voiceService.speak(responseText, lang, speechRate);
          return { handled: true, text: responseText };
        }

        if (intent === 'ADJUST_SPEED') {
          const newRate = direction === 'faster' ? Math.min(speechRate + 0.2, 1.5) : Math.max(speechRate - 0.2, 0.6);
          const roundedRate = parseFloat(newRate.toFixed(1));
          setSpeechRate(roundedRate);
          const responseText = `Voice speech speed adjusted to ${roundedRate}x.`;
          voiceService.speak(responseText, lang, roundedRate);
          return { handled: true, text: responseText };
        }

        if (intent === 'ADJUST_TEXT_SCALE') {
          const newScale = direction === 'larger' ? Math.min(textScale + 0.15, 1.5) : Math.max(textScale - 0.15, 0.9);
          const roundedScale = parseFloat(newScale.toFixed(2));
          setTextScale(roundedScale);
          const responseText = `Text size adjusted to ${Math.round(roundedScale * 100)} percent.`;
          voiceService.speak(responseText, lang, speechRate);
          return { handled: true, text: responseText };
        }

        if (intent === 'TOGGLE_HIGH_CONTRAST') {
          const nextContrast = !highContrast;
          setHighContrast(nextContrast);
          const responseText = `High contrast mode ${nextContrast ? 'enabled' : 'disabled'}.`;
          voiceService.speak(responseText, lang, speechRate);
          return { handled: true, text: responseText };
        }

        if (intent === 'READ_SETTINGS') {
          const responseText = `Current Settings: Profile is ${profile.toUpperCase()}, Language is ${lang.toUpperCase()}, Text scale is ${Math.round(textScale * 100)}%, Speech speed is ${speechRate}x.`;
          voiceService.speak(responseText, lang, speechRate);
          return { handled: true, text: responseText };
        }

        if (intent === 'READ_DOCUMENT') {
          if (documentText.trim()) {
            const excerpt = documentText.substring(0, 300);
            voiceService.speak(excerpt, lang, speechRate);
            return { handled: true, text: `Reading document: "${excerpt.substring(0, 100)}..."` };
          } else {
            const msg = 'No document loaded yet. Upload an image in the AI Assistant to read aloud.';
            voiceService.speak(msg, lang, speechRate);
            return { handled: true, text: msg };
          }
        }

        if (intent === 'HELP') {
          const helpMsg = `Here are the voice commands you can use: 
Say "I am blind" or "Senior mode" or "Hand motor mode" to switch accessibility profile. 
Say "Switch to Telugu", "Switch to Hindi", or "Switch to English" to change language. 
Say "Go home" or "Open assistant" or "Open settings" to navigate. 
Say "Make text bigger" or "Make text smaller" to adjust font size. 
Say "High contrast" to toggle display mode. 
Say "Faster" or "Slower" to adjust speech speed. 
Say "Read document" to hear the loaded document aloud. 
Say "Repeat that" or "Say again" to replay the last response. 
Say "Stop speaking" or "Pause" to interrupt audio. 
Say "Read my settings" to hear current configuration. 
You can also ask any question directly and I will answer using Groq AI.`;
          voiceService.speak(helpMsg, lang, speechRate);
          return { handled: true, text: helpMsg };
        }

        if (intent === 'PAUSE') {
          voiceService.stopSpeaking();
          return { handled: true, text: 'Audio paused.' };
        }
      }
    } catch (err) {
      console.warn('Voice intent error:', err);
    }
    return { handled: false };
  };

  const handleStartVoiceNavigation = () => {
    setActiveTab('assistant');
    voiceService.speak('Voice assistant activated. Speak your request or upload an image.', lang, speechRate);
  };

  const handleLoadSampleDocument = () => {
    const sample = `HYDERABAD ACCESSIBLE DINING MENU

1. PANEER BUTTER MASALA - ₹280
Rich tomato gravy with fresh paneer cubes and mild spices.
Allergens: Dairy, Cashews (Nut Allergy Warning).
Dietary Tag: Vegetarian.

2. DAL TADKA - ₹190
Yellow lentils tempered with cumin, garlic, and ghee.
Allergens: Ghee (Dairy).
Dietary Tag: Vegetarian, Nut-Free, Jain Option Available.

3. VEG HYDERABADI BIRYANI - ₹360
Fragrant Basmati rice cooked with saffron, vegetables, and aromatic spices.
Allergens: None.
Dietary Tag: Vegetarian, Spicy.`;

    setDocumentText(sample);
    setActiveTab('assistant');
    voiceService.speak('Sample document loaded into AI Assistant.', lang, speechRate);
  };

  const handleCameraCapture = async (file) => {
    console.log('[DRISHTI-VOICE] Camera photo capture received in App.jsx:', file.name, file.size, 'bytes');
    setActiveTab('assistant');
    try {
      voiceService.speak('Processing photo with Groq AI OCR...', lang, speechRate);
      const res = await apiClient.uploadOCR(file, lang);
      if (res.extractedText) {
        setDocumentText(res.extractedText);
        console.log('[DRISHTI-VOICE] Camera OCR extraction succeeded, length:', res.extractedText.length);
        const successMsg = 'Photo processed successfully! Document text extracted and ready for questions.';
        voiceService.speak(successMsg, lang, speechRate);
      }
    } catch (err) {
      console.warn('[DRISHTI-VOICE] Camera OCR error:', err);
      const failMsg = 'Could not extract text from photo. Please try again.';
      voiceService.speak(failMsg, lang, speechRate);
    }
  };

  return (
    <div 
      className={`min-h-screen transition-all ${
        highContrast ? 'high-contrast-mode bg-black text-white' : 'bg-slate-950 text-slate-100'
      } ${profile === 'motor' ? 'hand-motor-mode' : ''}`}
    >
      
      {/* Voice-Over & Screen Reader Live Assertive Region */}
      <div 
        role="alert" 
        aria-live="assertive" 
        aria-atomic="true" 
        className="sr-only"
        id="drishti-voiceover-region"
      >
        {voiceOverAnnouncement || liveAnnouncement}
      </div>

      {/* Clean Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        profile={profile}
        setProfile={setProfile}
        lang={lang}
        setLang={setLang}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 py-8 pb-28">
        
        {activeTab === 'home' && (
          <AccessibleHomeView
            onNavigate={setActiveTab}
            onStartVoice={handleStartVoiceNavigation}
            onLoadSampleDocument={handleLoadSampleDocument}
            documentText={documentText}
            lang={lang}
            profile={profile}
            proactiveHelpEnabled={proactiveHelpEnabled}
          />
        )}

        {activeTab === 'assistant' && (
          <AiAssistantView
            documentText={documentText}
            setDocumentText={setDocumentText}
            onNavigate={setActiveTab}
            onLoadSampleDocument={handleLoadSampleDocument}
            lang={lang}
            speechRate={speechRate}
            profile={profile}
            onVoiceCommand={handleVoiceIntent}
            onOpenCamera={() => setIsCameraOpen(true)}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            profile={profile}
            setProfile={setProfile}
            lang={lang}
            setLang={setLang}
            textScale={textScale}
            setTextScale={setTextScale}
            speechRate={speechRate}
            setSpeechRate={setSpeechRate}
            highContrast={highContrast}
            setHighContrast={setHighContrast}
            proactiveHelpEnabled={proactiveHelpEnabled}
            setProactiveHelpEnabled={setProactiveHelpEnabled}
            wakeWordEnabled={wakeWordEnabled}
            setWakeWordEnabled={setWakeWordEnabled}
            wakeWordPhrase={wakeWordPhrase}
            setWakeWordPhrase={setWakeWordPhrase}
            wakeWordLang={wakeWordLang}
            setWakeWordLang={setWakeWordLang}
            wakeWordStatus={wakeWordStatus}
            saveWakeWordConfig={saveWakeWordConfig}
            resetWakeWordConfig={resetWakeWordConfig}
          />
        )}

      </main>

      {/* Floating Action Quick Bar */}
      <AccessibilityBar
        profile={profile}
        onOpenMic={handleStartVoiceNavigation}
        onOpenAssistant={() => setActiveTab('assistant')}
        onOpenSettings={() => setActiveTab('settings')}
      />

      {/* Modals & Drawers */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        profile={profile}
        setProfile={setProfile}
        lang={lang}
        setLang={setLang}
        speechRate={speechRate}
        userRole={userRole}
        setUserRole={setUserRole}
      />

      <AssistantDrawer
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        lang={lang}
        profile={profile}
        speechRate={speechRate}
        documentText={documentText}
        setDocumentText={setDocumentText}
        onVoiceCommand={handleVoiceIntent}
      />

      {/* Camera Document Scanner Modal */}
      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => {
          console.log('[DRISHTI-VOICE] Camera modal closed');
          setIsCameraOpen(false);
        }}
        onCapture={handleCameraCapture}
        lang={lang}
        profile={profile}
      />

    </div>
  );
}
