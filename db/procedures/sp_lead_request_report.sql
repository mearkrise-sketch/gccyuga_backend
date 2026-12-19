DROP PROCEDURE IF EXISTS sp_lead_request_report;
CREATE PROCEDURE sp_lead_request_report(IN p_lead_id CHAR(36))
BEGIN
  DECLARE v_choice VARCHAR(16);
  IF NOT EXISTS (SELECT 1 FROM leads WHERE id = p_lead_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LEAD_NOT_FOUND: Lead not found';
  END IF;
  SELECT choice INTO v_choice FROM leads WHERE id = p_lead_id;
  IF v_choice != 'summary' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'VALIDATION_ERROR: Only summary leads can request a report';
  END IF;
  UPDATE leads SET choice = 'report' WHERE id = p_lead_id;
  SELECT * FROM leads WHERE id = p_lead_id;
END
