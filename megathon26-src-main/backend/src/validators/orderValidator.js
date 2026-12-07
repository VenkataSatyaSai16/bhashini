import { z } from 'zod';

export const createOrderSchema = z.object({
  items: z.array(
    z.object({
      dishId: z.string().min(1, "dishId is required"),
      quantity: z.number().int().min(1, "Quantity must be at least 1")
    })
  ).min(1, "Order must contain at least one item"),
  tableNumber: z.number().default(4),
  confirmedExplicitly: z.literal(true, {
    errorMap: () => ({ message: "Explicit confirmation is required before placing order" })
  }),
  idempotencyKey: z.string().optional()
});

