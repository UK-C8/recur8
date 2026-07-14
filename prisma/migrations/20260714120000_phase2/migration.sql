Loaded Prisma config from prisma.config.ts.

-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "gstin" TEXT,
ADD COLUMN     "razorpay_customer_id" TEXT,
ADD COLUMN     "state_code" CHAR(2);

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "gst_breakdown" JSONB,
ADD COLUMN     "is_credit_note" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "original_invoice_id" TEXT;

-- AlterTable
ALTER TABLE "plans" ADD COLUMN     "pricing_tiers" JSONB,
ADD COLUMN     "razorpay_plan_id" TEXT;

-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "gateway" TEXT NOT NULL DEFAULT 'stripe',
ADD COLUMN     "paused_at" TIMESTAMP(3),
ADD COLUMN     "razorpay_subscription_id" TEXT;

-- CreateTable
CREATE TABLE "tenant_configs" (
    "id" TEXT NOT NULL,
    "afa_exempt_ceiling_default" INTEGER NOT NULL DEFAULT 1500000,
    "afa_exempt_ceiling_specified" INTEGER NOT NULL DEFAULT 10000000,
    "dunning_schedule" JSONB NOT NULL DEFAULT '[1,3,5,7]',
    "max_dunning_attempts" INTEGER NOT NULL DEFAULT 4,
    "grace_period_days" INTEGER NOT NULL DEFAULT 7,
    "notification_email" TEXT,
    "supplier_gstin" TEXT,
    "supplier_state_code" CHAR(2),
    "lut_active" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mandates" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "external_mandate_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "max_amount_minor" INTEGER,
    "currency" CHAR(3) NOT NULL,
    "auth_type" TEXT,
    "next_charge_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mandates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mandates_subscription_id_key" ON "mandates"("subscription_id");

-- CreateIndex
CREATE UNIQUE INDEX "mandates_external_mandate_id_key" ON "mandates"("external_mandate_id");

-- CreateIndex
CREATE UNIQUE INDEX "customers_razorpay_customer_id_key" ON "customers"("razorpay_customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_razorpay_subscription_id_key" ON "subscriptions"("razorpay_subscription_id");

-- AddForeignKey
ALTER TABLE "tenant_configs" ADD CONSTRAINT "tenant_configs_id_fkey" FOREIGN KEY ("id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mandates" ADD CONSTRAINT "mandates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mandates" ADD CONSTRAINT "mandates_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mandates" ADD CONSTRAINT "mandates_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- RLS for mandates and tenant_configs
ALTER TABLE "mandates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_configs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "mandates"
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation ON "tenant_configs"
  USING (id = current_setting('app.current_tenant_id', true));
