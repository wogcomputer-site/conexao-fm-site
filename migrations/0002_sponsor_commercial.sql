-- Rádio Conexão FM v1.1.1
-- Expansão comercial de patrocinadores. Aplicar somente no D1 de Preview/homologação.

ALTER TABLE sponsors ADD COLUMN tier TEXT NOT NULL DEFAULT 'bronze' CHECK (tier IN ('gold','silver','bronze','presenter'));
ALTER TABLE sponsors ADD COLUMN contract_value_cents INTEGER NOT NULL DEFAULT 0 CHECK (contract_value_cents >= 0);
ALTER TABLE sponsors ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('prospect','active','paused','expired'));
ALTER TABLE sponsors ADD COLUMN contact_name TEXT;
ALTER TABLE sponsors ADD COLUMN contact_email TEXT;
ALTER TABLE sponsors ADD COLUMN contact_phone TEXT;
ALTER TABLE sponsors ADD COLUMN deliverables_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE sponsors ADD COLUMN contract_notes TEXT;
CREATE INDEX IF NOT EXISTS idx_sponsors_tier_status ON sponsors(status,tier,display_order);
