DROP PROCEDURE IF EXISTS sp_lead_delete;
CREATE PROCEDURE sp_lead_delete(IN p_lead_id CHAR(36), IN p_user_id CHAR(36))
BEGIN
  DECLARE v_assessment_id CHAR(36);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM leads WHERE id = p_lead_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LEAD_NOT_FOUND: Lead not found';
  END IF;

  START TRANSACTION;
  SELECT assessment_id INTO v_assessment_id FROM leads WHERE id = p_lead_id;

  INSERT INTO audit_log (user_id, action, target_type, target_id, meta, created_at)
  VALUES (p_user_id, 'lead.delete', 'lead', p_lead_id,
          JSON_OBJECT('assessment_id', v_assessment_id), UTC_TIMESTAMP(3));

  DELETE FROM leads WHERE id = p_lead_id;
  COMMIT;
  SELECT p_lead_id AS id, 1 AS deleted;
END
