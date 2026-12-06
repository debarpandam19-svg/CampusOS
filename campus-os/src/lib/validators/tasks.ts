import { z } from "zod";
import {
  optionalNullableDateTime,
  optionalNullableText,
  uuidSchema,
} from "./common";

export const taskPrioritySchema = z.enum(["low", "medium", "high"]);
export const taskStatusSchema = z.enum(["pending", "in_progress", "completed"]);
export const taskCategorySchema = z.enum([
  "assignment",
  "reminder",
  "general",
]);

const optionalNullableUuid = z
  .union([uuidSchema, z.literal(""), z.null()])
  .transform((val) => (val === "" ? null : val))
  .optional();

const optionalNullableDueDate = optionalNullableDateTime("due date and time");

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
