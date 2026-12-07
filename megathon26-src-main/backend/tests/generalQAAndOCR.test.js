import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { assistantService } from '../src/services/assistantService.js';
import { geminiService } from '../src/services/geminiService.js';

test('Drishti Assistant: General Knowledge Q&A Alongside OCR Suite', async (t) => {

  await t.test('1. General Question Without OCR: "What is artificial intelligence?"', async () => {
    const res = await request(app)
      .post('/api/assistant/message')
      .send({
        message: 'What is artificial intelligence?',
        language: 'en',
        profile: 'visual',
        context: { userId: 'guest_user' }
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const data = res.body.data;
    assert.ok(data.text);
    assert.ok(
      data.text.toLowerCase().includes('intelligence') ||
      data.text.toLowerCase().includes('machine') ||
      data.text.toLowerCase().includes('ai'),
      `Expected AI answer but got: ${data.text}`
    );
    assert.equal(data.actionType, 'GENERAL_KNOWLEDGE');
  });

  await t.test('2. Explanatory General Question: "Explain photosynthesis simply."', async () => {
    const res = await request(app)
      .post('/api/assistant/message')
      .send({
        message: 'Explain photosynthesis simply.',
        language: 'en',
        profile: 'visual',
        context: { userId: 'guest_user' }
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const data = res.body.data;
    assert.ok(data.text);
    assert.ok(
      data.text.toLowerCase().includes('plant') ||
      data.text.toLowerCase().includes('sunlight') ||
      data.text.toLowerCase().includes('photosynthesis'),
      `Expected photosynthesis explanation but got: ${data.text}`
    );
    assert.equal(data.actionType, 'GENERAL_KNOWLEDGE');
  });

  await t.test('3. OCR Question With Active Document: "What does this image say?"', async () => {
    const documentText = 'HYDERABAD SPECIAL MENU:\n1. Paneer Butter Masala - Rs 280\n2. Dal Tadka - Rs 190';
    const res = await request(app)
      .post('/api/assistant/message')
      .send({
        message: 'What does this image say?',
        language: 'en',
        profile: 'visual',
        context: {
          userId: 'guest_user',
          documentText
        }
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const data = res.body.data;
    assert.ok(data.text);
    assert.ok(
      data.text.includes('Paneer') ||
      data.text.includes('HYDERABAD') ||
      data.text.includes('Menu') ||
      data.text.includes('280'),
      `Expected document text in answer but got: ${data.text}`
    );
    assert.equal(data.actionType, 'OCR_DOCUMENT_QA');
    assert.ok(Array.isArray(data.evidence) && data.evidence.length > 0);
  });

  await t.test('4. OCR Explanation/Summary With Active Document: "Summarize the text I just scanned."', async () => {
    const documentText = 'ACCESSIBLE RESTAURANT MENU:\n1. Masala Dosa - Rs 140. Crispy rice crepe.\n2. Filter Coffee - Rs 60.';
    const res = await request(app)
      .post('/api/assistant/message')
      .send({
        message: 'Summarize the text I just scanned.',
        language: 'en',
        profile: 'visual',
        context: {
          userId: 'guest_user',
          documentText
        }
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const data = res.body.data;
    assert.ok(data.text);
    assert.ok(
      data.text.toLowerCase().includes('summary') ||
      data.text.includes('Dosa') ||
      data.text.includes('Menu'),
      `Expected document summary but got: ${data.text}`
    );
    assert.equal(data.actionType, 'OCR_DOCUMENT_QA');
  });

  await t.test('5. Missing OCR Question Without Document: "What does this scanned text mean?"', async () => {
    const res = await request(app)
      .post('/api/assistant/message')
      .send({
        message: 'What does this scanned text mean?',
        language: 'en',
        profile: 'visual',
        context: {
          userId: 'guest_user',
          documentText: ''
        }
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const data = res.body.data;
    assert.ok(data.text);
    assert.ok(
      data.text.toLowerCase().includes('no scanned document') ||
      data.text.toLowerCase().includes('no document') ||
      data.text.toLowerCase().includes('open camera') ||
      data.text.toLowerCase().includes('upload'),
      `Expected notification that no document is loaded, got: ${data.text}`
    );
  });

  await t.test('6. Translation Request: "Translate this into Telugu"', async () => {
    const documentText = 'Welcome to Hyderabad Accessible Dining';
    const res = await request(app)
      .post('/api/assistant/message')
      .send({
        message: 'Translate this into Telugu',
        language: 'en',
        profile: 'visual',
        context: {
          userId: 'guest_user',
          documentText
        }
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const data = res.body.data;
    assert.ok(data.text);
    assert.equal(data.actionType, 'TRANSLATE');
  });

  await t.test('7. Application Action: "Open camera"', async () => {
    const res = await request(app)
      .post('/api/assistant/message')
      .send({
        message: 'Open camera',
        language: 'en',
        profile: 'visual',
        context: { userId: 'guest_user' }
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const data = res.body.data;
    assert.equal(data.actionType, 'OPEN_CAMERA');
    assert.ok(data.actionData?.openCamera);
  });

  await t.test('8. General Question Asked AFTER OCR Question (No Stale Context Hijack)', async () => {
    // User had documentText in context, but asks a general question:
    const documentText = 'HYDERABAD MEDICAL REPORT:\nPatient Blood Pressure 120/80 mmHg.';
    const res = await request(app)
      .post('/api/assistant/message')
      .send({
        message: 'What is artificial intelligence?',
        language: 'en',
        profile: 'visual',
        context: {
          userId: 'guest_user',
          documentText,
          conversationHistory: [
            { role: 'user', text: 'What does this image say?' },
            { role: 'assistant', text: 'The document shows Blood Pressure 120/80.' }
          ]
        }
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    const data = res.body.data;
    assert.ok(data.text);
    assert.ok(
      data.text.toLowerCase().includes('intelligence') ||
      data.text.toLowerCase().includes('machine') ||
      data.text.toLowerCase().includes('ai'),
      `Expected general AI answer without document contamination, got: ${data.text}`
    );
    // Must NOT answer about blood pressure
    assert.ok(!data.text.toLowerCase().includes('blood pressure'));
    assert.equal(data.actionType, 'GENERAL_KNOWLEDGE');
  });

  await t.test('9. Direct Document QA Endpoint Handles General Questions Gracefully', async () => {
    const res = await request(app)
      .post('/api/document/ask')
      .send({
        question: 'What is artificial intelligence?',
        documentText: '',
        language: 'en',
        profile: 'visual'
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data?.answer);
    assert.ok(
      res.body.data.answer.toLowerCase().includes('intelligence') ||
      res.body.data.answer.toLowerCase().includes('machine') ||
      res.body.data.answer.toLowerCase().includes('ai')
    );
  });
});

