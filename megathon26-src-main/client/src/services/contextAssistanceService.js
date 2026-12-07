/**
 * Context-Aware Assistance Engine
 * Determines tailored, relevant next actions and guidance based on active workflow state.
 */

export class ContextAssistanceService {
  /**
   * Derive proactive contextual guidance based on current application state
   */
  getGuidance({ activeTab, documentText, isUploading, isAsking, lastError, lang, profile, proactiveEnabled = true }) {
    if (!proactiveEnabled) {
      return { suggestions: [], message: null };
    }

    const suggestions = [];
    let message = null;

    switch (activeTab) {
      case 'home':
        if (!documentText.trim()) {
          message = "Get started by opening Drishti AI Assistant, uploading an image, or speaking with voice.";
          suggestions.push(
            { id: 'start_voice', label: '🎙️ Open AI Assistant', action: 'NAV_ASSISTANT' },
            { id: 'load_sample', label: '📋 Load Sample Menu', action: 'LOAD_SAMPLE' },
            { id: 'open_settings', label: '⚙️ Settings & Voice Controls', action: 'NAV_SETTINGS' }
          );
        } else {
          message = "You have a document loaded. Explore decisions and ask questions in the AI Assistant.";
          suggestions.push(
            { id: 'ask_ai', label: '🤖 Open AI Assistant (Document Loaded)', action: 'NAV_ASSISTANT' },
            { id: 'read_doc', label: '🔊 Read Document Aloud', action: 'READ_DOC' },
            { id: 'change_lang', label: `🌐 Settings`, action: 'NAV_SETTINGS' }
          );
        }
        break;

      case 'assistant':
      case 'upload':
      case 'ask':
        if (!documentText.trim()) {
          message = "Drishti AI Assistant ready. Upload any document or menu image, or ask general questions.";
          suggestions.push(
            { id: 'upload_doc', label: '📸 Upload Document / Image', action: 'TRIGGER_FILE_INPUT' },
            { id: 'load_sample', label: '📋 Load Sample Document', action: 'LOAD_SAMPLE' },
            { id: 'ask_capabilities', label: '❓ What can you do?', action: 'ASK_CAPABILITIES' }
          );
        } else {
          message = "Document loaded! Ask questions about items, dietary safety, allergen warnings, or prices.";
          suggestions.push(
            { id: 'ask_veg', label: '🥗 List Vegetarian Dishes', action: 'ASK_VEG' },
            { id: 'ask_allergens', label: '⚠️ Check Allergen Warnings', action: 'ASK_ALLERGENS' },
            { id: 'ask_prices', label: '💰 Check Item Prices', action: 'ASK_PRICES' },
            { id: 'read_doc', label: '🔊 Read Document Aloud', action: 'READ_DOC' }
          );
        }
        break;

      case 'agent':
        message = "Define a goal for the autonomous agent to execute multi-step tools.";
        suggestions.push(
          { id: 'agent_goal_1', label: '🎯 Extract document & summarize allergens', action: 'GOAL_ALLERGENS' },
          { id: 'agent_goal_2', label: '🎯 Translate menu into Telugu & generate audio', action: 'GOAL_TRANSLATE' }
        );
        break;

      case 'voice':
        message = "Voice Control Center. Use voice commands to navigate and query.";
        suggestions.push(
          { id: 'voice_test', label: '🎙️ Test Voice Mic', action: 'TEST_MIC' },
          { id: 'wakeword_info', label: '🗣️ Say "Hello Drishti" to activate', action: 'TEST_WAKEWORD' }
        );
        break;

      default:
        break;
    }

    if (lastError) {
      message = `Notice: ${lastError}`;
      suggestions.unshift({ id: 'retry_action', label: '🔄 Retry Last Action', action: 'RETRY' });
    }

    return { suggestions, message };
  }
}

export const contextAssistanceService = new ContextAssistanceService();

