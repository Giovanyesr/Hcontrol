-- ============================================
-- 020: Control de intentos fallidos de login
-- ============================================

CREATE TABLE IF NOT EXISTS login_attempts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email      TEXT NOT NULL,
  ip         TEXT NOT NULL DEFAULT '',
  success    BOOLEAN NOT NULL DEFAULT false,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_email ON login_attempts(email, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip    ON login_attempts(ip, attempted_at DESC);

ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;

-- Función para verificar si una cuenta está bloqueada
CREATE OR REPLACE FUNCTION is_login_blocked(p_email TEXT, p_ip TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_attempts INT;
  v_last_attempt TIMESTAMPTZ;
  v_blocked_until TIMESTAMPTZ;
BEGIN
  -- Contar intentos fallidos en los últimos 15 minutos
  SELECT COUNT(*) INTO v_attempts
  FROM login_attempts
  WHERE email = p_email
    AND success = false
    AND attempted_at > NOW() - INTERVAL '15 minutes';

  IF v_attempts >= 5 THEN
    v_blocked_until := (SELECT MAX(attempted_at) FROM login_attempts
                        WHERE email = p_email AND success = false
                        AND attempted_at > NOW() - INTERVAL '15 minutes') + INTERVAL '15 minutes';
    RETURN json_build_object('blocked', true, 'attempts', v_attempts, 'blocked_until', v_blocked_until);
  END IF;

  -- Contar intentos fallidos desde la misma IP (protección contra ataque distribuido)
  SELECT COUNT(*) INTO v_attempts
  FROM login_attempts
  WHERE ip = p_ip
    AND success = false
    AND attempted_at > NOW() - INTERVAL '15 minutes';

  IF v_attempts >= 20 THEN
    RETURN json_build_object('blocked', true, 'attempts', v_attempts, 'reason', 'ip');
  END IF;

  RETURN json_build_object('blocked', false, 'attempts', v_attempts);
END;
$$;
