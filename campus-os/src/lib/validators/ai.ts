import { z } from "zod";
import { taskPrioritySchema } from "./tasks";

export const aiModeSchema = z.enum([
  "explain",
  "summarize",
  "breakdown",
  "study_plan",
]);

export const aiRequestSchema = z.object({
  mode: aiModeSchema,
  prompt: z
    .string()
    .trim()
    .min(1, "Please enter a prompt or topic")
    .max(6000, "Prompt must be 6000 characters or less"),
  includeContext: z.boolean().default(true),
});

export const breakdownStepSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).default(""),
  priority: z
    .string()
    .trim()
    .transform((val) => val.toLowerCase())
    .pipe(taskPrioritySchema.catch("medium")),
});

export const breakdownResponseSchema = z.object({
  summary: z.string().trim().min(1),
  steps: z.array(breakdownStepSchema).min(1).max(12),
});

export type AiMode = z.infer<typeof aiModeSchema>;
export type AiRequestInput = z.infer<typeof aiRequestSchema>;
export type BreakdownStep = z.infer<typeof breakdownStepSchema>;
export type BreakdownResult = z.infer<typeof breakdownResponseSchema>;
