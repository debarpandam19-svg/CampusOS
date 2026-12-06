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
