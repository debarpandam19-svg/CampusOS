import { z } from "zod";

export const taskPrioritySchema = z.enum(["low", "medium", "high"]);
export const taskStatusSchema = z.enum(["pending", "in_progress", "completed"]);
export const taskCategorySchema = z.enum([
  "assignment",
  "reminder",
  "general",
]);

export const uuidSchema = z.string().uuid("Invalid ID format");

const optionalNullableText = (maxLen: number, label: string) =>
  z
    .string()
    .trim()
    .max(maxLen, `${label} must be ${maxLen} characters or less`)
    .transform((val) => (val === "" ? null : val))
    .nullable()
    .optional();

const optionalNullableUuid = z
  .union([uuidSchema, z.literal(""), z.null()])
  .transform((val) => (val === "" ? null : val))
  .optional();

const optionalNullableDueDate = z
  .union([z.string().trim(), z.null()])
  .transform((val, ctx) => {
    if (val === null || val === "") return null;
    const parsed = new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid due date format",
      });
      return z.NEVER;
    }
    return parsed.toISOString();
  })
  .optional();

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must be 200 characters or less"),
  description: optionalNullableText(2000, "Description"),
  priority: taskPrioritySchema.default("medium"),
  status: taskStatusSchema.default("pending"),
  category: taskCategorySchema.default("general"),
  due_date: optionalNullableDueDate,
  subject_id: optionalNullableUuid,
  project_id: optionalNullableUuid,
});

export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title cannot be empty")
      .max(200, "Title must be 200 characters or less")
      .optional(),
    description: optionalNullableText(2000, "Description"),
    priority: taskPrioritySchema.optional(),
    status: taskStatusSchema.optional(),
    category: taskCategorySchema.optional(),
    due_date: optionalNullableDueDate,
    subject_id: optionalNullableUuid,
    project_id: optionalNullableUuid,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export const listTasksQuerySchema = z.object({
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  category: taskCategorySchema.optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ListTasksFilters = z.infer<typeof listTasksQuerySchema>;
