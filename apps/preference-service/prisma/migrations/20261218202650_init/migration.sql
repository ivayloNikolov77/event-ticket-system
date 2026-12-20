-- CreateTable
CREATE TABLE "user_preferences" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preference_categories" (
    "id" UUID NOT NULL,
    "preferenceId" UUID NOT NULL,
    "category" TEXT NOT NULL,

    CONSTRAINT "preference_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preference_locations" (
    "id" UUID NOT NULL,
    "preferenceId" UUID NOT NULL,
    "location" TEXT NOT NULL,

    CONSTRAINT "preference_locations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_preferences_userId_key" ON "user_preferences"("userId");

-- CreateIndex
CREATE INDEX "preference_categories_category_idx" ON "preference_categories"("category");

-- CreateIndex
CREATE UNIQUE INDEX "preference_categories_preferenceId_category_key" ON "preference_categories"("preferenceId", "category");

-- CreateIndex
CREATE INDEX "preference_locations_location_idx" ON "preference_locations"("location");

-- CreateIndex
CREATE UNIQUE INDEX "preference_locations_preferenceId_location_key" ON "preference_locations"("preferenceId", "location");

-- AddForeignKey
ALTER TABLE "preference_categories" ADD CONSTRAINT "preference_categories_preferenceId_fkey" FOREIGN KEY ("preferenceId") REFERENCES "user_preferences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preference_locations" ADD CONSTRAINT "preference_locations_preferenceId_fkey" FOREIGN KEY ("preferenceId") REFERENCES "user_preferences"("id") ON DELETE CASCADE ON UPDATE CASCADE;
