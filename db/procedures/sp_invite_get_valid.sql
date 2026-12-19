DROP PROCEDURE IF EXISTS sp_invite_get_valid;
CREATE PROCEDURE sp_invite_get_valid(IN p_token_hash VARCHAR(128))
BEGIN
  DECLARE v_id CHAR(36);
  SELECT id INTO v_id FROM invites
  WHERE token_hash = p_token_hash AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(3)
  LIMIT 1;
  IF v_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'INVITE_INVALID: Invite not found or expired';
  END IF;
  SELECT i.*, u.email, u.name, u.role
  FROM invites i
  JOIN users u ON u.id = i.user_id
  WHERE i.id = v_id;
END
