-- ============================================
-- 022: Variables de sesión para RLS (rendimiento)
-- Reemplaza subqueries get_my_hotel_id() y get_my_role()
-- que se ejecutan por cada fila en las RLS policies.
-- ============================================

-- Las variables de sesión se deben establecer desde el middleware/proxy
-- con: SELECT set_config('app.hotel_id', $1, false), set_config('app.role', $2, false)

-- Función helper que lee de variable de sesión (rápida, sin subquery)
CREATE OR REPLACE FUNCTION get_my_hotel_id()
RETURNS UUID AS $$
  SELECT nullif(current_setting('app.hotel_id', true), '')::UUID;
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION get_my_role()
RETURNS TEXT AS $$
  SELECT nullif(current_setting('app.role', true), '');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT current_setting('app.role', true) = 'super_admin';
$$ LANGUAGE sql STABLE;
