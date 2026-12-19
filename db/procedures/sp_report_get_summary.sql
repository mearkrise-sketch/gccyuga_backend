DROP PROCEDURE IF EXISTS sp_report_get_summary;
CREATE PROCEDURE sp_report_get_summary(IN p_assessment_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_assessment_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  SELECT r.id, r.assessment_id, r.lead_id, r.summary_md, r.status, r.generated_at, r.provider, r.model
  FROM reports r
  WHERE r.assessment_id = p_assessment_id
  ORDER BY r.created_at DESC
  LIMIT 1;
END
