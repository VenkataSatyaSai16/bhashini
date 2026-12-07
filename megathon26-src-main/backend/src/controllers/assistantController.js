import { assistantService } from '../services/assistantService.js';
import { intentService } from '../services/intentService.js';
import { assistantMessageSchema } from '../validators/assistantValidator.js';

export const handleMessage = async (req, res, next) => {
  try {
    const validatedData = assistantMessageSchema.parse(req.body);
    console.log('[DRISHTI-VOICE] Backend received message request:', validatedData.message);
    const result = await assistantService.processMessage(validatedData);
    console.log('[DRISHTI-VOICE] Backend processed assistant message response:', result?.actionType || 'REPLY');

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

export const handleIntent = async (req, res, next) => {
  try {
    const { commandText, language = 'en' } = req.body;
    console.log('[DRISHTI-VOICE] Backend received intent request:', { commandText, language });
    const parsedIntent = intentService.parseIntent(commandText, language);
    console.log('[DRISHTI-VOICE] Backend parsed intent result:', parsedIntent.intent, `(confidence: ${parsedIntent.confidence})`);

    res.json({
      success: true,
      data: parsedIntent
    });
  } catch (error) {
    next(error);
  }
};

export const handleOnboarding = async (req, res, next) => {
  try {
    const { transcript, language = 'en', currentRole = null, userId = 'user_megathon_demo', isExplicitLanguageSelection = false } = req.body;
    console.log('[DRISHTI-VOICE] Backend received onboarding introduction:', { transcript, language, currentRole });
    const { onboardingService } = await import('../services/onboardingService.js');
    const result = await onboardingService.processIntroduction({
      transcript,
      language,
      currentRole,
      userId,
      isExplicitLanguageSelection
    });
    console.log('[DRISHTI-VOICE] Backend processed onboarding result:', { role: result.likelyRole, lang: result.detectedLanguage, clarification: result.clarificationNeeded });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};


