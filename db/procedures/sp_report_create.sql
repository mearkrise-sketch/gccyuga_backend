DROP PROCEDURE IF EXISTS sp_report_create;
CREATE PROCEDURE sp_report_create(
  IN p_assessment_id CHAR(36),
  IN p_lead_id CHAR(36),
  IN p_prompt_version INT UNSIGNED,
  IN p_defaults_version INT UNSIGNED,
  IN p_provider VARCHAR(32),
  IN p_model VARCHAR(64)
)
BEGIN
  DECLARE v_id CHAR(36);
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_assessment_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  IF p_lead_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM leads WHERE id = p_lead_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LEAD_NOT_FOUND: Lead not found';
  END IF;
  SET v_id = UUID();
  INSERT INTO reports (
    id, assessment_id, lead_id, prompt_version, defaults_version, provider, model, status, created_at
  ) VALUES (
    v_id, p_assessment_id, p_lead_id, p_prompt_version, p_defaults_version, p_provider, p_model, 'queued', UTC_TIMESTAMP(3)
  );
  SELECT * FROM reports WHERE id = v_id;
END
