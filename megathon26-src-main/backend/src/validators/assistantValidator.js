import { z } from 'zod';

export const assistantMessageSchema = z.object({
  message: z.string().min(1, "Message text cannot be empty"),
  language: z.enum(['en', 'te', 'hi']).default('en'),
  profile: z.enum(['visual', 'motor', 'ageing']).default('visual'),
  context: z.object({
    currentCategory: z.string().optional(),
    tableNumber: z.number().optional(),
    userId: z.string().optional(),
    documentText: z.string().optional(),
    conversationHistory: z.array(z.object({
      role: z.enum(['user', 'assistant']).default('user'),
      text: z.string().optional(),
      content: z.string().optional()
    }).passthrough()).optional(),
    pendingOrderItems: z.array(z.object({
      dishId: z.string(),
      quantity: z.number().int().min(1)
    })).optional(),
    confirmationToken: z.string().optional(),
    idempotencyKey: z.string().optional()
  }).optional()
});
