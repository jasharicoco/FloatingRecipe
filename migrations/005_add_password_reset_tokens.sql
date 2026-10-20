-- Keep only one active reset link per account. Raw tokens are never stored.
CREATE TABLE password_reset_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE INDEX idx_password_reset_tokens_expires ON password_reset_tokens(expires_at);
