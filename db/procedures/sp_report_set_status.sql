DROP PROCEDURE IF EXISTS sp_report_set_status;
CREATE PROCEDURE sp_report_set_status(
  IN p_report_id CHAR(36),
  IN p_status VARCHAR(16)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM reports WHERE id = p_report_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REPORT_NOT_FOUND: Report not found';
  END IF;
  IF p_status NOT IN ('queued', 'writing', 'ready', 'failed') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'INVALID_STATUS: Invalid report status';
  END IF;
  UPDATE reports SET
    status = p_status,
    generated_at = IF(p_status = 'ready', UTC_TIMESTAMP(3), generated_at)
  WHERE id = p_report_id;
  SELECT * FROM reports WHERE id = p_report_id;
END
