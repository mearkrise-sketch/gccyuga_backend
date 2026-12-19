DROP PROCEDURE IF EXISTS sp_session_touch;
CREATE PROCEDURE sp_session_touch(IN p_id VARCHAR(128))
BEGIN
  UPDATE sessions SET last_seen_at = UTC_TIMESTAMP(3)
  WHERE id = p_id AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP(3);
  SELECT * FROM sessions WHERE id = p_id;
END
