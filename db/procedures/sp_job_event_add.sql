DROP PROCEDURE IF EXISTS sp_job_event_add;
CREATE PROCEDURE sp_job_event_add(
  IN p_job_id CHAR(36),
  IN p_step VARCHAR(64),
  IN p_label VARCHAR(255),
  IN p_value VARCHAR(1024),
  IN p_pct DECIMAL(5,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM jobs WHERE id = p_job_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'JOB_NOT_FOUND: Job not found';
  END IF;

  INSERT INTO job_events (job_id, step_key, label, found_value, created_at)
  VALUES (p_job_id, p_step, p_label, p_value, UTC_TIMESTAMP(3));

  UPDATE jobs SET
    status = IF(status = 'queued', 'running', status),
    step_key = p_step,
    progress_pct = IFNULL(p_pct, progress_pct),
    started_at = IFNULL(started_at, UTC_TIMESTAMP(3))
  WHERE id = p_job_id;

  SELECT * FROM job_events WHERE id = LAST_INSERT_ID();
END
