DROP PROCEDURE IF EXISTS sp_defaults_get_version;
CREATE PROCEDURE sp_defaults_get_version(IN p_version INT UNSIGNED)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM defaults_versions WHERE version = p_version) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'DEFAULTS_NOT_FOUND: Defaults version not found';
  END IF;

  SELECT * FROM defaults_versions WHERE version = p_version;
  SELECT * FROM default_functions WHERE version = p_version ORDER BY sort_order, function_id;
  SELECT * FROM default_domain_mix WHERE version = p_version ORDER BY domain, function_id;
  SELECT * FROM default_countries WHERE version = p_version ORDER BY is_vendor_location, country_code;
  SELECT * FROM default_shift_rules WHERE version = p_version ORDER BY gap_min_hours;
  SELECT * FROM default_coverage_addons WHERE version = p_version ORDER BY FIELD(coverage, 'biz', 'ext', '247');
END
