import { z } from "zod";
import { optionalNullableText, uuidSchema } from "./common";

export const projectStatusSchema = z.enum([
  "planning",
  "in_progress",
  "completed",
  "on_hold",
]);

const safeHttpUrlSchema = z
  .string()
  .trim()
  .url("Each link must be a valid URL (e.g. https://github.com/...)")
  .refine(
    (val) => val.startsWith("https://") || val.startsWith("http://"),
    "Links must start with http:// or https://"
  );

const optionalNullableDateString = z
  .union([z.string().trim(), z.null()])
  .transform((val, ctx) => {
    if (val === null || val === "") return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Target date must use YYYY-MM-DD format",
      });
      return z.NEVER;
    }
    const parsed = new Date(`${val}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid target date",
      });
      return z.NEVER;
    }
    return val;
  })
  .optional();

export const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Project title is required")
    .max(200, "Project title must be 200 characters or less"),
  description: optionalNullableText(2000, "Description"),
  status: projectStatusSchema.default("planning"),
  target_date: optionalNullableDateString,
  links: z
    .array(safeHttpUrlSchema)
    .max(20, "You can attach up to 20 links per project")
    .default([]),
});

export const updateProjectSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Project title cannot be empty")
      .max(200, "Project title must be 200 characters or less")
      .optional(),
    description: optionalNullableText(2000, "Description"),
    status: projectStatusSchema.optional(),
    target_date: optionalNullableDateString,
    links: z
      .array(safeHttpUrlSchema)
      .max(20, "You can attach up to 20 links per project")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export const listProjectsQuerySchema = z.object({
  status: projectStatusSchema.optional(),
});

export const createMilestoneSchema = z.object({
  project_id: uuidSchema,
  title: z
    .string()
    .trim()
    .min(1, "Milestone title is required")
    .max(200, "Milestone title must be 200 characters or less"),
  is_completed: z.boolean().default(false),
  sort_order: z.number().int().min(0).max(10000).default(0),
});

export const updateMilestoneSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Milestone title cannot be empty")
      .max(200, "Milestone title must be 200 characters or less")
      .optional(),
    is_completed: z.boolean().optional(),
    sort_order: z.number().int().min(0).max(10000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;
export type UpdateMilestoneInput = z.infer<typeof updateMilestoneSchema>;
