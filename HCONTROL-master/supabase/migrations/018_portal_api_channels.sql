-- ============================================
-- 018: Portal del huésped + API pública + Channel Manager
-- ============================================

-- 1. GUEST TOKENS — autenticación sin contraseña para portal huésped
CREATE TABLE IF NOT EXISTS guest_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_id    UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  hotel_id    UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  token       TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_guest_tokens_token     ON guest_tokens(token);
CREATE INDEX IF NOT EXISTS idx_guest_tokens_guest      ON guest_tokens(guest_id);
CREATE INDEX IF NOT EXISTS idx_guest_tokens_expires    ON guest_tokens(expires_at);

-- 2. PRE-CHECKINS — datos enviados por el huésped antes de llegar
CREATE TABLE IF NOT EXISTS pre_checkins (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id        UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  guest_id        UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  check_in_date   DATE NOT NULL,
  check_out_date  DATE NOT NULL,
  room_type_pref  TEXT,
  adults          INT DEFAULT 1,
  children        INT DEFAULT 0,
  vehicle_plate   TEXT,
  notes           TEXT,
  status          TEXT NOT NULL DEFAULT 'pending',
  completed_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pre_checkins_hotel  ON pre_checkins(hotel_id);
CREATE INDEX IF NOT EXISTS idx_pre_checkins_guest  ON pre_checkins(guest_id);
CREATE INDEX IF NOT EXISTS idx_pre_checkins_date   ON pre_checkins(hotel_id, check_in_date);

-- 3. API KEYS — para acceso a API pública REST
CREATE TABLE IF NOT EXISTS api_keys (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id    UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  key         TEXT NOT NULL UNIQUE,
  scopes      TEXT[] NOT NULL DEFAULT '{}',
  active      BOOLEAN NOT NULL DEFAULT true,
  last_used_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_api_keys_key     ON api_keys(key);
CREATE INDEX IF NOT EXISTS idx_api_keys_hotel   ON api_keys(hotel_id);

-- 4. CHANNEL CONNECTIONS — OTAs conectadas (Booking, Airbnb, etc.)
CREATE TABLE IF NOT EXISTS channel_connections (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id        UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  channel         TEXT NOT NULL,
  name            TEXT NOT NULL,
  credentials     JSONB DEFAULT '{}',
  active          BOOLEAN NOT NULL DEFAULT true,
  last_sync_at    TIMESTAMPTZ,
  last_sync_ok    BOOLEAN,
  last_error      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_channel_connections_hotel ON channel_connections(hotel_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_channel_connections_unique ON channel_connections(hotel_id, channel);

-- 5. CHANNEL LISTINGS — mapeo de habitaciones del hotel a IDs de OTA
CREATE TABLE IF NOT EXISTS channel_listings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id   UUID NOT NULL REFERENCES channel_connections(id) ON DELETE CASCADE,
  hotel_id        UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  room_id         UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  ota_room_id     TEXT,
  ota_rate_id     TEXT,
  active          BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_channel_listings_conn ON channel_listings(connection_id);
CREATE INDEX IF NOT EXISTS idx_channel_listings_room ON channel_listings(room_id);

-- 6. CHANNEL RESERVATIONS — reservas importadas desde OTAs
CREATE TABLE IF NOT EXISTS channel_reservations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id        UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  connection_id   UUID NOT NULL REFERENCES channel_connections(id) ON DELETE CASCADE,
  ota_reservation_id TEXT NOT NULL,
  guest_name      TEXT NOT NULL,
  guest_email     TEXT,
  guest_phone     TEXT,
  check_in_date   DATE NOT NULL,
  check_out_date  DATE NOT NULL,
  room_type       TEXT,
  adults          INT DEFAULT 1,
  status          TEXT NOT NULL DEFAULT 'pending',
  total           NUMERIC(10,2),
  currency        TEXT DEFAULT 'PEN',
  raw_data        JSONB DEFAULT '{}',
  imported_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  matched_checkin_id UUID REFERENCES checkins(id)
);

CREATE INDEX IF NOT EXISTS idx_channel_reservations_hotel ON channel_reservations(hotel_id);
CREATE INDEX IF NOT EXISTS idx_channel_reservations_ota   ON channel_reservations(connection_id, ota_reservation_id);
CREATE INDEX IF NOT EXISTS idx_channel_reservations_dates ON channel_reservations(hotel_id, check_in_date);

-- 7. SYNC LOGS — registro de operaciones de sincronización
CREATE TABLE IF NOT EXISTS sync_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id   UUID REFERENCES channel_connections(id) ON DELETE CASCADE,
  hotel_id        UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  sync_type       TEXT NOT NULL,
  status          TEXT NOT NULL,
  details         TEXT,
  duration_ms     INT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_logs_conn   ON sync_logs(connection_id);
CREATE INDEX IF NOT EXISTS idx_sync_logs_hotel   ON sync_logs(hotel_id, created_at DESC);

-- 8. RLS policies

-- guest_tokens: hotel_admin/receptionist pueden leer; guest_tokens visibles solo por token
ALTER TABLE guest_tokens ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'guest_tokens_admin' AND tablename = 'guest_tokens') THEN
    CREATE POLICY guest_tokens_admin ON guest_tokens
      FOR ALL TO authenticated
      USING (hotel_id = get_my_hotel_id());
  END IF;
END $$;

-- pre_checkins: hotel staff puede todo; guest solo su propio
ALTER TABLE pre_checkins ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'pre_checkins_staff' AND tablename = 'pre_checkins') THEN
    CREATE POLICY pre_checkins_staff ON pre_checkins
      FOR ALL TO authenticated
      USING (hotel_id = get_my_hotel_id());
  END IF;
END $$;

-- api_keys: solo hotel_admin puede ver/su hotel
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'api_keys_staff' AND tablename = 'api_keys') THEN
    CREATE POLICY api_keys_staff ON api_keys
      FOR ALL TO authenticated
      USING (hotel_id = get_my_hotel_id());
  END IF;
END $$;

-- channel_connections, channel_listings, channel_reservations, sync_logs
ALTER TABLE channel_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_logs ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'channels_staff' AND tablename = 'channel_connections') THEN
    CREATE POLICY channels_staff ON channel_connections
      FOR ALL TO authenticated
      USING (hotel_id = get_my_hotel_id());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'listings_staff' AND tablename = 'channel_listings') THEN
    CREATE POLICY listings_staff ON channel_listings
      FOR ALL TO authenticated
      USING (hotel_id = get_my_hotel_id());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'reservations_staff' AND tablename = 'channel_reservations') THEN
    CREATE POLICY channel_reservations_staff ON channel_reservations
      FOR ALL TO authenticated
      USING (hotel_id = get_my_hotel_id());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'sync_logs_staff' AND tablename = 'sync_logs') THEN
    CREATE POLICY sync_logs_staff ON sync_logs
      FOR ALL TO authenticated
      USING (hotel_id = get_my_hotel_id());
  END IF;
END $$;
