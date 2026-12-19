DROP PROCEDURE IF EXISTS sp_lead_update_add;
CREATE PROCEDURE sp_lead_update_add(
  IN p_lead_id CHAR(36),
  IN p_status_to VARCHAR(32),
  IN p_remark TEXT,
  IN p_user_id CHAR(36)
)
BEGIN
  DECLARE v_from VARCHAR(32);
  DECLARE v_to VARCHAR(32);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM leads WHERE id = p_lead_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LEAD_NOT_FOUND: Lead not found';
  END IF;

  SELECT status INTO v_from FROM leads WHERE id = p_lead_id;
  SET v_to = NULLIF(TRIM(IFNULL(p_status_to, '')), '');
  IF v_to IS NULL THEN
    SET v_to = v_from;
  END IF;

  IF v_to NOT IN ('New', 'Contacted', 'Call scheduled', 'Proposal sent', 'Won', 'Not now') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'INVALID_STATUS: Invalid lead status';
  END IF;

  IF (p_remark IS NULL OR TRIM(p_remark) = '') AND v_to = v_from THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'NO_CHANGE: Remark or status change is required';
  END IF;
  IF p_remark IS NULL OR TRIM(p_remark) = '' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REMARK_REQUIRED: Remark is required';
  END IF;

  START TRANSACTION;

  INSERT INTO lead_updates (lead_id, status_from, status_to, remark, user_id, created_at)
  VALUES (p_lead_id, v_from, v_to, TRIM(p_remark), p_user_id, UTC_TIMESTAMP(3));

  UPDATE leads SET status = v_to WHERE id = p_lead_id;

  COMMIT;

  SELECT * FROM lead_updates WHERE id = LAST_INSERT_ID();
END
