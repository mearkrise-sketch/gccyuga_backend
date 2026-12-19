DROP PROCEDURE IF EXISTS sp_session_revoke_all_for_user;
CREATE PROCEDURE sp_session_revoke_all_for_user(IN p_user_id CHAR(36))
BEGIN
  UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3)
  WHERE user_id = p_user_id AND revoked_at IS NULL;
  SELECT ROW_COUNT() AS revoked_count;
END
