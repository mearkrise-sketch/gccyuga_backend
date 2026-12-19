DROP PROCEDURE IF EXISTS sp_lead_set_call;
CREATE PROCEDURE sp_lead_set_call(
  IN p_lead_id CHAR(36),
  IN p_full_name VARCHAR(128),
  IN p_role VARCHAR(128),
  IN p_phone VARCHAR(64),
  IN p_company VARCHAR(255),
  IN p_timeframe VARCHAR(128),
  IN p_preferred_day DATE,
  IN p_preferred_slot VARCHAR(128),
  IN p_timezone VARCHAR(128)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM leads WHERE id = p_lead_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LEAD_NOT_FOUND: Lead not found';
  END IF;

  START TRANSACTION;

  INSERT INTO call_requests (
    lead_id, full_name, role, phone, company, timeframe, preferred_day, preferred_slot, timezone, created_at
  ) VALUES (
    p_lead_id, p_full_name, p_role, p_phone, p_company, p_timeframe, p_preferred_day, p_preferred_slot, p_timezone, UTC_TIMESTAMP(3)
  )
  ON DUPLICATE KEY UPDATE
    full_name = VALUES(full_name),
    role = VALUES(role),
    phone = VALUES(phone),
    company = VALUES(company),
    timeframe = VALUES(timeframe),
    preferred_day = VALUES(preferred_day),
    preferred_slot = VALUES(preferred_slot),
    timezone = VALUES(timezone);

  UPDATE leads SET choice = 'call' WHERE id = p_lead_id;

  COMMIT;
  SELECT * FROM call_requests WHERE lead_id = p_lead_id;
END
