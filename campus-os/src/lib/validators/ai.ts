import { z } from "zod";
import { uuidSchema } from "./common";
import { taskPrioritySchema } from "./tasks";

export const aiModeSchema = z.enum([
  "explain",
  "summarize",
  "breakdown",
  "study_plan",
]);

export const MAX_TEXT_ATTACHMENT_CHARS = 30_000;
export const MAX_INLINE_ATTACHMENT_BYTES = 3 * 1024 * 1024;
export const MAX_ATTACHMENTS = 3;

export const ALLOWED_INLINE_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const aiTextAttachmentSchema = z.object({
  kind: z.literal("text"),
  name: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(1).max(120),
  content: z
    .string()
    .min(1, "Attached text file cannot be empty")
    .max(
      MAX_TEXT_ATTACHMENT_CHARS,
      `Text attachment must be ${MAX_TEXT_ATTACHMENT_CHARS} characters or less`
    ),
});

export const aiInlineAttachmentSchema = z.object({
  kind: z.literal("inline"),
  name: z.string().trim().min(1).max(180),
  mimeType: z.enum(ALLOWED_INLINE_MIME_TYPES),
  data: z
    .string()
    .trim()
    .min(1, "Attached file data cannot be empty")
    .regex(/^[A-Za-z0-9+/=]+$/, "Invalid base64 attachment payload"),
});

export const aiAttachmentSchema = z.discriminatedUnion("kind", [
  aiTextAttachmentSchema,
  aiInlineAttachmentSchema,
]);

export const aiContextSchema = z.object({
  taskIds: z.array(uuidSchema).max(8, "Select up to 8 tasks").default([]),
  subjectIds: z.array(uuidSchema).max(6, "Select up to 6 subjects").default([]),
  projectIds: z.array(uuidSchema).max(6, "Select up to 6 projects").default([]),
  includeOverview: z.boolean().default(false),
});

export const aiChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(6000),
});

export const aiRequestSchema = z
  .object({
    mode: aiModeSchema,
    prompt: z
      .string()
      .trim()
      .min(1, "Please enter a prompt or topic")
      .max(6000, "Prompt must be 6000 characters or less"),
    history: z
      .array(aiChatTurnSchema)
      .max(12, "Conversation history can include up to 12 turns")
      .default([]),
    includeContext: z.boolean().optional(),
    context: aiContextSchema.optional(),
    attachments: z
      .array(aiAttachmentSchema)
      .max(MAX_ATTACHMENTS, `Attach up to ${MAX_ATTACHMENTS} files per request`)
      .default([]),
  })
  .superRefine((val, ctx) => {
    let totalBytes = 0;
    for (const att of val.attachments) {
      if (att.kind === "inline") {
        // Estimate decoded bytes from base64 length
        totalBytes += Math.floor((att.data.length * 3) / 4);
      }
    }
    if (totalBytes > MAX_INLINE_ATTACHMENT_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Total binary attachment size must be 3 MB or less.",
        path: ["attachments"],
      });
    }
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
export type AiChatTurnInput = z.infer<typeof aiChatTurnSchema>;
export type AiAttachmentInput = z.infer<typeof aiAttachmentSchema>;
export type AiContextInput = z.infer<typeof aiContextSchema>;
export type AiRequestInput = z.infer<typeof aiRequestSchema>;
export type BreakdownStep = z.infer<typeof breakdownStepSchema>;
export type BreakdownResult = z.infer<typeof breakdownResponseSchema>;
