DROP PROCEDURE IF EXISTS sp_session_create;
CREATE PROCEDURE sp_session_create(
  IN p_id VARCHAR(128),
  IN p_user_id CHAR(36),
  IN p_expires DATETIME(3),
  IN p_ip VARCHAR(64),
  IN p_ua VARCHAR(512)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;
  INSERT INTO sessions (id, user_id, created_at, last_seen_at, expires_at, ip, user_agent)
  VALUES (p_id, p_user_id, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3), p_expires, p_ip, p_ua);
  SELECT * FROM sessions WHERE id = p_id;
END
