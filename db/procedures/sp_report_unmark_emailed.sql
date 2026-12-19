DROP PROCEDURE IF EXISTS sp_report_unmark_emailed;
CREATE PROCEDURE sp_report_unmark_emailed(IN p_report_id CHAR(36), IN p_user_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM report_sends WHERE report_id = p_report_id AND undone_at IS NULL) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REPORT_NOT_FOUND: Emailed mark not found';
  END IF;
  UPDATE report_sends SET undone_at = UTC_TIMESTAMP(3) WHERE report_id = p_report_id;
  INSERT INTO audit_log (user_id, action, target_type, target_id, created_at)
  VALUES (p_user_id, 'report.unmark_emailed', 'report', p_report_id, UTC_TIMESTAMP(3));
  SELECT * FROM report_sends WHERE report_id = p_report_id;
END
