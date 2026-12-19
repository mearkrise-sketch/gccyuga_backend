DROP PROCEDURE IF EXISTS sp_defaults_create_version;
CREATE PROCEDURE sp_defaults_create_version(IN p_json JSON, IN p_user_id CHAR(36))
BEGIN
  DECLARE v_from INT UNSIGNED;
  DECLARE v_new INT UNSIGNED;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF p_json IS NULL OR JSON_TYPE(p_json) != 'OBJECT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'INVALID_JSON: defaults payload must be a JSON object';
  END IF;

  START TRANSACTION;

  SELECT version INTO v_from FROM defaults_versions ORDER BY version DESC LIMIT 1;
  IF v_from IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'DEFAULTS_NOT_FOUND: No defaults version to copy';
  END IF;

  SET v_new = v_from + 1;

  INSERT INTO defaults_versions (
    version, effective_from, overhead_pct, vendor_margin_pct, ph_vendor_factor,
    threshold_partner, threshold_two_cities, threshold_hub, created_by, created_at
  )
  SELECT
    v_new,
    UTC_DATE(),
    COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_json, '$.overhead_pct')) AS DECIMAL(5,2)), overhead_pct),
    COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_json, '$.vendor_margin_pct')) AS DECIMAL(5,2)), vendor_margin_pct),
    COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_json, '$.ph_vendor_factor')) AS DECIMAL(6,3)), ph_vendor_factor),
    COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_json, '$.threshold_partner')) AS UNSIGNED), threshold_partner),
    COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_json, '$.threshold_two_cities')) AS UNSIGNED), threshold_two_cities),
    COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_json, '$.threshold_hub')) AS UNSIGNED), threshold_hub),
    p_user_id,
    UTC_TIMESTAMP(3)
  FROM defaults_versions WHERE version = v_from;

  INSERT INTO default_functions (version, function_id, name, description, cost_factor, india_cost_k, live_share, sort_order)
  SELECT v_new, function_id, name, description, cost_factor, india_cost_k, live_share, sort_order
  FROM default_functions WHERE version = v_from;

  INSERT INTO default_domain_mix (version, domain, function_id, share_of_employees_pct, gcc_share_pct)
  SELECT v_new, domain, function_id, share_of_employees_pct, gcc_share_pct
  FROM default_domain_mix WHERE version = v_from;

  INSERT INTO default_countries (version, country_code, name, tz_name, avg_cost_k, is_vendor_location)
  SELECT v_new, country_code, name, tz_name, avg_cost_k, is_vendor_location
  FROM default_countries WHERE version = v_from;

  INSERT INTO default_shift_rules (version, gap_min_hours, gap_max_hours, base_pct)
  SELECT v_new, gap_min_hours, gap_max_hours, base_pct
  FROM default_shift_rules WHERE version = v_from;

  INSERT INTO default_coverage_addons (version, coverage, addon_pct)
  SELECT v_new, coverage, addon_pct
  FROM default_coverage_addons WHERE version = v_from;

  -- Optional nested updates for functions array
  IF JSON_EXTRACT(p_json, '$.functions') IS NOT NULL THEN
    UPDATE default_functions f
    JOIN JSON_TABLE(
      JSON_EXTRACT(p_json, '$.functions'),
      '$[*]' COLUMNS (
        function_id VARCHAR(16) PATH '$.function_id',
        name VARCHAR(128) PATH '$.name',
        description VARCHAR(512) PATH '$.description',
        cost_factor DECIMAL(6,3) PATH '$.cost_factor',
        india_cost_k DECIMAL(10,3) PATH '$.india_cost_k',
        live_share DECIMAL(6,4) PATH '$.live_share',
        sort_order SMALLINT UNSIGNED PATH '$.sort_order'
      )
    ) j ON f.function_id = j.function_id AND f.version = v_new
    SET
      f.name = COALESCE(j.name, f.name),
      f.description = COALESCE(j.description, f.description),
      f.cost_factor = COALESCE(j.cost_factor, f.cost_factor),
      f.india_cost_k = COALESCE(j.india_cost_k, f.india_cost_k),
      f.live_share = COALESCE(j.live_share, f.live_share),
      f.sort_order = COALESCE(j.sort_order, f.sort_order);
  END IF;

  IF JSON_EXTRACT(p_json, '$.countries') IS NOT NULL THEN
    UPDATE default_countries c
    JOIN JSON_TABLE(
      JSON_EXTRACT(p_json, '$.countries'),
      '$[*]' COLUMNS (
        country_code VARCHAR(8) PATH '$.country_code',
        name VARCHAR(128) PATH '$.name',
        tz_name VARCHAR(128) PATH '$.tz_name',
        avg_cost_k DECIMAL(10,3) PATH '$.avg_cost_k',
        is_vendor_location TINYINT PATH '$.is_vendor_location'
      )
    ) j ON c.country_code = j.country_code AND c.version = v_new
    SET
      c.name = COALESCE(j.name, c.name),
      c.tz_name = COALESCE(j.tz_name, c.tz_name),
      c.avg_cost_k = COALESCE(j.avg_cost_k, c.avg_cost_k),
      c.is_vendor_location = COALESCE(j.is_vendor_location, c.is_vendor_location);
  END IF;

  COMMIT;

  SELECT * FROM defaults_versions WHERE version = v_new;
END
