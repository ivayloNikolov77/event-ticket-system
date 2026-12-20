
import { AppError } from "../../utils/app-error.js";
import {
  findPreferencesByUserId,
  replacePreferences,
} from "./preference.repository.js";
import type { ReplacePreferencesInput } from "./preference.schema.js";

export async function getUserPreferences(userId: string) {
  const preferences = await findPreferencesByUserId(userId);

  if (!preferences) {
    throw new AppError("Preferences not found for this user", 404);
  }

  return {
    userId: preferences.userId,
    isActive: preferences.isActive,
    categories: preferences.categories.map((item) => item.category),
    locations: preferences.locations.map((item) => item.location),
    createdAt: preferences.createdAt,
    updatedAt: preferences.updatedAt,
  };
}

export async function saveUserPreferences(
  userId: string,
  input: ReplacePreferencesInput,
) {
  const preferences = await replacePreferences(userId, input);

  return {
    userId: preferences.userId,
    isActive: preferences.isActive,
    categories: preferences.categories.map((item) => item.category),
    locations: preferences.locations.map((item) => item.location),
    createdAt: preferences.createdAt,
    updatedAt: preferences.updatedAt,
  };
}
