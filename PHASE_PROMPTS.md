# Recur8 — PHASE_PROMPTS.md

Sequential, self-contained prompts for Claude Code. Each phase assumes CLAUDE.md is in the repo root and has been read. Do not start a phase until the prior phase's acceptance criteria are met and confirmed.

---

## Phase 0 — Foundations & architecture

```
Read CLAUDE.md in this repo root fully before doing anything else.

Set up the Recur8 project foundation:

1. Initialize a Next.js (App Router, TypeScript, Tailwind) project named `recur8`.
2. Set up Prisma with a Neon Postgres connection (use the direct, non-pooled
   connection string for migrations — read from DIRECT_DATABASE_URL env var;
   pooled connection from DATABASE_URL for the app at runtime).
3. Design and migrate the initial schema:
   - tenants (id, name, provider_credentials JSONB encrypted, created_at)
   - plans (id, tenant_id, name, pricing_model enum[flat, tiered, per_seat, usage],
     currency, billing_interval, version, is_active, created_at)
   - customers (id, tenant_id, external_ids JSONB, country, created_at)
   - subscriptions (id, tenant_id, customer_id, plan_id, plan_version, status,
     current_period_start, current_period_end, created_at)
   - invoices (id, tenant_id, subscription_id, amount_minor, currency, status,
     gst_metadata JSONB, sequential_number, created_at)
   - jobs (id, type, payload JSONB, status, attempt_count, next_attempt_at,
     idempotency_key UNIQUE, created_at, updated_at)
   - outbox_events (id, tenant_id, event_type, payload JSONB, delivered_at, created_at)
   - audit_log (id, tenant_id, actor, action, target, metadata JSONB, created_at)
   Let Prisma's own enum handling create types — do not hand-write CREATE TYPE
   statements.
4. Add Postgres row-level security policies scoping every tenant-owned table
   by tenant_id.
5. Scaffold the internal PaymentGateway interface (TypeScript) with two
   stub implementations: StripeGateway and RazorpayGateway. Methods:
   createCustomer, createCheckoutSession, chargeRecurring, refund,
   verifyWebhookSignature. Leave implementations as TODO stubs for Phase 1/2.
6. Set up Stripe test-mode and Razorpay test-mode SDK clients, reading keys
   from env vars (do not hardcode).
7. Set up GitHub Actions CI: lint, typecheck, Prisma migrate diff check on PR.
8. Deploy the empty scaffold to Vercel (free tier) and confirm it builds.

Do not build any billing logic yet. This phase is foundations only. When done,
report: schema created, RLS policies applied, CI green, Vercel deploy URL,
and confirm the free-tier Postgres job queue design in CLAUDE.md Section 0
still looks sufficient at this point.
```

---

## Phase 1 — MVP: Stripe + core lifecycle + basic invoicing

```
Read CLAUDE.md before starting. Phase 0 is complete (schema, RLS, gateway
interface stubs, CI, Vercel deploy).

Build Phase 1 (FR/BR mapping: BR-1, BR-2 [Stripe half], BR-6):

1. Implement plan catalog CRUD (admin console route group) for flat and
   per-seat pricing models only (tiered/usage deferred to Phase 2).
   Enforce immutable version pinning: editing a plan creates a new version;
   existing subscriptions keep their subscribed price_version.
2. Implement StripeGateway fully: provider-hosted Checkout/Elements session
   creation, SCA/3DS support, saved payment methods, refunds.
3. Implement subscription lifecycle: create, upgrade, downgrade, cancel
   (immediate + end-of-term), with day-accurate proration calculated to the
   minor unit (cents). Add a preview endpoint that returns the exact amount
   that create/upgrade/downgrade would charge, matching to the minor unit.
4. Implement idempotent Stripe webhook ingestion: verify signature, write to
   outbox_events + business tables in one transaction, dedupe on Stripe event
   id (unique constraint).
5. Implement basic (non-GST) invoice generation via react-pdf, using the
   module-level cache + useDeclarations() hook pattern for the async/sync
   boundary (do not call hooks inside react-pdf document components).
6. Build admin console v1: tenant list, plan management, customer list,
   subscription list/detail, basic invoice list.
7. Wire up Resend for invoice-issued email notifications (test mode).

Acceptance criteria for this phase:
- One fleet product's plan can be created, a test customer can subscribe via
  Stripe Checkout in test mode, upgrade/downgrade/cancel work with correct
  proration verified against manual calculation, and a basic invoice PDF
  generates correctly.
- Webhook replay (send the same Stripe test event twice) does not double-process.

Report completion against these criteria before moving to Phase 2.
```

---

## Phase 2 — India rails + GST + dunning + portal

