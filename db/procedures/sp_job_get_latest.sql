DROP PROCEDURE IF EXISTS sp_job_get_latest;
CREATE PROCEDURE sp_job_get_latest(
  IN p_assessment_id CHAR(36),
  IN p_kind VARCHAR(16)
)
BEGIN
  SELECT id, assessment_id, kind, status, progress_pct, step_key, error, started_at, finished_at, created_at
  FROM jobs
  WHERE assessment_id = p_assessment_id AND kind = p_kind
  ORDER BY created_at DESC
  LIMIT 1;
END
