import { z } from "zod";
import { aiModeSchema } from "@/lib/validators/ai";
import { optionalNullableText } from "@/lib/validators/common";

export const COLOR_MODES = ["light", "dark", "system"] as const;
export const THEME_IDS = [
  "emerald",
  "ocean",
  "lavender",
  "amber",
  "graphite",
] as const;

export const colorModeSchema = z.enum(COLOR_MODES);
export const themeIdSchema = z.enum(THEME_IDS);
export const weekStartsOnSchema = z.enum(["monday", "sunday"]);
export const timeFormatSchema = z.enum(["system", "12h", "24h"]);

export const updatePreferencesSchema = z
  .object({
    display_name: optionalNullableText(80, "Display name"),
    color_mode: colorModeSchema.optional(),
    theme_id: themeIdSchema.optional(),
    week_starts_on: weekStartsOnSchema.optional(),
    time_format: timeFormatSchema.optional(),
    default_ai_mode: aiModeSchema.optional(),
    ai_include_overview: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one preference field to update",
  });

export const deleteAccountSchema = z.object({
  confirmation: z.literal("DELETE", {
    message: 'Type "DELETE" to confirm permanent account deletion.',
  }),
});

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
