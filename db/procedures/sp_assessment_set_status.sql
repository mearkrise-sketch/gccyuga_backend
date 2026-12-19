DROP PROCEDURE IF EXISTS sp_assessment_set_status;
CREATE PROCEDURE sp_assessment_set_status(IN p_id CHAR(36), IN p_status VARCHAR(32))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  IF p_status NOT IN ('searching', 'profile', 'model', 'generating', 'done', 'failed') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'INVALID_STATUS: Invalid assessment status';
  END IF;
  UPDATE assessments SET status = p_status, updated_at = UTC_TIMESTAMP(3) WHERE id = p_id;
  SELECT * FROM assessments WHERE id = p_id;
END
