import { ingestionService } from '../services/ingestionService.js';
import { knowledgeRetrievalService } from '../services/knowledgeRetrievalService.js';
import { contextAssemblyService } from '../services/contextAssemblyService.js';

export class RestaurantAdapter {
  constructor() {
    this.ingestion = ingestionService;
    this.retrieval = knowledgeRetrievalService;
    this.assembly = contextAssemblyService;
  }

  async ingestMenuItem(dishData) {
    return this.ingestion.ingestRecord({
      sourceType: 'product_menu',
      data: {
        id: dishData.id,
        name: dishData.name,
        price: dishData.price,
        description: dishData.description,
        content: `Dish: ${dishData.name?.en || dishData.name}. Price: ₹${dishData.price}. Description: ${dishData.description?.en || dishData.description}. Allergens: ${(dishData.allergens || []).join(', ')}.`
      },
      metadata: { scenario: 'restaurant', category: dishData.category, isVeg: dishData.isVeg }
    });
  }

  async ingestRestaurantReview({ provider, reviewId, text, rating }) {
    return this.ingestion.ingestRecord({
      sourceType: 'review',
      data: { provider, reviewId, text, content: text },
      metadata: { scenario: 'restaurant', rating }
    });
  }

  async assembleDiningQueryContext({ query, userId, conversationHistory }) {
    return this.assembly.assembleContext({
      systemInstruction: 'You are Drishti AI, an accessible dining assistant.',
      userQuery: query,
      scenario: 'restaurant',
      userId,
      conversationHistory
    });
  }
}

export const restaurantAdapter = new RestaurantAdapter();

