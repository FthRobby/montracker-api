-- Create dashboard_tokens table for one-time authentication tokens
CREATE TABLE IF NOT EXISTS dashboard_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_chat_id TEXT NOT NULL,
  token TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for faster token lookups
CREATE INDEX IF NOT EXISTS idx_dashboard_tokens_token ON dashboard_tokens(token);
CREATE INDEX IF NOT EXISTS idx_dashboard_tokens_user_chat_id ON dashboard_tokens(user_chat_id);
CREATE INDEX IF NOT EXISTS idx_dashboard_tokens_expires_at ON dashboard_tokens(expires_at);

-- Add cleanup policy comment
COMMENT ON TABLE dashboard_tokens IS 'Stores one-time tokens for dashboard authentication. Tokens expire after 5 minutes and can only be used once.';

-- Optional: Add a function to clean up expired tokens (can be run as a cron job)
CREATE OR REPLACE FUNCTION cleanup_expired_dashboard_tokens()
RETURNS void AS $$
BEGIN
  DELETE FROM dashboard_tokens
  WHERE expires_at < NOW() - INTERVAL '1 day';
END;
$$ LANGUAGE plpgsql;

-- Note: You should set up a cron job to periodically call cleanup_expired_dashboard_tokens()
-- to prevent the table from growing indefinitely