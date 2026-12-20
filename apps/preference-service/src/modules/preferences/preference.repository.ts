
import { prisma } from "../../config/database.js";
import type { ReplacePreferencesInput } from "./preference.schema.js";

const preferenceInclude = {
  categories: {
    select: {
      category: true,
    },
  },
  locations: {
    select: {
      location: true,
    },
  },
};

export async function findPreferencesByUserId(userId: string) {
  return prisma.userPreference.findUnique({
    where: { userId },
    include: preferenceInclude,
  });
}

export async function replacePreferences(
  userId: string,
  input: ReplacePreferencesInput,
) {
  return prisma.userPreference.upsert({
    where: { userId },

    // Create preferences if this user doesn't have any yet.
    create: {
      userId,
      isActive: input.isActive,
      categories: {
        create: input.categories.map((category) => ({ category })),
      },
      locations: {
        create: input.locations.map((location) => ({ location })),
      },
    },

    // Replace all existing preferences if the user already exists.
    update: {
      isActive: input.isActive,
      categories: {
        deleteMany: {},
        create: input.categories.map((category) => ({ category })),
      },
      locations: {
        deleteMany: {},
        create: input.locations.map((location) => ({ location })),
      },
    },

    include: preferenceInclude,
  });
}

export async function findUsersMatchingEvent(
  category: string,
  location: string,
) {
  const normalizedCategory = category.trim().toUpperCase();
  const normalizedLocation = location.trim();

  const preferences = await prisma.userPreference.findMany({
    where: {
      isActive: true,
      AND: [
        {
          OR: [
            { categories: { none: {} } },
            {
              categories: {
                some: { category: normalizedCategory },
              },
            },
          ],
        },
        {
          OR: [
            { locations: { none: {} } },
            {
              locations: {
                some: { location: normalizedLocation },
              },
            },
          ],
        },
      ],
    },
    select: {
      userId: true,
    },
  });

  return preferences.map((preference) => preference.userId);
}