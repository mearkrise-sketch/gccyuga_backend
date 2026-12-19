DROP PROCEDURE IF EXISTS sp_session_get;
CREATE PROCEDURE sp_session_get(IN p_id VARCHAR(128))
BEGIN
  SELECT s.*, u.email, u.name, u.role, u.active, u.totp_enabled
  FROM sessions s
  JOIN users u ON u.id = s.user_id
  WHERE s.id = p_id
    AND s.revoked_at IS NULL
    AND s.expires_at > UTC_TIMESTAMP(3)
    AND u.active = 1;
END
