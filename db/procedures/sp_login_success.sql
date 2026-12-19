DROP PROCEDURE IF EXISTS sp_login_success;
CREATE PROCEDURE sp_login_success(IN p_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;
  UPDATE users SET
    failed_attempts = 0,
    locked_until = NULL,
    last_sign_in_at = UTC_TIMESTAMP(3)
  WHERE id = p_id;
  SELECT id, last_sign_in_at FROM users WHERE id = p_id;
END
