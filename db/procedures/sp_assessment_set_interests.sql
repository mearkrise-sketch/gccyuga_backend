DROP PROCEDURE IF EXISTS sp_assessment_set_interests;
CREATE PROCEDURE sp_assessment_set_interests(IN p_id CHAR(36), IN p_json JSON)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  UPDATE assessments SET interests = p_json, updated_at = UTC_TIMESTAMP(3) WHERE id = p_id;
  SELECT * FROM assessments WHERE id = p_id;
END
