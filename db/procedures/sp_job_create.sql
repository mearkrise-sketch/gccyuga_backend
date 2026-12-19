DROP PROCEDURE IF EXISTS sp_job_create;
CREATE PROCEDURE sp_job_create(
  IN p_id CHAR(36),
  IN p_assessment_id CHAR(36),
  IN p_kind VARCHAR(16)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_assessment_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  IF p_kind NOT IN ('search', 'report') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'VALIDATION_ERROR: Invalid job kind';
  END IF;
  INSERT INTO jobs (id, assessment_id, kind, status, progress_pct, started_at, created_at)
  VALUES (p_id, p_assessment_id, p_kind, 'queued', 0, NULL, UTC_TIMESTAMP(3));
  SELECT * FROM jobs WHERE id = p_id;
END
