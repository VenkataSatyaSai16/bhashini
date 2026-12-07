export class IAgentRepository {
  async createRun(run) { throw new Error("Method 'createRun' must be implemented"); }
  async getRun(runId) { throw new Error("Method 'getRun' must be implemented"); }
  async updateRun(runId, update) { throw new Error("Method 'updateRun' must be implemented"); }
  async addRunStep(step) { throw new Error("Method 'addRunStep' must be implemented"); }
  async updateRunStep(stepId, update) { throw new Error("Method 'updateRunStep' must be implemented"); }
}

export class InMemoryAgentRepository extends IAgentRepository {
  constructor() {
    super();
    this.runs = new Map(); // runId -> Run
    this.steps = new Map(); // stepId -> Step
  }

  async createRun({ id, userId = 'anonymous', goal, plan = [] }) {
    const runId = id || `run_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const newRun = {
      id: runId,
      userId,
      goal,
      status: 'PLANNING',
      plan,
      createdAt: now,
      updatedAt: now,
      finalOutput: null
    };

    this.runs.set(runId, newRun);
    return { ...newRun };
  }

  async getRun(runId) {
    const run = this.runs.get(runId);
    if (!run) return null;

    // Attach step records
    const runSteps = Array.from(this.steps.values())
      .filter(s => s.runId === runId)
      .sort((a, b) => a.stepIndex - b.stepIndex);

    return { ...run, steps: runSteps };
  }

  async updateRun(runId, update) {
    const run = this.runs.get(runId);
    if (!run) return null;

    const updated = {
      ...run,
      ...update,
      updatedAt: new Date().toISOString()
    };

    this.runs.set(runId, updated);
    return { ...updated };
  }

  async addRunStep({ runId, stepIndex, toolName, input }) {
    const stepId = `step_${runId}_${stepIndex}_${Date.now()}`;
    const now = new Date().toISOString();

    const newStep = {
      id: stepId,
      runId,
      stepIndex,
      toolName,
      input,
      output: null,
      status: 'PENDING',
      error: null,
      executedAt: now
    };

    this.steps.set(stepId, newStep);
    return { ...newStep };
  }

  async updateRunStep(stepId, update) {
    const step = this.steps.get(stepId);
    if (!step) return null;

    const updated = {
      ...step,
      ...update
    };

    this.steps.set(stepId, updated);
    return { ...updated };
  }

  async clear() {
    this.runs.clear();
    this.steps.clear();
  }
}

export const agentRepository = new InMemoryAgentRepository();

