-- ============================================
-- 023: Two-Factor Authentication (TOTP)
-- ============================================

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS totp_secret  TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT false;
