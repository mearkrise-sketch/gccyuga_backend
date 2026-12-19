DROP PROCEDURE IF EXISTS sp_report_download_log;
CREATE PROCEDURE sp_report_download_log(
  IN p_report_id CHAR(36),
  IN p_format VARCHAR(8),
  IN p_user_id CHAR(36)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM reports WHERE id = p_report_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REPORT_NOT_FOUND: Report not found';
  END IF;
  IF p_format NOT IN ('pptx', 'pdf') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'VALIDATION_ERROR: Invalid download format';
  END IF;
  INSERT INTO report_downloads (report_id, format, user_id, created_at)
  VALUES (p_report_id, p_format, p_user_id, UTC_TIMESTAMP(3));
  INSERT INTO audit_log (user_id, action, target_type, target_id, meta, created_at)
  VALUES (p_user_id, 'report.download', 'report', p_report_id, JSON_OBJECT('format', p_format), UTC_TIMESTAMP(3));
  SELECT * FROM report_downloads WHERE id = LAST_INSERT_ID();
END
