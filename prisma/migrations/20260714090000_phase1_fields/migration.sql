-- AlterEnum
ALTER TYPE "SubscriptionStatus" ADD VALUE 'pending_checkout';

-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "email" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "name" TEXT,
ADD COLUMN     "stripe_customer_id" TEXT;

-- Remove the temporary default so future inserts must supply email
ALTER TABLE "customers" ALTER COLUMN "email" DROP DEFAULT;

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "pdf_url" TEXT,
ADD COLUMN     "stripe_invoice_id" TEXT;

-- AlterTable
ALTER TABLE "outbox_events" ADD COLUMN     "idempotency_key" TEXT NOT NULL DEFAULT '';

-- Remove the temporary default; existing rows get empty string (there are none in dev)
ALTER TABLE "outbox_events" ALTER COLUMN "idempotency_key" DROP DEFAULT;

-- AlterTable
ALTER TABLE "plans" ADD COLUMN     "stripe_price_id" TEXT,
ADD COLUMN     "stripe_product_id" TEXT,
ADD COLUMN     "unit_amount_minor" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "plans" ALTER COLUMN "unit_amount_minor" DROP DEFAULT;

-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "cancelled_at" TIMESTAMP(3),
ADD COLUMN     "stripe_subscription_id" TEXT,
ALTER COLUMN "status" SET DEFAULT 'pending_checkout',
ALTER COLUMN "current_period_start" SET DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "current_period_end" SET DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE UNIQUE INDEX "customers_stripe_customer_id_key" ON "customers"("stripe_customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "outbox_events_idempotency_key_key" ON "outbox_events"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_stripe_subscription_id_key" ON "subscriptions"("stripe_subscription_id");

-- CreateIndex
CREATE INDEX "subscriptions_tenant_id_stripe_subscription_id_idx" ON "subscriptions"("tenant_id", "stripe_subscription_id");
