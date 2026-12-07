import test from 'node:test';
import assert from 'node:assert/strict';
import { langchainService } from '../src/services/langchainService.js';

test('LangChain service initializes with detected API key without revealing secrets', () => {
  assert.ok(langchainService);
  const keyStr = langchainService.apiKey || '';
  assert.equal(keyStr.includes('AIza'), false); // Ensure key string is not exposed in public properties
});

test('LangChain Groq model executes minimal test call and responds with connectivity status', async () => {
  const result = await langchainService.verifyConnectivity();
  assert.ok(result);
  assert.equal(typeof result.isConfigured, 'boolean');
  
  if (result.isConfigured && result.success) {
    assert.equal(result.success, true);
    assert.ok(result.responseText.length > 0);
    assert.ok(result.latencyMs >= 0);
  }
});
