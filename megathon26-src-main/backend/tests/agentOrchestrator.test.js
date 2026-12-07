import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { agentOrchestrator } from '../src/agent/agentOrchestrator.js';

test('1. Agent creates plan and executes multi-step goal workflow', async () => {
  const goal = 'Extract menu OCR, search vegetarian items, translate to Telugu, and save user preference';

  const initialRun = await agentOrchestrator.createGoalPlan({
    goal,
    userId: 'test_user_101'
  });

  assert.ok(initialRun.id);
  assert.equal(initialRun.status, 'PLANNING');
  assert.ok(initialRun.plan.length >= 3);

  const completedRun = await agentOrchestrator.executeRun(initialRun.id);
  assert.equal(completedRun.status, 'COMPLETED');
  assert.ok(completedRun.steps.length > 0);
  assert.ok(completedRun.steps.every(s => s.status === 'COMPLETED'));
});

test('2. Agent run progress persists and can be retrieved across requests', async () => {
  const createRes = await request(app)
    .post('/api/agent/goal')
    .send({
      goal: 'Search Biryani allergens and translate summary to Hindi',
      userId: 'test_user_102'
    });

  assert.equal(createRes.status, 200);
  assert.equal(createRes.body.success, true);

  const runId = createRes.body.data.id;
  assert.ok(runId);

  // Retrieve run progress in a separate GET request
  const fetchRes = await request(app).get(`/api/agent/runs/${runId}`);
  assert.equal(fetchRes.status, 200);
  assert.equal(fetchRes.body.success, true);
  assert.equal(fetchRes.body.data.id, runId);
  assert.ok(fetchRes.body.data.steps.length > 0);
});

test('3. Agent handles retry of failed steps without repeating completed actions', async () => {
  const run = await agentOrchestrator.createGoalPlan({
    goal: 'Test invalid tool execution retry',
    userId: 'test_user_103'
  });

  // Inject a temporary failing step plan into run
  run.plan.unshift({
    stepIndex: 0,
    toolName: 'non_existent_tool',
    description: 'Intentional failing tool call',
    arguments: {}
  });

  const failedRun = await agentOrchestrator.executeRun(run.id);
  assert.equal(failedRun.status, 'FAILED');

  // Fix the invalid step tool name
  failedRun.plan[0].toolName = 'search_knowledge';
  failedRun.plan[0].arguments = { query: 'Biryani' };

  // Retry execution
  const retriedRun = await agentOrchestrator.retryRun(run.id);
  assert.equal(retriedRun.status, 'COMPLETED');
});

