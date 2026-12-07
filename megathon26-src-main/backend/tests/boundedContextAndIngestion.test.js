import test from 'node:test';
import assert from 'node:assert/strict';

import { IngestionService } from '../src/services/ingestionService.js';
import { InMemoryKnowledgeRepository } from '../src/repositories/knowledgeRepository.js';
import { KnowledgeRetrievalService } from '../src/services/knowledgeRetrievalService.js';
import { ContextAssemblyService } from '../src/services/contextAssemblyService.js';
import { UserPreferenceService } from '../src/services/userPreferenceService.js';
import { InMemoryUserPreferenceRepository } from '../src/repositories/userPreferenceRepository.js';
import { restaurantAdapter } from '../src/adapters/restaurantAdapter.js';
import { ecommerceAdapter } from '../src/adapters/ecommerceAdapter.js';

test('1. Inserting the same review twice creates only 1 record (skipped duplicate)', async () => {
  const repo = new InMemoryKnowledgeRepository();
  const ingestion = new IngestionService(repo);

  const reviewPayload = {
    sourceType: 'review',
    data: {
      provider: 'google',
      reviewId: 'rev_100',
      text: 'Great food and excellent accessible voice navigation!'
    }
  };

  const res1 = await ingestion.ingestRecord(reviewPayload);
  assert.equal(res1.status, 'INSERTED');

  const res2 = await ingestion.ingestRecord(reviewPayload);
  assert.equal(res2.status, 'SKIPPED_DUPLICATE');

  const metrics = ingestion.getMetrics();
  assert.equal(metrics.received, 2);
  assert.equal(metrics.inserted, 1);
  assert.equal(metrics.skipped, 1);
});

test('2. A changed review updates the existing record', async () => {
  const repo = new InMemoryKnowledgeRepository();
  const ingestion = new IngestionService(repo);

  const initial = {
    sourceType: 'review',
    data: { provider: 'google', reviewId: 'rev_200', text: 'Original review text' }
  };
  await ingestion.ingestRecord(initial);

  const updated = {
    sourceType: 'review',
    data: { provider: 'google', reviewId: 'rev_200', text: 'Updated review text with new rating' }
  };
  const res = await ingestion.ingestRecord(updated);

  assert.equal(res.status, 'UPDATED');
  const fetched = await repo.findByIdentity('review', 'review_google_rev_200');
  assert.ok(fetched.content.includes('updated review text'));
});

test('3. Two distinct reviews with identical text remain separate', async () => {
  const repo = new InMemoryKnowledgeRepository();
  const ingestion = new IngestionService(repo);

  const identicalText = 'Food was delicious and service was fast.';

  const reviewA = {
    sourceType: 'review',
    data: { provider: 'google', reviewId: 'rev_A', text: identicalText }
  };
  const reviewB = {
    sourceType: 'review',
    data: { provider: 'yelp', reviewId: 'rev_B', text: identicalText }
  };

  const resA = await ingestion.ingestRecord(reviewA);
  const resB = await ingestion.ingestRecord(reviewB);

  assert.equal(resA.status, 'INSERTED');
  assert.equal(resB.status, 'INSERTED');
  assert.notEqual(resA.recordId, resB.recordId);
});

test('4. Re-uploading the same file does not create duplicate content records', async () => {
  const repo = new InMemoryKnowledgeRepository();
  const ingestion = new IngestionService(repo);

  const fileBuffer = Buffer.from('Menu Content PDF Sample Data Bytes 12345');

  const res1 = await ingestion.ingestRecord({
    sourceType: 'file',
    data: { fileName: 'menu.pdf', fileBuffer }
  });

  const res2 = await ingestion.ingestRecord({
    sourceType: 'file',
    data: { fileName: 'menu.pdf', fileBuffer }
  });

  assert.equal(res1.status, 'INSERTED');
  assert.equal(res2.status, 'SKIPPED_DUPLICATE');
});

test('5. Unchanged content does not trigger unnecessary re-embedding work', async () => {
  const repo = new InMemoryKnowledgeRepository();
  const ingestion = new IngestionService(repo);

  const recordData = {
    sourceType: 'product_menu',
    data: { id: 'm_500', name: 'Paneer Butter Masala', content: 'Paneer Butter Masala costs 280' },
    computeEmbedding: true
  };

  const res1 = await ingestion.ingestRecord(recordData);
  assert.equal(res1.status, 'INSERTED');

  const res2 = await ingestion.ingestRecord(recordData);
  assert.equal(res2.status, 'SKIPPED_DUPLICATE');
  assert.equal(res2.embeddingRecomputed, false);
});

