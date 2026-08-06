-- Migration: add transaction_id to house_collections if missing
-- Safe to run on MySQL 8+. If using older MySQL, run the equivalent without IF NOT EXISTS.
ALTER TABLE house_collections
  ADD COLUMN IF NOT EXISTS transaction_id VARCHAR(150) NULL;

-- Optional: create an index to speed up lookups (no-op if it already exists)
DO
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'house_collections'
        AND INDEX_NAME = 'idx_house_collections_transaction_id'
    ) THEN
      ALTER TABLE house_collections
        ADD INDEX idx_house_collections_transaction_id (transaction_id);
    END IF;
  END;
