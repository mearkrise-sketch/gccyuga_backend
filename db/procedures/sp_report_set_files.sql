DROP PROCEDURE IF EXISTS sp_report_set_files;
CREATE PROCEDURE sp_report_set_files(
  IN p_report_id CHAR(36),
  IN p_pptx VARCHAR(1024),
  IN p_pdf VARCHAR(1024)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM reports WHERE id = p_report_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REPORT_NOT_FOUND: Report not found';
  END IF;
  UPDATE reports SET pptx_path = p_pptx, pdf_path = p_pdf WHERE id = p_report_id;
  SELECT id, pptx_path, pdf_path FROM reports WHERE id = p_report_id;
END
