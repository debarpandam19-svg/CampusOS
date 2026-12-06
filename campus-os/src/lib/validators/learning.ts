import { z } from "zod";
import { optionalNullableText, uuidSchema } from "./common";

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code (e.g. #6366f1)");

export const createSubjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Subject name is required")
    .max(120, "Subject name must be 120 characters or less"),
  code: optionalNullableText(32, "Course code"),
  color: hexColorSchema.default("#6366f1"),
});

export const updateSubjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Subject name cannot be empty")
      .max(120, "Subject name must be 120 characters or less")
      .optional(),
    code: optionalNullableText(32, "Course code"),
    color: hexColorSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export const createTopicSchema = z.object({
  subject_id: uuidSchema,
  title: z
    .string()
    .trim()
    .min(1, "Topic title is required")
    .max(200, "Topic title must be 200 characters or less"),
  notes: optionalNullableText(4000, "Notes"),
  is_completed: z.boolean().default(false),
});

export const updateTopicSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Topic title cannot be empty")
      .max(200, "Topic title must be 200 characters or less")
      .optional(),
    notes: optionalNullableText(4000, "Notes"),
    is_completed: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;
export type CreateTopicInput = z.infer<typeof createTopicSchema>;
export type UpdateTopicInput = z.infer<typeof updateTopicSchema>;
