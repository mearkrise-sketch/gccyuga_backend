DROP PROCEDURE IF EXISTS sp_password_reset_get_valid;
CREATE PROCEDURE sp_password_reset_get_valid(IN p_token_hash VARCHAR(128))
BEGIN
  DECLARE v_id CHAR(36);
  SELECT id INTO v_id FROM password_resets
  WHERE token_hash = p_token_hash AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(3)
  LIMIT 1;
  IF v_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'RESET_INVALID: Password reset not found or expired';
  END IF;
  SELECT pr.*, u.email FROM password_resets pr JOIN users u ON u.id = pr.user_id WHERE pr.id = v_id;
END
