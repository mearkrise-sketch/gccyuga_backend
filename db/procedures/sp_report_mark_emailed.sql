DROP PROCEDURE IF EXISTS sp_report_mark_emailed;
CREATE PROCEDURE sp_report_mark_emailed(IN p_report_id CHAR(36), IN p_user_id CHAR(36))
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM reports WHERE id = p_report_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REPORT_NOT_FOUND: Report not found';
  END IF;

  START TRANSACTION;
  INSERT INTO report_sends (report_id, emailed_by, emailed_at, undone_at)
  VALUES (p_report_id, p_user_id, UTC_TIMESTAMP(3), NULL)
  ON DUPLICATE KEY UPDATE
    emailed_by = VALUES(emailed_by),
    emailed_at = VALUES(emailed_at),
    undone_at = NULL;

  INSERT INTO audit_log (user_id, action, target_type, target_id, created_at)
  VALUES (p_user_id, 'report.mark_emailed', 'report', p_report_id, UTC_TIMESTAMP(3));
  COMMIT;
  SELECT * FROM report_sends WHERE report_id = p_report_id;
END
