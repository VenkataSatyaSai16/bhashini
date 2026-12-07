export const RISK_LEVELS = {
  LOW: 'LOW',
  MODERATE: 'MODERATE',
  HIGH: 'HIGH',
  FINANCIAL_IRREVERSIBLE: 'FINANCIAL_IRREVERSIBLE'
};

export const TOOL_RISK_REGISTRY = {
  // Low Risk Tools (Read-only / Safe transforms)
  'OCR_TEXT_EXTRACT': { riskLevel: RISK_LEVELS.LOW, requiresConfirmation: false, description: 'Extract text from image' },
  'ASR_TRANSCRIBE': { riskLevel: RISK_LEVELS.LOW, requiresConfirmation: false, description: 'Transcribe spoken audio' },
  'MT_TRANSLATE': { riskLevel: RISK_LEVELS.LOW, requiresConfirmation: false, description: 'Translate text across languages' },
  'TTS_SPEAK': { riskLevel: RISK_LEVELS.LOW, requiresConfirmation: false, description: 'Generate speech audio from text' },
  'READ_DOCUMENT': { riskLevel: RISK_LEVELS.LOW, requiresConfirmation: false, description: 'Read loaded document text' },
  'GET_MENU': { riskLevel: RISK_LEVELS.LOW, requiresConfirmation: false, description: 'Retrieve dining menu options' },

  // Moderate Risk Tools (Preference & Draft updates)
  'SAVE_USER_MEMORY': { riskLevel: RISK_LEVELS.MODERATE, requiresConfirmation: false, description: 'Save user preference memory' },
  'PROPOSE_USER_MEMORY': { riskLevel: RISK_LEVELS.MODERATE, requiresConfirmation: false, description: 'Propose user preference memory' },
  'UPDATE_USER_SETTINGS': { riskLevel: RISK_LEVELS.MODERATE, requiresConfirmation: false, description: 'Update UI & Accessibility settings' },
  'CREATE_ORDER_DRAFT': { riskLevel: RISK_LEVELS.MODERATE, requiresConfirmation: false, description: 'Create draft dining order' },

  // High Risk Tools (Private data operations)
  'READ_PRIVATE_USER_RECORDS': { riskLevel: RISK_LEVELS.HIGH, requiresConfirmation: false, description: 'Access user private records' },
  'EXPORT_USER_DATA': { riskLevel: RISK_LEVELS.HIGH, requiresConfirmation: true, description: 'Export private user memories & data' },
  'DELETE_USER_MEMORY': { riskLevel: RISK_LEVELS.HIGH, requiresConfirmation: false, description: 'Delete specific user memory' },
  'CLEAR_USER_MEMORIES': { riskLevel: RISK_LEVELS.HIGH, requiresConfirmation: true, description: 'Clear all stored user memories' },

  // Financial & Irreversible Actions
  'EXECUTE_ORDER_PAYMENT': { riskLevel: RISK_LEVELS.FINANCIAL_IRREVERSIBLE, requiresConfirmation: true, description: 'Execute binding dining order & payment' },
  'DISPATCH_WAITER_SERVICE': { riskLevel: RISK_LEVELS.FINANCIAL_IRREVERSIBLE, requiresConfirmation: false, description: 'Dispatch waiter service call' }
};

