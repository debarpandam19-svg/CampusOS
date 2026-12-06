import { z } from "zod";

export const uuidSchema = z.string().uuid("Invalid ID format");

export const optionalNullableText = (maxLen: number, label: string) =>
  z
    .string()
    .trim()
    .max(maxLen, `${label} must be ${maxLen} characters or less`)
    .transform((val) => (val === "" ? null : val))
    .nullable()
    .optional();

/**
 * Validates optional ISO datetime or YYYY-MM-DD deadline strings, normalizing to ISO-8601.
 */
export const optionalNullableDateTime = (label: string) =>
  z
    .union([z.string().trim(), z.null()])
    .transform((val, ctx) => {
      if (val === null || val === "") return null;
      const normalized = /^\d{4}-\d{2}-\d{2}$/.test(val)
        ? `${val}T23:59:00.000Z`
        : val;
      const parsed = new Date(normalized);
      if (Number.isNaN(parsed.getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid ${label} format`,
        });
        return z.NEVER;
      }
      return parsed.toISOString();
    })
    .optional();
