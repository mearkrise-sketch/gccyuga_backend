DROP PROCEDURE IF EXISTS sp_user_reset_authenticator;
CREATE PROCEDURE sp_user_reset_authenticator(IN p_id CHAR(36), IN p_by CHAR(36))
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;

  START TRANSACTION;
  UPDATE users SET totp_secret_enc = NULL, totp_enabled = 0 WHERE id = p_id;
  DELETE FROM recovery_codes WHERE user_id = p_id;
  DELETE FROM totp_used WHERE user_id = p_id;
  UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE user_id = p_id AND revoked_at IS NULL;
  INSERT INTO audit_log (user_id, action, target_type, target_id, created_at)
  VALUES (p_by, 'user.reset_authenticator', 'user', p_id, UTC_TIMESTAMP(3));
  COMMIT;
  SELECT id, totp_enabled FROM users WHERE id = p_id;
END
