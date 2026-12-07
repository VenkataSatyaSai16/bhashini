import { userMemoryService } from '../services/userMemoryService.js';

export const getMemories = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { domain = 'all' } = req.query;
    const memories = await userMemoryService.getAllMemoriesForUser(userId, domain);
    const personalizationEnabled = await userMemoryService.getPersonalizationStatus(userId);
    res.json({
      success: true,
      data: {
        memories,
        personalizationEnabled
      }
    });
  } catch (err) {
    next(err);
  }
};

export const saveMemory = async (req, res, next) => {
  try {
    const { userId = 'guest_user', domain = 'general', key, value, source = 'EXPLICIT_USER', provenance = '' } = req.body;
    if (!key) {
      return res.status(400).json({ success: false, error: 'key is required' });
    }
    const memory = await userMemoryService.saveUserMemory({
      userId,
      domain,
      key,
      value,
      source,
      provenance
    });
    res.json({ success: true, data: memory });
  } catch (err) {
    next(err);
  }
};

export const proposeMemory = async (req, res, next) => {
  try {
    const { userId = 'guest_user', domain = 'general', key, value, provenance = 'Derived suggestion' } = req.body;
    if (!key) {
      return res.status(400).json({ success: false, error: 'key is required' });
    }
    const memory = await userMemoryService.proposeMemory({
      userId,
      domain,
      key,
      value,
      provenance
    });
    res.json({ success: true, data: memory });
  } catch (err) {
    next(err);
  }
};

export const confirmMemory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { userId = 'guest_user', confirm = true } = req.body;
    const memory = await userMemoryService.confirmMemory({ id, userId, confirm });
    res.json({ success: true, data: memory });
  } catch (err) {
    next(err);
  }
};

export const deleteMemory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { userId = 'guest_user' } = req.body;
    const success = await userMemoryService.deleteMemory({ id, userId });
    res.json({ success });
  } catch (err) {
    next(err);
  }
};

export const clearUserMemories = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { domain } = req.query;
    const success = await userMemoryService.clearUserMemories({ userId, domain });
    res.json({ success });
  } catch (err) {
    next(err);
  }
};

export const togglePersonalization = async (req, res, next) => {
  try {
    const { userId = 'guest_user', enabled } = req.body;
    if (enabled !== undefined) {
      await userMemoryService.setPersonalizationStatus(userId, enabled);
    }
    const status = await userMemoryService.getPersonalizationStatus(userId);
    res.json({ success: true, personalizationEnabled: status });
  } catch (err) {
    next(err);
  }
};

