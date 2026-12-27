-- CareFlow HIS + MedLedger — Supabase Schema Setup (HIS_LEDGER)
-- Run this once in your Supabase Dashboard -> SQL Editor.
-- Note: Because "HIS_LEDGER" is quoted, PostgreSQL preserves exact uppercase.
-- If your exposed schema in Supabase Settings -> API is lowercase `his_ledger`,
-- change "HIS_LEDGER" below to his_ledger and set VITE_SUPABASE_SCHEMA=his_ledger.

CREATE SCHEMA IF NOT EXISTS "HIS_LEDGER";

-- 1. Core document store powering ALL CareFlow HIS + MedLedger collections
--    (users, his_patients, his_staff, his_opd, his_ipd, his_prescriptions,
--     his_emergency, his_insurance, his_lab_orders, his_pharmacy, his_invoices,
--     DoctorMaster, specialDiscountMaster, PRO, RMP, assigningDoctor, uploads, audit_logs)
CREATE TABLE IF NOT EXISTS "HIS_LEDGER".documents (
  collection TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (collection, id)
);

CREATE INDEX IF NOT EXISTS idx_his_ledger_documents_collection
  ON "HIS_LEDGER".documents (collection);

CREATE OR REPLACE FUNCTION "HIS_LEDGER".set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_documents_updated_at ON "HIS_LEDGER".documents;
CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON "HIS_LEDGER".documents
  FOR EACH ROW EXECUTE FUNCTION "HIS_LEDGER".set_updated_at();

-- 2. Optional table for Product Landing Page / MedLedger Private Demo Leads
CREATE TABLE IF NOT EXISTS "HIS_LEDGER".demo_leads (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  hospital   TEXT NOT NULL,
  contact    TEXT NOT NULL,
  source     TEXT DEFAULT 'Product Landing Page',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Schema permissions (required for PostgREST / supabase-js access)
GRANT USAGE ON SCHEMA "HIS_LEDGER" TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA "HIS_LEDGER" TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA "HIS_LEDGER" TO anon, authenticated, service_role;

-- 4. Row Level Security (RLS)
--    Starter policies allow the app client to read/write while you complete testing.
--    Tighten these to `auth.role() = 'authenticated'` (or per-role policies) before production go-live.
ALTER TABLE "HIS_LEDGER".documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HIS_LEDGER".demo_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow app read/write documents" ON "HIS_LEDGER".documents;
CREATE POLICY "Allow app read/write documents"
  ON "HIS_LEDGER".documents
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public insert demo leads" ON "HIS_LEDGER".demo_leads;
CREATE POLICY "Allow public insert demo leads"
  ON "HIS_LEDGER".demo_leads
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow read demo leads" ON "HIS_LEDGER".demo_leads;
CREATE POLICY "Allow read demo leads"
  ON "HIS_LEDGER".demo_leads
  FOR SELECT
  TO authenticated
  USING (true);
