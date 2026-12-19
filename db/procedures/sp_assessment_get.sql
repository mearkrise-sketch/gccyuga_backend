DROP PROCEDURE IF EXISTS sp_assessment_get;
CREATE PROCEDURE sp_assessment_get(IN p_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  SELECT * FROM assessments WHERE id = p_id;
END
