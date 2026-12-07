import { agentOrchestrator } from '../agent/agentOrchestrator.js';

export const startGoal = async (req, res, next) => {
  try {
    const { goal, userId = 'anonymous', documentId } = req.body;

    if (!goal || !goal.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Goal text is required.'
      });
    }

    // 1. Create plan
    const initialRun = await agentOrchestrator.createGoalPlan({ goal, userId, documentId });

    // 2. Execute plan
    const executedRun = await agentOrchestrator.executeRun(initialRun.id);

    res.json({
      success: true,
      data: executedRun
    });
  } catch (err) {
    next(err);
  }
};

export const getRun = async (req, res, next) => {
  try {
    const { runId } = req.params;
    const run = await agentOrchestrator.repo.getRun(runId);

    if (!run) {
      return res.status(404).json({
        success: false,
        message: `Agent run '${runId}' not found.`
      });
    }

    res.json({
      success: true,
      data: run
    });
  } catch (err) {
    next(err);
  }
};

export const retryRun = async (req, res, next) => {
  try {
    const { runId } = req.params;
    const run = await agentOrchestrator.retryRun(runId);

    res.json({
      success: true,
      data: run
    });
  } catch (err) {
    next(err);
  }
};

