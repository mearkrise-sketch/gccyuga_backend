DROP PROCEDURE IF EXISTS sp_user_create;
CREATE PROCEDURE sp_user_create(
  IN p_name VARCHAR(128),
  IN p_email VARCHAR(255),
  IN p_role VARCHAR(16),
  IN p_by CHAR(36)
)
BEGIN
  DECLARE v_id CHAR(36);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF p_role NOT IN ('admin', 'member') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'VALIDATION_ERROR: Invalid role';
  END IF;
  IF EXISTS (SELECT 1 FROM users WHERE email = LOWER(TRIM(p_email))) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'USER_EXISTS: Email already registered';
  END IF;

  START TRANSACTION;
  SET v_id = UUID();
  INSERT INTO users (id, name, email, role, active, password_hash, totp_enabled, created_at)
  VALUES (v_id, TRIM(p_name), LOWER(TRIM(p_email)), p_role, 1, NULL, 0, UTC_TIMESTAMP(3));

  INSERT INTO audit_log (user_id, action, target_type, target_id, meta, created_at)
  VALUES (p_by, 'user.create', 'user', v_id, JSON_OBJECT('email', LOWER(TRIM(p_email)), 'role', p_role), UTC_TIMESTAMP(3));

  COMMIT;
  SELECT * FROM users WHERE id = v_id;
END
