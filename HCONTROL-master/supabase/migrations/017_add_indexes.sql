-- ============================================
-- 017: Performance indexes + invoice retry tracking
-- ============================================

-- Missing indexes on invoices (hotel_id, estado, created_at for listing)
CREATE INDEX IF NOT EXISTS idx_invoices_hotel_id      ON invoices(hotel_id);
CREATE INDEX IF NOT EXISTS idx_invoices_estado         ON invoices(estado);
CREATE INDEX IF NOT EXISTS idx_invoices_hotel_estado   ON invoices(hotel_id, estado);
CREATE INDEX IF NOT EXISTS idx_invoices_serie_numero   ON invoices(serie, numero);
CREATE INDEX IF NOT EXISTS idx_invoices_created_at     ON invoices(hotel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_checkin_id     ON invoices(checkin_id);

-- Missing indexes on profiles
CREATE INDEX IF NOT EXISTS idx_profiles_hotel_id       ON profiles(hotel_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role           ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_hotel_role     ON profiles(hotel_id, role);

-- Missing indexes on notas_venta
CREATE INDEX IF NOT EXISTS idx_notas_venta_hotel_id    ON notas_venta(hotel_id);
CREATE INDEX IF NOT EXISTS idx_notas_venta_created_at  ON notas_venta(hotel_id, created_at DESC);

-- Index on checkins for status + payment queries
CREATE INDEX IF NOT EXISTS idx_checkins_status_payment ON checkins(hotel_id, status, payment_status);

-- Index on cash_movements for reports
CREATE INDEX IF NOT EXISTS idx_cash_movements_type_date ON cash_movements(hotel_id, type, created_at DESC);

-- Index on audit_log for faster filtering
CREATE INDEX IF NOT EXISTS idx_audit_log_action        ON audit_log(hotel_id, action);
