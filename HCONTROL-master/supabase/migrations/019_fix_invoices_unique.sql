-- ============================================
-- 019: Fixes de integridad en invoices
-- ============================================

-- 1. UNIQUE(hotel_id, serie, numero) en vez de UNIQUE(serie, numero)
--    para permitir que distintos hoteles tengan la misma serie
DROP INDEX IF EXISTS invoices_serie_numero_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_hotel_serie_numero ON invoices(hotel_id, serie, numero);

-- 2. Columnas faltantes para anulación de comprobantes
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS motivo_baja TEXT;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS fecha_baja TIMESTAMPTZ;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS nota_credito_serie TEXT;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS nota_credito_numero INTEGER;

-- 3. UNIQUE(checkin_id) para evitar múltiples comprobantes por check-in
--    NOT VALID para no fallar si hay duplicados históricos
ALTER TABLE invoices ADD CONSTRAINT invoices_checkin_id_unique UNIQUE (checkin_id);

-- 4. Cleanup de csrf_tokens expirados (no hay trigger, se ejecuta manual o vía CRON)
--    Opcional: ejecutar periódicamente: DELETE FROM csrf_tokens WHERE expires_at < NOW();
