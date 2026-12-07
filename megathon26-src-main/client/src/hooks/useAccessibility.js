import { useState, useEffect, useCallback } from 'react';
import { voiceService } from '../services/voiceService';
import { apiClient } from '../services/apiClient';
import { getDefaultWakePhrase } from '../utils/wakeWordUtils';

export function useAccessibility() {
  const [profile, setProfile] = useState(() => localStorage.getItem('drishti_profile') || 'visual'); // 'visual', 'motor', 'ageing'
  const [lang, setLang] = useState(() => localStorage.getItem('drishti_lang') || 'en'); // 'en', 'te', 'hi'
  const [userRole, setUserRole] = useState(() => localStorage.getItem('drishti_user_role') || 'customer'); // 'customer', 'student', 'merchant', 'staff', 'visitor'
  const [textScale, setTextScale] = useState(1.0); // 1.0, 1.25, 1.5
  const [speechRate, setSpeechRate] = useState(1.0); // 0.75, 1.0, 1.25
  const [highContrast, setHighContrast] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Persist language and role in localStorage & backend
  const changeLang = useCallback((newLang) => {
    setLang(newLang);
    localStorage.setItem('drishti_lang', newLang);
  }, []);

  const changeUserRole = useCallback((newRole) => {
    setUserRole(newRole);
    localStorage.setItem('drishti_user_role', newRole);
  }, []);

  // Restore returning user preferences on mount
  useEffect(() => {
    apiClient.request('/preferences/user_megathon_demo')
      .then((res) => {
        if (res?.data?.preferences) {
          const p = res.data.preferences;
          if (p.preferredLanguage && ['en', 'te', 'hi'].includes(p.preferredLanguage)) {
            setLang(p.preferredLanguage);
            localStorage.setItem('drishti_lang', p.preferredLanguage);
          }
          if (p.onboardingRole || p.role) {
            const r = p.onboardingRole || p.role;
            setUserRole(r);
            localStorage.setItem('drishti_user_role', r);
          }
        }
      })
      .catch(() => {
        // Fallback to local storage if offline or backend DB table is empty
      });
  }, []);

  
  // Proactive Guidance & Voice Settings
  const [proactiveHelpEnabled, setProactiveHelpEnabled] = useState(() => {
    return localStorage.getItem('drishti_proactive_help') !== 'false';
  });

  // Optional Wake Word State (Disabled by Default for fresh users)
  const [wakeWordEnabled, setWakeWordEnabled] = useState(() => {
    return localStorage.getItem('drishti_wakeword_enabled') === 'true';
  });

  const [wakeWordLang, setWakeWordLang] = useState(() => {
    return localStorage.getItem('drishti_wakeword_lang') || 'en';
  });

  const [wakeWordPhrase, setWakeWordPhrase] = useState(() => {
    const stored = localStorage.getItem('drishti_wakeword_phrase');
    if (stored && stored.trim()) return stored;
    return getDefaultWakePhrase(localStorage.getItem('drishti_wakeword_lang') || 'en');
  });

  const [wakeWordStatus, setWakeWordStatus] = useState(() => {
    if (!voiceService.isWakeSupported()) return 'unavailable';
    return localStorage.getItem('drishti_wakeword_enabled') === 'true' ? 'ready' : 'disabled';
  });

  const [micPermissionGranted, setMicPermissionGranted] = useState(false);

  // Handle profile change side-effects
  const changeProfile = useCallback((newProfile) => {
    setProfile(newProfile);
    if (newProfile === 'visual') {
      setHighContrast(true);
      setTextScale(1.25);
      setSpeechRate(1.0);
      announce("Visual Impairment profile active. High contrast enabled.");
    } else if (newProfile === 'motor') {
      setHighContrast(false);
      setTextScale(1.0);
      announce("Hand-motor profile active. Large touch targets enabled.");
    } else if (newProfile === 'ageing') {
      setHighContrast(false);
      setTextScale(1.4);
      setSpeechRate(0.75);
      announce("Ageing profile active. Enlarged text scale and slow speech rate enabled.");
    }
  }, []);

  // Dynamically apply textScale to root document element so rem-based Tailwind typography scales globally
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.fontSize = `${textScale * 100}%`;
    }
  }, [textScale]);

  const toggleProactiveHelp = useCallback((val) => {
    setProactiveHelpEnabled(val);
    localStorage.setItem('drishti_proactive_help', val ? 'true' : 'false');
  }, []);

  // Save wake word configuration persistently
  const saveWakeWordConfig = useCallback(async ({ enabled, phrase, lang: wLang }) => {
    const isEnabled = Boolean(enabled);
    const targetLang = wLang || wakeWordLang;
    const targetPhrase = (phrase && phrase.trim()) ? phrase.trim() : getDefaultWakePhrase(targetLang);

    setWakeWordEnabled(isEnabled);
    setWakeWordLang(targetLang);
    setWakeWordPhrase(targetPhrase);

    localStorage.setItem('drishti_wakeword_enabled', isEnabled ? 'true' : 'false');
    localStorage.setItem('drishti_wakeword_phrase', targetPhrase);
    localStorage.setItem('drishti_wakeword_lang', targetLang);

    // Sync preference with backend if API is available
    try {
      await apiClient.request('/preferences', {
        method: 'POST',
        body: JSON.stringify({
          userId: 'user_megathon_demo',
          consentGiven: true,
          preferences: {
            wakeWordEnabled: isEnabled,
            wakeWordPhrase: targetPhrase,
            wakeWordLang: targetLang
          }
        })
      });
    } catch (err) {
      // Offline fallback ignore
    }

    if (isEnabled && voiceService.isWakeSupported()) {
      voiceService.startWakeWordDetection({
        phrase: targetPhrase,
        lang: targetLang,
        onDetected: (data) => {
          const transcript = typeof data === 'string' ? data : (data?.transcript || '');
          const command = typeof data === 'object' ? data?.command : '';
          announce(`Wake phrase detected: ${transcript}`, true);
          console.log('[DRISHTI-VOICE] Dispatching drishti-wake-detected event with details:', { transcript, command });
          window.dispatchEvent(new CustomEvent('drishti-wake-detected', { detail: { transcript, command } }));
        },
        onError: (err) => {
          setWakeWordStatus('unavailable');
        },
        onStatusChange: (status) => setWakeWordStatus(status)
      });
    } else {
      voiceService.stopWakeWordDetection();
      setWakeWordStatus(voiceService.isWakeSupported() ? 'disabled' : 'unavailable');
    }
  }, [wakeWordLang]);

  const toggleWakeWord = useCallback((val) => {
    saveWakeWordConfig({ enabled: val, phrase: wakeWordPhrase, lang: wakeWordLang });
  }, [saveWakeWordConfig, wakeWordPhrase, wakeWordLang]);

  // On app load, resume wake detection with saved custom phrase if enabled
  useEffect(() => {
    if (wakeWordEnabled && voiceService.isWakeSupported()) {
      voiceService.startWakeWordDetection({
        phrase: wakeWordPhrase,
        lang: wakeWordLang,
        onDetected: (data) => {
          const transcript = typeof data === 'string' ? data : (data?.transcript || '');
          const command = typeof data === 'object' ? data?.command : '';
          announce(`Wake phrase detected: ${transcript}`, true);
          console.log('[DRISHTI-VOICE] Dispatching drishti-wake-detected event with details:', { transcript, command });
          window.dispatchEvent(new CustomEvent('drishti-wake-detected', { detail: { transcript, command } }));
        },
        onError: (err) => {
          setWakeWordStatus('unavailable');
        },
        onStatusChange: (status) => setWakeWordStatus(status)
      });
    }

    return () => {
      // Component unmount cleanup
      voiceService.stopWakeWordDetection();
    };
  }, []);


  const resetWakeWordConfig = useCallback((targetLang = wakeWordLang) => {
    const defaultP = getDefaultWakePhrase(targetLang);
    saveWakeWordConfig({ enabled: wakeWordEnabled, phrase: defaultP, lang: targetLang });
    return defaultP;
  }, [saveWakeWordConfig, wakeWordEnabled, wakeWordLang]);

  // Screen reader announcer
  const announce = useCallback((msg, speakAloud = false) => {
    setLiveAnnouncement(msg);
    if (speakAloud) {
      voiceService.speak(msg, lang, speechRate);
    }
  }, [lang, speechRate]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        const micBtn = document.getElementById('global-mic-btn');
        if (micBtn) micBtn.click();
      }
      if (e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        const uploadBtn = document.getElementById('global-upload-btn');
        if (uploadBtn) uploadBtn.click();
      }
      if (e.shiftKey && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        const askBtn = document.getElementById('global-ask-btn');
        if (askBtn) askBtn.click();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return {
    profile,
    setProfile: changeProfile,
    lang,
    setLang: changeLang,
    userRole,
    setUserRole: changeUserRole,
    textScale,
    setTextScale,
    speechRate,
    setSpeechRate,
    highContrast,
    setHighContrast,
    proactiveHelpEnabled,
    setProactiveHelpEnabled: toggleProactiveHelp,
    wakeWordEnabled,
    setWakeWordEnabled: toggleWakeWord,
    wakeWordPhrase,
    setWakeWordPhrase,
    wakeWordLang,
    setWakeWordLang,
    wakeWordStatus,
    saveWakeWordConfig,
    resetWakeWordConfig,
    micPermissionGranted,
    setMicPermissionGranted,
    announce,
    liveAnnouncement
  };
}
