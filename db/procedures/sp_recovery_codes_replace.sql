DROP PROCEDURE IF EXISTS sp_recovery_codes_replace;
CREATE PROCEDURE sp_recovery_codes_replace(IN p_user_id CHAR(36), IN p_hashes_json JSON)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;

  START TRANSACTION;
  DELETE FROM recovery_codes WHERE user_id = p_user_id;
  INSERT INTO recovery_codes (user_id, code_hash, used_at, created_at)
  SELECT p_user_id, hash_val, NULL, UTC_TIMESTAMP(3)
  FROM JSON_TABLE(p_hashes_json, '$[*]' COLUMNS (hash_val VARCHAR(128) PATH '$')) AS jt;
  COMMIT;
  SELECT id, user_id, used_at, created_at FROM recovery_codes WHERE user_id = p_user_id;
END
