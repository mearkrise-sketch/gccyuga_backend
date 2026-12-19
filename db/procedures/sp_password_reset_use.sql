DROP PROCEDURE IF EXISTS sp_password_reset_use;
CREATE PROCEDURE sp_password_reset_use(IN p_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM password_resets WHERE id = p_id AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(3)) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'RESET_INVALID: Password reset not found or expired';
  END IF;
  UPDATE password_resets SET used_at = UTC_TIMESTAMP(3) WHERE id = p_id;
  SELECT * FROM password_resets WHERE id = p_id;
END
