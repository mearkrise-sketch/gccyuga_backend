DROP PROCEDURE IF EXISTS sp_recovery_code_use;
CREATE PROCEDURE sp_recovery_code_use(IN p_user_id CHAR(36), IN p_hash VARCHAR(128))
BEGIN
  DECLARE v_id BIGINT UNSIGNED;
  SELECT id INTO v_id FROM recovery_codes
  WHERE user_id = p_user_id AND code_hash = p_hash AND used_at IS NULL
  LIMIT 1;
  IF v_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'NOT_FOUND: Recovery code not found or already used';
  END IF;
  UPDATE recovery_codes SET used_at = UTC_TIMESTAMP(3) WHERE id = v_id;
  SELECT id, user_id, used_at FROM recovery_codes WHERE id = v_id;
END
