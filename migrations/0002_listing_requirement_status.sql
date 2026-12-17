ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

ALTER TABLE requirements
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open';

CREATE INDEX IF NOT EXISTS listings_farmer_id_idx ON listings(farmer_id);
CREATE INDEX IF NOT EXISTS requirements_buyer_id_idx ON requirements(buyer_id);
CREATE INDEX IF NOT EXISTS offers_from_user_idx ON offers(from_user_id);
