-- ============================================
-- 021: Servicios extra durante estadía
-- ============================================

CREATE TABLE IF NOT EXISTS extra_services (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id    UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  checkin_id  UUID NOT NULL REFERENCES checkins(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  amount      NUMERIC(10,2) NOT NULL,
  quantity    INT NOT NULL DEFAULT 1,
  created_by  UUID REFERENCES profiles(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_extra_services_checkin ON extra_services(checkin_id);
CREATE INDEX IF NOT EXISTS idx_extra_services_hotel   ON extra_services(hotel_id);

ALTER TABLE extra_services ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'extra_services_staff' AND tablename = 'extra_services') THEN
    CREATE POLICY extra_services_staff ON extra_services
      FOR ALL TO authenticated
      USING (hotel_id = get_my_hotel_id());
  END IF;
END $$;

-- Actualizar total_price en checkins al agregar/quitar servicios
CREATE OR REPLACE FUNCTION recalc_checkin_total()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE checkins SET total_price = (
    SELECT COALESCE(price_per_night * nights, 0) + (
      SELECT COALESCE(SUM(amount * quantity), 0)
      FROM extra_services
      WHERE checkin_id = COALESCE(NEW.checkin_id, OLD.checkin_id)
    )
  )
  WHERE id = COALESCE(NEW.checkin_id, OLD.checkin_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_recalc_checkin_total_insert ON extra_services;
CREATE TRIGGER trigger_recalc_checkin_total_insert
  AFTER INSERT ON extra_services
  FOR EACH ROW EXECUTE FUNCTION recalc_checkin_total();

DROP TRIGGER IF EXISTS trigger_recalc_checkin_total_delete ON extra_services;
CREATE TRIGGER trigger_recalc_checkin_total_delete
  AFTER DELETE ON extra_services
  FOR EACH ROW EXECUTE FUNCTION recalc_checkin_total();
