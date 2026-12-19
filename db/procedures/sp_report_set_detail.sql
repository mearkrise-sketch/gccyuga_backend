DROP PROCEDURE IF EXISTS sp_report_set_detail;
CREATE PROCEDURE sp_report_set_detail(IN p_report_id CHAR(36), IN p_json JSON)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM reports WHERE id = p_report_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REPORT_NOT_FOUND: Report not found';
  END IF;
  UPDATE reports SET detailed_json = p_json WHERE id = p_report_id;
  SELECT id, detailed_json FROM reports WHERE id = p_report_id;
END
