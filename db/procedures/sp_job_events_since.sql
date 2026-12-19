DROP PROCEDURE IF EXISTS sp_job_events_since;
CREATE PROCEDURE sp_job_events_since(IN p_job_id CHAR(36), IN p_after_id BIGINT UNSIGNED)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM jobs WHERE id = p_job_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'JOB_NOT_FOUND: Job not found';
  END IF;
  SELECT * FROM job_events
  WHERE job_id = p_job_id AND id > IFNULL(p_after_id, 0)
  ORDER BY id ASC;
END
