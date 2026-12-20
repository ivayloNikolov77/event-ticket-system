
import { z } from "zod";

const categoriesSchema = z
  .array(z.string().trim().min(1).max(100))
  .transform((categories) => categories.map((category) => category.toUpperCase()));

const locationsSchema = z
  .array(z.string().trim().min(1).max(100));

export const replacePreferencesSchema = z
  .object({
    categories: categoriesSchema,
    locations: locationsSchema,
    isActive: z.boolean().default(true),
  })
  .superRefine((preferences, ctx) => {
    if (new Set(preferences.categories).size !== preferences.categories.length) {
      ctx.addIssue({
        code: "custom",
        path: ["categories"],
        message: "Duplicate categories are not allowed",
      });
    }

    if (new Set(preferences.locations).size !== preferences.locations.length) {
      ctx.addIssue({
        code: "custom",
        path: ["locations"],
        message: "Duplicate locations are not allowed",
      });
    }
  });

export const userIdSchema = z.uuid();

export type ReplacePreferencesInput = z.infer<
  typeof replacePreferencesSchema
>;
