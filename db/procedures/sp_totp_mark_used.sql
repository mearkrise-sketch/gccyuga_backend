DROP PROCEDURE IF EXISTS sp_totp_mark_used;
CREATE PROCEDURE sp_totp_mark_used(IN p_user_id CHAR(36), IN p_step BIGINT)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;
  IF EXISTS (SELECT 1 FROM totp_used WHERE user_id = p_user_id AND time_step = p_step) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'TOTP_REUSED: Authenticator code already used';
  END IF;
  INSERT INTO totp_used (user_id, time_step, used_at) VALUES (p_user_id, p_step, UTC_TIMESTAMP(3));
  SELECT p_user_id AS user_id, p_step AS time_step, 1 AS ok;
END