```
Read CLAUDE.md before starting. Phase 1 is complete and its acceptance
criteria confirmed.

Build Phase 2 (FR/BR mapping: BR-2 [Razorpay half], BR-3, BR-4, BR-5, BR-7):

1. Implement RazorpayGateway: UPI Autopay and card e-mandate registration
   with AFA, recurring debits within mandate cap, mandate pause/modify/revoke.
   Route new subscriptions to Stripe or Razorpay automatically based on
   customer country/currency.
2. Implement the pre-debit/post-debit notification workflow using the
   Postgres jobs table: on mandate registration, schedule a job with
   next_attempt_at = charge_date - 24h (minimum) for the pre-debit notice,
   and a post-debit job on successful charge. Store AFA-exempt ceiling
   (default Rs 15,000; Rs 1,00,000 for configured categories) as a per-tenant
   config value, not a constant.
3. Build the worker process (Railway) that polls the jobs table with
   SELECT ... FOR UPDATE SKIP LOCKED every 60 seconds, processes due jobs,
   and re-enqueues failures with exponential backoff up to a configurable
   max attempt count.
4. Implement GST invoice/credit-note generation as a pure, independently
   tested module: GSTIN checksum validation, SAC 9983/998314 assignment,
   place-of-supply determination, CGST+SGST vs IGST split, 18% rate,
   LUT-based zero-rating for overseas customers, reverse-charge flags for
   imported services, sequential per-tenant invoice numbering. Flag clearly
   in the admin console that GST templates are pending CA sign-off before
   any live invoice is issued to a real customer.
5. Implement the dunning engine: on failed recurring charge, schedule
   retries via the jobs table on a configurable backoff schedule, send
   customer + operator notifications via Resend, apply a grace period,
   and auto-downgrade/cancel on retry exhaustion. All retries keyed by
   idempotency_key so a retried charge cannot double-charge.
6. Implement tiered/volume and usage/metered pricing models (deferred from
   Phase 1), plus pause/resume subscription states.
7. Build the customer self-serve portal: view subscription, view/download
   invoices, update payment method, view mandate status (India customers).

Acceptance criteria for this phase:
- A test Indian customer can register a UPI Autopay mandate, receive a
  pre-debit notice at least 24h before a scheduled test debit, and the debit
  succeeds within the mandate cap.
- A GST invoice generates with correct tax split for at least one domestic
  and one export (LUT zero-rated) test case — flag both for CA review, do
  not treat as final until CA sign-off is recorded.
- A simulated failed charge triggers dunning, retries on schedule, and
  cancels the subscription after exhausting retries in a test scenario.

Report completion against these criteria, and explicitly flag the GST
templates and rev-rec treatment as pending CA sign-off, before moving to
Phase 3.
```

---

## Phase 3 — Analytics, AI, fleet onboarding, GA

```
Read CLAUDE.md before starting. Phase 2 is complete, its acceptance criteria
confirmed, and GST templates are either CA-signed-off or explicitly flagged
as still pending (do not treat as production-ready until sign-off is recorded).

Build Phase 3 (remaining BRD requirements: analytics/rev-rec, AI advisory,
multi-tenant hardening, reconciliation, fleet onboarding):

1. Build the revenue_snapshots aggregation: a scheduled Postgres job
   (via the existing worker) that computes MRR, ARR, gross/net churn, and
   cohort retention nightly (or every 30 min), writing results into a
   revenue_snapshots table. Build the admin console analytics view reading
   from this table — do not stand up ClickHouse/dbt per the Section 0
   deviation notice in CLAUDE.md.
2. Implement straight-line ASC-606-style revenue recognition schedules,
   exportable as CSV for the CA/accounting handoff.
3. Implement the AI advisory layer via Claude API: per-subscriber churn-risk
   scoring and dunning message/timing suggestions, written as advisory rows
   (never given direct write access to billing state). Surface confidence
   scores and reasoning in the admin console.
4. Implement the nightly reconciliation job: compare the Recur8 ledger
   against Stripe/Razorpay records via their reporting APIs, flag mismatches
   in the admin console.
5. Harden multi-tenant security: confirm RLS policies cover every table,
   encrypt provider credentials and PII at rest, verify append-only audit
   log covers every admin action, least-privilege API key scoping per tenant.
6. Build the fleet onboarding path: a guided flow for onboarding a fleet
   product (LucidCarat, Sentinel8, Voice Receptionist, SiteScore/RAG) as a
   Recur8 tenant, including plan setup for their specific pricing model.
7. Onboard at least one fleet product fully into production billing and at
   least two more in test mode, per the BRD's Phase 3 target.

Acceptance criteria for this phase:
- Revenue dashboard reconciles to within 0.5% of the Postgres billing ledger.
- Reconciliation job runs nightly and reports green for at least 3
  consecutive days before GA.
- At least 3 fleet products onboarded (production or test mode per BRD target).
- AI advisory outputs are visibly labeled as advisory/unverified, per the
  established provisional-results banner pattern.

Report completion against these criteria. This is the GA gate — do not
mark Recur8 production-ready for external paid pilots until every criterion
above is confirmed and the CA sign-off on GST/rev-rec (from Phase 2) is
on record.
```
