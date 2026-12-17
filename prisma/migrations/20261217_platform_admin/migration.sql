-- Existing workspaces continue to operate with their current plan and credentials.
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'PAUSED', 'CANCELLED');
ALTER TABLE "users" ADD COLUMN "disabledAt" TIMESTAMP(3);
ALTER TABLE "tenants"
    ADD COLUMN "subscriptionStatus" "SubscriptionStatus",
    ADD COLUMN "subscriptionEndsOn" DATE;
ALTER TABLE "whatsapp_phone_numbers" ADD COLUMN "pausedAt" TIMESTAMP(3);
CREATE TABLE "platform_admin_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "platform_admin_events_createdAt_idx" ON "platform_admin_events"("createdAt");
