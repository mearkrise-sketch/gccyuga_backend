DROP PROCEDURE IF EXISTS sp_password_reset_create;
CREATE PROCEDURE sp_password_reset_create(
  IN p_user_id CHAR(36),
  IN p_token_hash VARCHAR(128),
  IN p_expires DATETIME(3)
)
BEGIN
  DECLARE v_id CHAR(36);
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;
  SET v_id = UUID();
  INSERT INTO password_resets (id, user_id, token_hash, expires_at, created_at)
  VALUES (v_id, p_user_id, p_token_hash, p_expires, UTC_TIMESTAMP(3));
  SELECT * FROM password_resets WHERE id = v_id;
END
