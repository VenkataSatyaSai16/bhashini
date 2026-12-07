import { z } from 'zod';

export const createServiceRequestSchema = z.object({
  tableNumber: z.number().default(4),
  requestType: z.enum(['WAITER_CALL', 'WATER', 'BILL', 'ASSISTANCE', 'FEEDBACK']).default('WAITER_CALL'),
  details: z.string().optional()
});

export const updateServiceRequestStatusSchema = z.object({
  status: z.enum(['SUBMITTED', 'ACKNOWLEDGED', 'IN_PROGRESS', 'COMPLETED'])
});