test('6. A question retrieves relevant evidence without loading the entire database', async () => {
  const repo = new InMemoryKnowledgeRepository();
  const ingestion = new IngestionService(repo);
  const retrieval = new KnowledgeRetrievalService(repo);

  // Ingest 10 records
  for (let i = 1; i <= 10; i++) {
    await ingestion.ingestRecord({
      sourceType: 'product_menu',
      data: { id: `item_${i}`, content: i === 7 ? 'Special Vegan Hyderabadi Biryani' : `Regular Menu Item ${i}` },
      metadata: { scenario: 'restaurant' }
    });
  }

  const results = await retrieval.retrieveEvidence({
    queryText: 'Biryani',
    scenario: 'restaurant',
    limit: 3
  });

  assert.equal(results.length, 1);
  assert.ok(results[0].content.includes('biryani'));
});

test('7. Assembled AI context stays strictly within token budget', async () => {
  const repo = new InMemoryKnowledgeRepository();
  const ingestion = new IngestionService(repo);
  const retrieval = new KnowledgeRetrievalService(repo);
  const assembly = new ContextAssemblyService({
    retrievalService: retrieval,
    tokenBudget: 500, // Small test budget
    reservedSystemTokens: 100,
    reservedResponseTokens: 100
  });

  // Ingest multiple large passages
  for (let i = 1; i <= 5; i++) {
    await ingestion.ingestRecord({
      sourceType: 'file',
      data: { id: `doc_${i}`, content: `Passage ${i}: ` + 'Accessibility content line '.repeat(30) },
      metadata: { scenario: 'general' }
    });
  }

  const assembled = await assembly.assembleContext({
    systemInstruction: 'You are an AI assistant.',
    userQuery: 'Tell me about accessibility',
    scenario: 'general'
  });

  assert.equal(assembled.contextMetadata.wasTrimmed, true);
  assert.ok(assembled.contextMetadata.estimatedTokens.totalEstimatedTokens <= 600);
});

test('8. Unrelated user preferences and other users data are not included', async () => {
  const prefRepo = new InMemoryUserPreferenceRepository();
  const prefService = new UserPreferenceService(prefRepo);
  const assembly = new ContextAssemblyService({ prefService });

  // User A gives consent for vegan preference
  await prefService.updatePreferences('user_A', {
    consentGiven: true,
    preferences: { dietary: 'vegan', lang: 'te' }
  });

  // User B has not given consent / different profile
  await prefService.updatePreferences('user_B', {
    consentGiven: false,
    preferences: { secretNote: 'do not leak me' }
  });

  const contextA = await assembly.assembleContext({ userQuery: 'hi', userId: 'user_A' });
  const contextB = await assembly.assembleContext({ userQuery: 'hi', userId: 'user_B' });

  assert.deepEqual(contextA.userPreferences, { dietary: 'vegan', lang: 'te' });
  assert.equal(contextB.userPreferences, null); // Secret note not included
});

test('9. Concurrent ingestion does not produce duplicate records', async () => {
  const repo = new InMemoryKnowledgeRepository();
  const ingestion = new IngestionService(repo);

  const payload = {
    sourceType: 'product_menu',
    data: { id: 'item_concurrent_1', content: 'Concurrent item content' }
  };

  // Launch 5 concurrent ingestion promises simultaneously
  const results = await Promise.all([
    ingestion.ingestRecord(payload),
    ingestion.ingestRecord(payload),
    ingestion.ingestRecord(payload),
    ingestion.ingestRecord(payload),
    ingestion.ingestRecord(payload)
  ]);

  const inserted = results.filter(r => r.status === 'INSERTED');
  const skipped = results.filter(r => r.status === 'SKIPPED_DUPLICATE');

  assert.equal(inserted.length, 1);
  assert.equal(skipped.length, 4);
});

test('10. Restaurant and Ecommerce adapters use the same generic services', async () => {
  const res1 = await restaurantAdapter.ingestMenuItem({
    id: 'rest_dish_1',
    name: 'Veg Dosa',
    price: 150,
    description: 'Crispy rice crepe'
  });

  const res2 = await ecommerceAdapter.ingestProduct({
    productId: 'ecom_prod_1',
    title: 'Wireless Headphones',
    price: 99,
    specs: 'Noise canceling bluetooth'
  });

  assert.equal(res1.status, 'INSERTED');
  assert.equal(res2.status, 'INSERTED');

  const contextRest = await restaurantAdapter.assembleDiningQueryContext({
    query: 'Dosa',
    userId: 'u1'
  });

  const contextEcom = await ecommerceAdapter.assembleEcommerceQueryContext({
    query: 'Headphones',
    userId: 'u1'
  });

  assert.equal(contextRest.contextMetadata.scenario, 'restaurant');
  assert.equal(contextEcom.contextMetadata.scenario, 'ecommerce');
});
