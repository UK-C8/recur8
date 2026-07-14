-- Phase 3: Analytics, Rev-Rec, AI Advisory, Reconciliation, Fleet

CREATE TABLE "revenue_snapshots" (
  "id"                  TEXT NOT NULL PRIMARY KEY,
  "tenant_id"           TEXT NOT NULL,
  "snapshot_at"         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "currency"            CHAR(3) NOT NULL,
  "mrr_minor"           BIGINT NOT NULL DEFAULT 0,
  "arr_minor"           BIGINT NOT NULL DEFAULT 0,
  "active_subs"         INTEGER NOT NULL DEFAULT 0,
  "new_subs_period"     INTEGER NOT NULL DEFAULT 0,
  "churned_subs_period" INTEGER NOT NULL DEFAULT 0,
  "gross_churn_rate"    DECIMAL(8,4) NOT NULL DEFAULT 0,
  "net_churn_rate"      DECIMAL(8,4) NOT NULL DEFAULT 0,
  "created_at"          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "revenue_snapshots_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id")
);
CREATE INDEX "revenue_snapshots_tenant_id_snapshot_at_idx" ON "revenue_snapshots"("tenant_id", "snapshot_at");

CREATE TABLE "revrec_schedules" (
  "id"                      TEXT NOT NULL PRIMARY KEY,
  "tenant_id"               TEXT NOT NULL,
  "invoice_id"              TEXT NOT NULL,
  "subscription_id"         TEXT NOT NULL,
  "period_start"            TIMESTAMPTZ NOT NULL,
  "period_end"              TIMESTAMPTZ NOT NULL,
  "total_amount_minor"      INTEGER NOT NULL,
  "recognized_amount_minor" INTEGER NOT NULL DEFAULT 0,
  "deferred_amount_minor"   INTEGER NOT NULL DEFAULT 0,
  "currency"                CHAR(3) NOT NULL,
  "created_at"              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "revrec_schedules_tenant_id_fkey"  FOREIGN KEY ("tenant_id")  REFERENCES "tenants"("id"),
  CONSTRAINT "revrec_schedules_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id"),
  CONSTRAINT "revrec_schedules_invoice_id_key"  UNIQUE ("invoice_id")
);
CREATE INDEX "revrec_schedules_tenant_id_period_start_idx" ON "revrec_schedules"("tenant_id", "period_start");

CREATE TABLE "advisory_insights" (
  "id"              TEXT NOT NULL PRIMARY KEY,
  "tenant_id"       TEXT NOT NULL,
  "subscription_id" TEXT NOT NULL,
  "type"            TEXT NOT NULL,
  "confidence"      DECIMAL(4,3) NOT NULL,
  "reasoning"       TEXT NOT NULL,
  "suggestion"      TEXT NOT NULL,
  "raw_output"      JSONB NOT NULL DEFAULT '{}',
  "model"           TEXT NOT NULL,
  "generated_at"    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "advisory_insights_tenant_id_fkey"       FOREIGN KEY ("tenant_id")       REFERENCES "tenants"("id"),
  CONSTRAINT "advisory_insights_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id")
);
CREATE INDEX "advisory_insights_tenant_id_subscription_id_idx" ON "advisory_insights"("tenant_id", "subscription_id");

CREATE TABLE "reconciliation_runs" (
  "id"                  TEXT NOT NULL PRIMARY KEY,
  "tenant_id"           TEXT NOT NULL,
  "ran_at"              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "status"              TEXT NOT NULL DEFAULT 'pending',
  "ledger_total_minor"  BIGINT NOT NULL DEFAULT 0,
  "gateway_total_minor" BIGINT NOT NULL DEFAULT 0,
  "variance_pct"        DECIMAL(8,4),
  "mismatch_count"      INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "reconciliation_runs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id")
);
CREATE INDEX "reconciliation_runs_tenant_id_ran_at_idx" ON "reconciliation_runs"("tenant_id", "ran_at");

CREATE TABLE "reconciliation_mismatches" (
  "id"                   TEXT NOT NULL PRIMARY KEY,
  "run_id"               TEXT NOT NULL,
  "invoice_id"           TEXT,
  "external_invoice_id"  TEXT,
  "ledger_amount_minor"  INTEGER,
  "gateway_amount_minor" INTEGER,
  "reason"               TEXT NOT NULL,
  CONSTRAINT "reconciliation_mismatches_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "reconciliation_runs"("id")
);

CREATE TABLE "fleet_products" (
  "id"           TEXT NOT NULL PRIMARY KEY,
  "tenant_id"    TEXT NOT NULL UNIQUE,
  "product_name" TEXT NOT NULL,
  "category"     TEXT NOT NULL,
  "status"       TEXT NOT NULL DEFAULT 'test',
  "pricing_note" TEXT,
  "onboarded_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "fleet_products_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id")
);
