DROP PROCEDURE IF EXISTS sp_user_set_password;
CREATE PROCEDURE sp_user_set_password(IN p_id CHAR(36), IN p_hash VARCHAR(255))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;
  UPDATE users SET password_hash = p_hash WHERE id = p_id;
  SELECT id, email, 1 AS password_set FROM users WHERE id = p_id;
END
