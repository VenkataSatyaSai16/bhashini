import { ingestionService } from '../services/ingestionService.js';
import { contextAssemblyService } from '../services/contextAssemblyService.js';

export const ingestRecord = async (req, res, next) => {
  try {
    const { sourceType, data, metadata } = req.body;
    const result = await ingestionService.ingestRecord({ sourceType, data, metadata });
    res.json({ success: result.status !== 'FAILED', data: result });
  } catch (err) {
    next(err);
  }
};

export const ingestBatch = async (req, res, next) => {
  try {
    const { records } = req.body;
    const result = await ingestionService.ingestBatch(records);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const getIngestionMetrics = async (req, res, next) => {
  try {
    const metrics = ingestionService.getMetrics();
    res.json({ success: true, data: metrics });
  } catch (err) {
    next(err);
  }
};

export const assembleContextEndpoint = async (req, res, next) => {
  try {
    const { systemInstruction, userQuery, conversationHistory, scenario, userId, documentId } = req.body;
    const assembled = await contextAssemblyService.assembleContext({
      systemInstruction,
      userQuery,
      conversationHistory,
      scenario,
      userId,
      documentId
    });
    res.json({ success: true, data: assembled });
  } catch (err) {
    next(err);
  }
};

