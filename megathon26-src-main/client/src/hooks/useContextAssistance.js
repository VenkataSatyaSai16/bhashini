import { useMemo } from 'react';
import { contextAssistanceService } from '../services/contextAssistanceService';

export function useContextAssistance({
  activeTab,
  documentText = '',
  isUploading = false,
  isAsking = false,
  lastError = null,
  lang = 'en',
  profile = 'visual',
  proactiveEnabled = true
}) {
  const guidance = useMemo(() => {
    return contextAssistanceService.getGuidance({
      activeTab,
      documentText,
      isUploading,
      isAsking,
      lastError,
      lang,
      profile,
      proactiveEnabled
    });
  }, [activeTab, documentText, isUploading, isAsking, lastError, lang, profile, proactiveEnabled]);

  return guidance;
}

