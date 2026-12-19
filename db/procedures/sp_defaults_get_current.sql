DROP PROCEDURE IF EXISTS sp_defaults_get_current;
CREATE PROCEDURE sp_defaults_get_current()
BEGIN
  DECLARE v_version INT UNSIGNED;

  SELECT version INTO v_version
  FROM defaults_versions
  ORDER BY version DESC
  LIMIT 1;

  IF v_version IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'DEFAULTS_NOT_FOUND: No defaults version exists';
  END IF;

  SELECT * FROM defaults_versions WHERE version = v_version;
  SELECT * FROM default_functions WHERE version = v_version ORDER BY sort_order, function_id;
  SELECT * FROM default_domain_mix WHERE version = v_version ORDER BY domain, function_id;
  SELECT * FROM default_countries WHERE version = v_version ORDER BY is_vendor_location, country_code;
  SELECT * FROM default_shift_rules WHERE version = v_version ORDER BY gap_min_hours;
  SELECT * FROM default_coverage_addons WHERE version = v_version ORDER BY FIELD(coverage, 'biz', 'ext', '247');
END
