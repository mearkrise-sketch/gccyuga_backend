DROP PROCEDURE IF EXISTS sp_model_get;
CREATE PROCEDURE sp_model_get(IN p_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  SELECT * FROM model_settings WHERE assessment_id = p_id;
  SELECT * FROM model_inputs WHERE assessment_id = p_id ORDER BY function_id;
  SELECT * FROM model_results WHERE assessment_id = p_id ORDER BY function_id;
  SELECT * FROM model_totals WHERE assessment_id = p_id;
END
