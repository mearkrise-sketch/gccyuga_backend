DROP PROCEDURE IF EXISTS sp_profile_get;
CREATE PROCEDURE sp_profile_get(IN p_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  SELECT * FROM profile_fields WHERE assessment_id = p_id ORDER BY field_key;
  SELECT * FROM assessment_countries WHERE assessment_id = p_id ORDER BY country_code;
  SELECT * FROM offshore_presence WHERE assessment_id = p_id;
END
