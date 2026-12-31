-- Удаление участника из состава автоматически убирает и его код.
ALTER TABLE shift_members
  ADD COLUMN login_code_hash BYTEA,
  ADD COLUMN login_code_expires_at TIMESTAMPTZ;

CREATE UNIQUE INDEX shift_members_login_code_idx
  ON shift_members (login_code_hash) WHERE login_code_hash IS NOT NULL;

CREATE FUNCTION revoke_shift_login_codes() RETURNS TRIGGER AS $$
BEGIN
  UPDATE shift_members
     SET login_code_hash = NULL, login_code_expires_at = NULL
   WHERE user_id = NEW.id AND login_code_hash IS NOT NULL;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_revoke_shift_login_codes
  AFTER UPDATE OF passwd, role ON user_main
  FOR EACH ROW WHEN (OLD.passwd IS DISTINCT FROM NEW.passwd OR OLD.role IS DISTINCT FROM NEW.role)
  EXECUTE FUNCTION revoke_shift_login_codes();
