DROP PROCEDURE IF EXISTS sp_user_set_role;
CREATE PROCEDURE sp_user_set_role(
  IN p_id CHAR(36),
  IN p_role VARCHAR(16),
  IN p_by CHAR(36)
)
BEGIN
  DECLARE v_role VARCHAR(16);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_NOT_FOUND: User not found';
  END IF;
  IF p_role NOT IN ('admin', 'member') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'VALIDATION_ERROR: Invalid role';
  END IF;

  SELECT role INTO v_role FROM users WHERE id = p_id;
  IF v_role = 'admin' AND p_role != 'admin' THEN
    IF (SELECT COUNT(*) FROM users WHERE role = 'admin' AND active = 1 AND id != p_id) = 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LAST_ADMIN: At least one active Admin is required';
    END IF;
  END IF;

  START TRANSACTION;
  UPDATE users SET role = p_role WHERE id = p_id;
  INSERT INTO audit_log (user_id, action, target_type, target_id, meta, created_at)
  VALUES (p_by, 'user.set_role', 'user', p_id, JSON_OBJECT('role', p_role), UTC_TIMESTAMP(3));
  COMMIT;
  SELECT * FROM users WHERE id = p_id;
END
