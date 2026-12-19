DROP PROCEDURE IF EXISTS sp_login_failure;
CREATE PROCEDURE sp_login_failure(IN p_id CHAR(36))
BEGIN
  DECLARE v_fails INT UNSIGNED;
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;
  UPDATE users SET failed_attempts = failed_attempts + 1 WHERE id = p_id;
  SELECT failed_attempts INTO v_fails FROM users WHERE id = p_id;
  IF v_fails >= 5 THEN
    UPDATE users SET locked_until = DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 15 MINUTE) WHERE id = p_id;
  END IF;
  SELECT id, failed_attempts, locked_until FROM users WHERE id = p_id;
END
