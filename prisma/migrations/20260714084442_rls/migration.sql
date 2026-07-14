-- Enable RLS on all tenant-scoped tables
ALTER TABLE plans          ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers      ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices       ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox_events  ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log      ENABLE ROW LEVEL SECURITY;

-- Scope every read/write to current_setting('app.current_tenant_id', true).
-- The app sets this at the start of each request via SET LOCAL.
-- BYPASSRLS role (service account) skips these for admin/worker access.

CREATE POLICY tenant_isolation ON plans
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation ON customers
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation ON subscriptions
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation ON invoices
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation ON outbox_events
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation ON audit_log
  USING (tenant_id = current_setting('app.current_tenant_id', true));
