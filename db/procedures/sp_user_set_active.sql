DROP PROCEDURE IF EXISTS sp_user_set_active;
CREATE PROCEDURE sp_user_set_active(
  IN p_id CHAR(36),
  IN p_active TINYINT,
  IN p_by CHAR(36)
)
BEGIN
  DECLARE v_role VARCHAR(16);
  DECLARE v_active TINYINT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;
  IF p_id = p_by AND IFNULL(p_active, 0) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'SELF_DEACTIVATE: Cannot deactivate yourself';
  END IF;

  SELECT role, active INTO v_role, v_active FROM users WHERE id = p_id;

  IF v_role = 'admin' AND IFNULL(p_active, 0) = 0 THEN
    IF (SELECT COUNT(*) FROM users WHERE role = 'admin' AND active = 1 AND id != p_id) = 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LAST_ADMIN: At least one active Admin is required';
    END IF;
  END IF;

  START TRANSACTION;
  UPDATE users SET active = IFNULL(p_active, 0) WHERE id = p_id;
  IF IFNULL(p_active, 0) = 0 THEN
    UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3)
    WHERE user_id = p_id AND revoked_at IS NULL;
  END IF;
  INSERT INTO audit_log (user_id, action, target_type, target_id, meta, created_at)
  VALUES (p_by, 'user.set_active', 'user', p_id, JSON_OBJECT('active', IFNULL(p_active, 0)), UTC_TIMESTAMP(3));
  COMMIT;
  SELECT * FROM users WHERE id = p_id;
END
