DROP PROCEDURE IF EXISTS sp_job_finish;
CREATE PROCEDURE sp_job_finish(
  IN p_job_id CHAR(36),
  IN p_status VARCHAR(16),
  IN p_error TEXT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM jobs WHERE id = p_job_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'JOB_NOT_FOUND: Job not found';
  END IF;
  IF p_status NOT IN ('done', 'failed') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'INVALID_STATUS: Job finish status must be done or failed';
  END IF;
  UPDATE jobs SET
    status = p_status,
    error = p_error,
    progress_pct = IF(p_status = 'done', 100, progress_pct),
    finished_at = UTC_TIMESTAMP(3),
    started_at = IFNULL(started_at, UTC_TIMESTAMP(3))
  WHERE id = p_job_id;
  SELECT * FROM jobs WHERE id = p_job_id;
END
