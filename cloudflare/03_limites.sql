
-- Se puede ejecutar más de una vez. No toca puntajes ni presencia.
CREATE TABLE IF NOT EXISTS invasion_rate_limits (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_invasion_rate_limits_expiry
ON invasion_rate_limits(expires_at);
