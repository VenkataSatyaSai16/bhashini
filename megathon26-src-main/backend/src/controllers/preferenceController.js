import { userPreferenceService } from '../services/userPreferenceService.js';

export const getPreferences = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const preferences = await userPreferenceService.getPreferences(userId);
    res.json({ success: true, data: preferences });
  } catch (err) {
    next(err);
  }
};

export const updatePreferences = async (req, res, next) => {
  try {
    const { userId, consentGiven, preferences } = req.body;
    const updated = await userPreferenceService.updatePreferences(userId, { consentGiven, preferences });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
};

export const clearPreferences = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const result = await userPreferenceService.clearPreferences(userId);
    res.json({ success: result });
  } catch (err) {
    next(err);
  }
};

export const deletePreferences = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const result = await userPreferenceService.deletePreferences(userId);
    res.json({ success: result });
  } catch (err) {
    next(err);
  }
};

