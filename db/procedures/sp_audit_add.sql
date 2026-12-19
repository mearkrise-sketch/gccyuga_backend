DROP PROCEDURE IF EXISTS sp_audit_add;
CREATE PROCEDURE sp_audit_add(
  IN p_user_id CHAR(36),
  IN p_action VARCHAR(64),
  IN p_target_type VARCHAR(64),
  IN p_target_id VARCHAR(64),
  IN p_ip VARCHAR(64),
  IN p_meta JSON
)
BEGIN
  INSERT INTO audit_log (user_id, action, target_type, target_id, ip, meta, created_at)
  VALUES (p_user_id, p_action, p_target_type, p_target_id, p_ip, p_meta, UTC_TIMESTAMP(3));
  SELECT * FROM audit_log WHERE id = LAST_INSERT_ID();
END
