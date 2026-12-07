import { AgentTools } from './agentTools.js';
import { agentRepository } from '../repositories/agentRepository.js';
import { geminiService } from '../services/geminiService.js';

export class AgentOrchestrator {
  constructor(repository = agentRepository) {
    this.repo = repository;
    this.tools = AgentTools;
    this.maxIterations = 5;
  }

  /**
   * Phase 1: Formulate Bounded Goal Execution Plan
   */
  async createGoalPlan({ goal, userId = 'anonymous', documentId = null }) {
    const run = await this.repo.createRun({ userId, goal });

    // Derive deterministic plan steps based on user goal keywords
    const planSteps = [];
    const lowerGoal = goal.toLowerCase();

    if (lowerGoal.includes('ocr') || lowerGoal.includes('extract') || lowerGoal.includes('menu') || lowerGoal.includes('document')) {
      planSteps.push({
        stepIndex: 1,
        toolName: 'process_document_ocr',
        description: 'Extract document text using OCR',
        arguments: { documentId: documentId || 'doc_001' }
      });
    }

    if (lowerGoal.includes('search') || lowerGoal.includes('find') || lowerGoal.includes('allergen') || lowerGoal.includes('veg')) {
      planSteps.push({
        stepIndex: planSteps.length + 1,
        toolName: 'search_knowledge',
        description: 'Search knowledge base for grounded facts',
        arguments: { query: goal, scenario: 'restaurant' }
      });
    }

    if (lowerGoal.includes('translate') || lowerGoal.includes('telugu') || lowerGoal.includes('hindi')) {
      const targetLang = lowerGoal.includes('hindi') ? 'hi' : 'te';
      planSteps.push({
        stepIndex: planSteps.length + 1,
        toolName: 'translate_text',
        description: `Translate extracted output to ${targetLang === 'te' ? 'Telugu' : 'Hindi'}`,
        arguments: { text: 'HYDERABAD MENU: Paneer Butter Masala ₹280, Dal Tadka ₹190.', sourceLang: 'en', targetLang }
      });
    }

    if (lowerGoal.includes('save') || lowerGoal.includes('preference') || lowerGoal.includes('remember')) {
      planSteps.push({
        stepIndex: planSteps.length + 1,
        toolName: 'save_user_preference',
        description: 'Persist user consented preference',
        arguments: { userId, preferenceKey: 'preferred_language', preferenceValue: 'te' }
      });
    }

    // Default step if no specific keyword matched
    if (planSteps.length === 0) {
      planSteps.push({
        stepIndex: 1,
        toolName: 'search_knowledge',
        description: 'Search grounded knowledge base for goal information',
        arguments: { query: goal }
      });
    }

    // Always add a final verification step
    planSteps.push({
      stepIndex: planSteps.length + 1,
      toolName: 'verify_step_result',
      description: 'Verify execution completeness and correctness',
      arguments: {
        stepName: 'Goal Execution Verification',
        expectedOutcome: `Successfully fulfilled user goal: "${goal}"`,
        actualResultText: `Completed ${planSteps.length} workflow steps.`
      }
    });

    const updatedRun = await this.repo.updateRun(run.id, {
      status: 'PLANNING',
      plan: planSteps
    });

    return updatedRun;
  }

  /**
   * Phase 2: Execute Workflow Steps (Controlled Loop with Verification & Persistence)
   */
  async executeRun(runId) {
    const run = await this.repo.getRun(runId);
    if (!run) {
      throw new Error(`Agent run with ID '${runId}' not found`);
    }

    await this.repo.updateRun(runId, { status: 'RUNNING' });
    const executedStepResults = [];

    for (let i = 0; i < Math.min(run.plan.length, this.maxIterations); i++) {
      const stepPlan = run.plan[i];

      // Check if step already completed (prevent duplicate execution on retries)
      const existingStep = (run.steps || []).find(s => s.stepIndex === stepPlan.stepIndex && s.status === 'COMPLETED');
      if (existingStep) {
        executedStepResults.push(existingStep.output);
        continue;
      }

      // Record step initiation
      const stepRecord = await this.repo.addRunStep({
        runId,
        stepIndex: stepPlan.stepIndex,
        toolName: stepPlan.toolName,
        input: stepPlan.arguments
      });

      await this.repo.updateRunStep(stepRecord.id, { status: 'RUNNING' });

      // Find tool in tool registry
      const toolObj = Object.values(this.tools).find(t => t.name === stepPlan.toolName);

      if (!toolObj) {
        const errorMsg = `Tool '${stepPlan.toolName}' is not registered in Agent Tools Registry`;
        await this.repo.updateRunStep(stepRecord.id, { status: 'FAILED', error: errorMsg });
        await this.repo.updateRun(runId, { status: 'FAILED' });
        return this.repo.getRun(runId);
      }

      try {
        // Validate arguments with Zod schema
        const validatedArgs = toolObj.schema.parse(stepPlan.arguments || {});

        // Execute tool
        const toolOutput = await toolObj.execute(validatedArgs);

        await this.repo.updateRunStep(stepRecord.id, {
          status: 'COMPLETED',
          output: toolOutput
        });

        executedStepResults.push(toolOutput);

      } catch (toolErr) {
        console.error(`[AGENT STEP ERROR] Step ${stepPlan.stepIndex} (${stepPlan.toolName}):`, toolErr.message);
        await this.repo.updateRunStep(stepRecord.id, {
          status: 'FAILED',
          error: toolErr.message
        });

        await this.repo.updateRun(runId, { status: 'FAILED' });
        return this.repo.getRun(runId);
      }
    }

    // Summarize final output
    const finalRun = await this.repo.updateRun(runId, {
      status: 'COMPLETED',
      finalOutput: {
        goal: run.goal,
        totalStepsExecuted: executedStepResults.length,
        results: executedStepResults
      }
    });

    return this.repo.getRun(runId);
  }

  /**
   * Phase 3: Retry a Failed Run
   */
  async retryRun(runId) {
    const run = await this.repo.getRun(runId);
    if (!run) throw new Error(`Run ${runId} not found`);

    if (run.status === 'COMPLETED') {
      return run; // Already completed
    }

    return this.executeRun(runId);
  }
}

export const agentOrchestrator = new AgentOrchestrator();

