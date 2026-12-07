import { ingestionService } from '../services/ingestionService.js';
import { knowledgeRetrievalService } from '../services/knowledgeRetrievalService.js';
import { contextAssemblyService } from '../services/contextAssemblyService.js';

export class EcommerceAdapter {
  constructor() {
    this.ingestion = ingestionService;
    this.retrieval = knowledgeRetrievalService;
    this.assembly = contextAssemblyService;
  }

  async ingestProduct(productData) {
    return this.ingestion.ingestRecord({
      sourceType: 'product_menu',
      data: {
        id: productData.productId || productData.id,
        name: productData.title || productData.name,
        content: `Product: ${productData.title || productData.name}. Price: $${productData.price}. Specs: ${productData.specs || productData.description}.`
      },
      metadata: { scenario: 'ecommerce', category: productData.category }
    });
  }

  async ingestProductReview({ provider, reviewId, text, rating }) {
    return this.ingestion.ingestRecord({
      sourceType: 'review',
      data: { provider, reviewId, text, content: text },
      metadata: { scenario: 'ecommerce', rating }
    });
  }

  async assembleEcommerceQueryContext({ query, userId, conversationHistory }) {
    return this.assembly.assembleContext({
      systemInstruction: 'You are Drishti AI, an accessible e-commerce shopping assistant.',
      userQuery: query,
      scenario: 'ecommerce',
      userId,
      conversationHistory
    });
  }
}

export const ecommerceAdapter = new EcommerceAdapter();

