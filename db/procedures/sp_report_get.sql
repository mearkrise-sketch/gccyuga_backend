DROP PROCEDURE IF EXISTS sp_report_get;
CREATE PROCEDURE sp_report_get(IN p_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM reports WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REPORT_NOT_FOUND: Report not found';
  END IF;
  SELECT r.*,
         rs.emailed_by, rs.emailed_at, rs.undone_at,
         u.name AS emailed_by_name
  FROM reports r
  LEFT JOIN report_sends rs ON rs.report_id = r.id AND rs.undone_at IS NULL
  LEFT JOIN users u ON u.id = rs.emailed_by
  WHERE r.id = p_id;
END
