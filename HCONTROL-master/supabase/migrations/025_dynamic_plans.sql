-- ============================================
-- 025: Dynamic plan limits from database
-- ============================================
-- Agrega columnas de límites funcionales a la tabla plans
-- y población inicial con los slugs usados en hotels.plan

ALTER TABLE plans ADD COLUMN IF NOT EXISTS max_rooms INTEGER NOT NULL DEFAULT 0;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS max_staff INTEGER NOT NULL DEFAULT 0;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS has_facturacion BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS max_monthly_invoices INTEGER NOT NULL DEFAULT 0;

-- Poblar planes con los slugs reales usados en hotels.plan
INSERT INTO plans (name, label, duration_days, price, description, sort_order, max_rooms, max_staff, has_facturacion, max_monthly_invoices)
VALUES
  ('basico_mensual',    'Básico Mensual',    30,  45, 'Básico - pago mensual',     10, 10, 3,  false, 0),
  ('basico_trimestral', 'Básico Trimestral',  90, 120, 'Básico - pago trimestral',  11, 10, 3,  false, 0),
  ('basico_semestral',  'Básico Semestral',  180, 210, 'Básico - pago semestral',   12, 10, 3,  false, 0),
  ('basico_anual',      'Básico Anual',      365, 380, 'Básico - pago anual',       13, 10, 3,  false, 0),
  ('pro_mensual',       'Pro Mensual',        30,  65, 'Pro - pago mensual',        20, 50, 10, true,  500),
  ('pro_trimestral',    'Pro Trimestral',     90, 170, 'Pro - pago trimestral',     21, 50, 10, true,  500),
  ('pro_semestral',     'Pro Semestral',     180, 310, 'Pro - pago semestral',      22, 50, 10, true,  500),
  ('pro_anual',         'Pro Anual',         365, 620, 'Pro - pago anual',          23, 50, 10, true,  500)
ON CONFLICT (name) DO UPDATE SET
  label            = EXCLUDED.label,
  duration_days    = EXCLUDED.duration_days,
  price            = EXCLUDED.price,
  description      = EXCLUDED.description,
  sort_order       = EXCLUDED.sort_order,
  max_rooms        = EXCLUDED.max_rooms,
  max_staff        = EXCLUDED.max_staff,
  has_facturacion  = EXCLUDED.has_facturacion,
  max_monthly_invoices = EXCLUDED.max_monthly_invoices;

-- RLS: lectura pública para planes (todos pueden ver), solo super_admin escribe
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Planes lectura pública" ON plans;
CREATE POLICY "Planes lectura pública" ON plans
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Solo super_admin escribe planes" ON plans;
CREATE POLICY "Solo super_admin escribe planes" ON plans
  FOR ALL USING (
    auth.jwt() ->> 'role' = 'super_admin'
  )
  WITH CHECK (
    auth.jwt() ->> 'role' = 'super_admin'
  );
