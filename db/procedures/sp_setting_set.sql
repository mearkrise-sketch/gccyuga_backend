DROP PROCEDURE IF EXISTS sp_setting_set;
CREATE PROCEDURE sp_setting_set(
  IN p_key VARCHAR(64),
  IN p_json JSON,
  IN p_is_secret TINYINT,
  IN p_by CHAR(36)
)
BEGIN
  INSERT INTO settings (setting_key, value_json, is_secret, updated_by, updated_at)
  VALUES (p_key, p_json, IFNULL(p_is_secret, 0), p_by, UTC_TIMESTAMP(3))
  ON DUPLICATE KEY UPDATE
    value_json = VALUES(value_json),
    is_secret = VALUES(is_secret),
    updated_by = VALUES(updated_by),
    updated_at = VALUES(updated_at);
  INSERT INTO audit_log (user_id, action, target_type, target_id, created_at)
  VALUES (p_by, 'settings.set', 'setting', p_key, UTC_TIMESTAMP(3));
  SELECT * FROM settings WHERE setting_key = p_key;
END
