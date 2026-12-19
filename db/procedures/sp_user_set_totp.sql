DROP PROCEDURE IF EXISTS sp_user_set_totp;
CREATE PROCEDURE sp_user_set_totp(
  IN p_id CHAR(36),
  IN p_secret_enc TEXT,
  IN p_enabled TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;
  UPDATE users SET totp_secret_enc = p_secret_enc, totp_enabled = IFNULL(p_enabled, 0) WHERE id = p_id;
  SELECT id, totp_enabled FROM users WHERE id = p_id;
END
