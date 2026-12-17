-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "stripeAttempt" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "stripeCancelAtEnd" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "stripeLive" BOOLEAN,
ADD COLUMN     "stripeRenewsAt" TIMESTAMP(3),
ADD COLUMN     "stripeStatus" TEXT,
ADD COLUMN     "stripeSubscriptionId" TEXT,
ADD COLUMN     "stripeSyncedAt" TIMESTAMP(3),
ADD COLUMN     "whatsappBudgetCents" INTEGER,
ADD COLUMN     "whatsappCapCents" INTEGER;

-- AlterTable
ALTER TABLE "whatsapp_phone_numbers" ADD COLUMN     "businessVerification" TEXT,
ADD COLUMN     "healthCheckedAt" TIMESTAMP(3),
ADD COLUMN     "metaSendState" TEXT,
ADD COLUMN     "paymentIssue" BOOLEAN;

-- CreateTable
CREATE TABLE "stripe_events" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stripe_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "whatsapp_usage" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "phoneId" TEXT NOT NULL,
    "messageId" TEXT,
    "category" TEXT NOT NULL,
    "market" TEXT NOT NULL,
    "pricingType" TEXT NOT NULL,
    "costUnits" INTEGER,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "whatsapp_usage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "whatsapp_usage_tenantId_occurredAt_idx" ON "whatsapp_usage"("tenantId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_usage_phoneId_messageId_key" ON "whatsapp_usage"("phoneId", "messageId");

-- CreateIndex
CREATE UNIQUE INDEX "tenants_stripeCustomerId_key" ON "tenants"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "tenants_stripeSubscriptionId_key" ON "tenants"("stripeSubscriptionId");

-- AddForeignKey
ALTER TABLE "whatsapp_usage" ADD CONSTRAINT "whatsapp_usage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whatsapp_usage" ADD CONSTRAINT "whatsapp_usage_phoneId_fkey" FOREIGN KEY ("phoneId") REFERENCES "whatsapp_phone_numbers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
