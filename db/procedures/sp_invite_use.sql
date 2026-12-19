DROP PROCEDURE IF EXISTS sp_invite_use;
CREATE PROCEDURE sp_invite_use(IN p_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM invites WHERE id = p_id AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(3)) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'INVITE_INVALID: Invite not found or expired';
  END IF;
  UPDATE invites SET used_at = UTC_TIMESTAMP(3) WHERE id = p_id;
  SELECT * FROM invites WHERE id = p_id;
END
