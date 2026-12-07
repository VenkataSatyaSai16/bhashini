import test from 'node:test';
import assert from 'node:assert/strict';

import { clarificationService } from '../src/services/clarificationService.js';
import { assistantService } from '../src/services/assistantService.js';

test('Missing Decision Field Clarification Suite', async (t) => {

  await t.test('1. Incomplete Dining Order Query Triggers Clarification Request', async () => {
    const res = await assistantService.processMessage({
      message: 'Order food for me',
      language: 'en',
      context: { userId: 'user_clarify_test' }
    });

    assert.equal(res.actionType, 'CLARIFICATION_REQUIRED');
    assert.ok(res.text.includes('dish selection') || res.text.includes('details'));
    assert.ok(res.suggestedFollowUp.length > 0);
  });

  await t.test('2. Incomplete E-Commerce Shoe Query Triggers Size & Budget Clarification', async () => {
    const res = await assistantService.processMessage({
      message: 'Buy running shoes',
      language: 'en',
      context: { userId: 'user_clarify_test' }
    });

    assert.equal(res.actionType, 'CLARIFICATION_REQUIRED');
    assert.ok(res.text.includes('size') || res.text.includes('budget'));
    assert.ok(res.suggestedFollowUp.some(opt => opt.includes('UK 8') || opt.includes('3,000')));
  });

  await t.test('3. Incomplete Travel Plan Query Triggers Destination & Budget Clarification', async () => {
    const res = await assistantService.processMessage({
      message: 'Plan a weekend trip for me',
      language: 'en',
      context: { userId: 'user_clarify_test' }
    });

    assert.equal(res.actionType, 'CLARIFICATION_REQUIRED');
    assert.ok(res.text.includes('travel') || res.text.includes('budget'));
    assert.ok(res.suggestedFollowUp.some(opt => opt.includes('Goa') || opt.includes('Ooty')));
  });

  await t.test('4. Incomplete Translation Request Triggers Target Language Clarification', async () => {
    const res = await assistantService.processMessage({
      message: 'Translate this document',
      language: 'en',
      context: { userId: 'user_clarify_test' }
    });

    assert.equal(res.actionType, 'CLARIFICATION_REQUIRED');
    assert.ok(res.text.includes('language') || res.text.includes('translate'));
    assert.ok(res.suggestedFollowUp.some(opt => opt.includes('Telugu') || opt.includes('Hindi')));
  });

  await t.test('5. Multilingual Clarification Questions (Telugu and Hindi)', async () => {
    const resTe = await assistantService.processMessage({
      message: 'నాలాంటి ప్రయాణం ప్లాన్ చేయండి',
      language: 'te',
      context: { userId: 'user_clarify_test' }
    });

    assert.equal(resTe.actionType, 'CLARIFICATION_REQUIRED');
    assert.ok(resTe.text);

    const resHi = await assistantService.processMessage({
      message: 'मेरे लिए खाना ऑर्डर करें',
      language: 'hi',
      context: { userId: 'user_clarify_test' }
    });

    assert.equal(resHi.actionType, 'CLARIFICATION_REQUIRED');
    assert.ok(resHi.text);
  });

});

