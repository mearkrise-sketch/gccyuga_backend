DROP PROCEDURE IF EXISTS sp_model_save;
CREATE PROCEDURE sp_model_save(
  IN p_id CHAR(36),
  IN p_settings_json JSON,
  IN p_inputs_json JSON,
  IN p_results_json JSON,
  IN p_totals_json JSON
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;

  START TRANSACTION;

  INSERT INTO model_settings (assessment_id, domain, coverage, overhead_pct, vendor_margin_pct)
  VALUES (
    p_id,
    JSON_UNQUOTE(JSON_EXTRACT(p_settings_json, '$.domain')),
    JSON_UNQUOTE(JSON_EXTRACT(p_settings_json, '$.coverage')),
    CAST(JSON_EXTRACT(p_settings_json, '$.overhead_pct') AS DECIMAL(5,2)),
    CAST(JSON_EXTRACT(p_settings_json, '$.vendor_margin_pct') AS DECIMAL(5,2))
  )
  ON DUPLICATE KEY UPDATE
    domain = VALUES(domain),
    coverage = VALUES(coverage),
    overhead_pct = VALUES(overhead_pct),
    vendor_margin_pct = VALUES(vendor_margin_pct);

  DELETE FROM model_inputs WHERE assessment_id = p_id;
  IF JSON_LENGTH(p_inputs_json) > 0 THEN
    INSERT INTO model_inputs (
      assessment_id, function_id, source_kind, source_country, people_override, cost_override_k, share_pct
    )
    SELECT
      p_id,
      function_id,
      source_kind,
      source_country,
      people_override,
      cost_override_k,
      share_pct
    FROM JSON_TABLE(
      p_inputs_json,
      '$[*]' COLUMNS (
        function_id VARCHAR(16) PATH '$.function_id',
        source_kind VARCHAR(16) PATH '$.source_kind',
        source_country VARCHAR(8) PATH '$.source_country',
        people_override INT UNSIGNED PATH '$.people_override' NULL ON EMPTY NULL ON ERROR,
        cost_override_k DECIMAL(10,3) PATH '$.cost_override_k' NULL ON EMPTY NULL ON ERROR,
        share_pct DECIMAL(6,3) PATH '$.share_pct' NULL ON EMPTY NULL ON ERROR
      )
    ) AS jt;
  END IF;

  DELETE FROM model_results WHERE assessment_id = p_id;
  IF JSON_LENGTH(p_results_json) > 0 THEN
    INSERT INTO model_results (
      assessment_id, function_id, people, cost_today_k, gcc_cost_k, saving_per_person_k,
      saving_pct, to_india, stay, saving_k, kind_label
    )
    SELECT
      p_id,
      function_id,
      IFNULL(people, 0),
      IFNULL(cost_today_k, 0),
      IFNULL(gcc_cost_k, 0),
      IFNULL(saving_per_person_k, 0),
      IFNULL(saving_pct, 0),
      IFNULL(to_india, 0),
      IFNULL(stay, 0),
      IFNULL(saving_k, 0),
      kind_label
    FROM JSON_TABLE(
      p_results_json,
      '$[*]' COLUMNS (
        function_id VARCHAR(16) PATH '$.function_id',
        people INT UNSIGNED PATH '$.people' NULL ON EMPTY NULL ON ERROR,
        cost_today_k DECIMAL(12,4) PATH '$.cost_today_k' NULL ON EMPTY NULL ON ERROR,
        gcc_cost_k DECIMAL(12,4) PATH '$.gcc_cost_k' NULL ON EMPTY NULL ON ERROR,
        saving_per_person_k DECIMAL(12,4) PATH '$.saving_per_person_k' NULL ON EMPTY NULL ON ERROR,
        saving_pct DECIMAL(8,4) PATH '$.saving_pct' NULL ON EMPTY NULL ON ERROR,
        to_india INT UNSIGNED PATH '$.to_india' NULL ON EMPTY NULL ON ERROR,
        stay INT UNSIGNED PATH '$.stay' NULL ON EMPTY NULL ON ERROR,
        saving_k DECIMAL(14,4) PATH '$.saving_k' NULL ON EMPTY NULL ON ERROR,
        kind_label VARCHAR(64) PATH '$.kind_label' NULL ON EMPTY NULL ON ERROR
      )
    ) AS jt;
  END IF;

  INSERT INTO model_totals (
    assessment_id, people, cost_today_k, to_india, saving_k, saving_pct,
    readiness_band, sites, saving_pct_of_revenue, calculated_at
  ) VALUES (
    p_id,
    CAST(JSON_EXTRACT(p_totals_json, '$.people') AS UNSIGNED),
    CAST(JSON_EXTRACT(p_totals_json, '$.cost_today_k') AS DECIMAL(14,4)),
    CAST(JSON_EXTRACT(p_totals_json, '$.to_india') AS UNSIGNED),
    CAST(JSON_EXTRACT(p_totals_json, '$.saving_k') AS DECIMAL(14,4)),
    CAST(JSON_EXTRACT(p_totals_json, '$.saving_pct') AS DECIMAL(8,4)),
    JSON_UNQUOTE(JSON_EXTRACT(p_totals_json, '$.readiness_band')),
    CAST(JSON_EXTRACT(p_totals_json, '$.sites') AS UNSIGNED),
    CASE
      WHEN JSON_TYPE(JSON_EXTRACT(p_totals_json, '$.saving_pct_of_revenue')) = 'NULL'
        OR JSON_EXTRACT(p_totals_json, '$.saving_pct_of_revenue') IS NULL
      THEN NULL
      ELSE CAST(JSON_EXTRACT(p_totals_json, '$.saving_pct_of_revenue') AS DECIMAL(8,4))
    END,
    UTC_TIMESTAMP(3)
  )
  ON DUPLICATE KEY UPDATE
    people = VALUES(people),
    cost_today_k = VALUES(cost_today_k),
    to_india = VALUES(to_india),
    saving_k = VALUES(saving_k),
    saving_pct = VALUES(saving_pct),
    readiness_band = VALUES(readiness_band),
    sites = VALUES(sites),
    saving_pct_of_revenue = VALUES(saving_pct_of_revenue),
    calculated_at = VALUES(calculated_at);

  UPDATE assessments SET updated_at = UTC_TIMESTAMP(3) WHERE id = p_id;

  COMMIT;

  SELECT * FROM model_settings WHERE assessment_id = p_id;
  SELECT * FROM model_inputs WHERE assessment_id = p_id ORDER BY function_id;
  SELECT * FROM model_results WHERE assessment_id = p_id ORDER BY function_id;
  SELECT * FROM model_totals WHERE assessment_id = p_id;
END
