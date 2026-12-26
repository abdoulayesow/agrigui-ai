-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "allNotificationsOptOut" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "priceAlertsOptOut" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "quietHoursEnd" INTEGER,
ADD COLUMN     "quietHoursStart" INTEGER;
