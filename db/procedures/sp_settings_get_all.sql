DROP PROCEDURE IF EXISTS sp_settings_get_all;
CREATE PROCEDURE sp_settings_get_all()
BEGIN
  SELECT setting_key, value_json, is_secret, updated_by, updated_at FROM settings ORDER BY setting_key;
END
