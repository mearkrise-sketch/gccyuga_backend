DROP PROCEDURE IF EXISTS sp_report_set_summary;
CREATE PROCEDURE sp_report_set_summary(IN p_report_id CHAR(36), IN p_md MEDIUMTEXT)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM reports WHERE id = p_report_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REPORT_NOT_FOUND: Report not found';
  END IF;
  UPDATE reports SET summary_md = p_md WHERE id = p_report_id;
  SELECT id, summary_md FROM reports WHERE id = p_report_id;
END
