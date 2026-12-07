import { z } from 'zod';

export const testTtsSchema = z.object({
  text: z.string().min(1, "text parameter is required for TTS synthesis"),
  gender: z.enum(['male', 'female']).default('female')
});

export const testNmtSchema = z.object({
  inputText: z.string().min(1, "inputText parameter is required for NMT translation")
});
