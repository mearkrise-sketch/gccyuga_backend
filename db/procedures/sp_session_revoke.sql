DROP PROCEDURE IF EXISTS sp_session_revoke;
CREATE PROCEDURE sp_session_revoke(IN p_id VARCHAR(128))
BEGIN
  UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE id = p_id AND revoked_at IS NULL;
  SELECT * FROM sessions WHERE id = p_id;
END
