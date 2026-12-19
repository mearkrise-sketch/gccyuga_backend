DROP PROCEDURE IF EXISTS sp_users_list;
CREATE PROCEDURE sp_users_list()
BEGIN
  SELECT id, name, email, role, active, totp_enabled, failed_attempts, locked_until, last_sign_in_at, created_at
  FROM users
  ORDER BY created_at ASC;
END
