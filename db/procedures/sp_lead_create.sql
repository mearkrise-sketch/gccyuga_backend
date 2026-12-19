DROP PROCEDURE IF EXISTS sp_lead_create;
CREATE PROCEDURE sp_lead_create(
  IN p_assessment_id CHAR(36),
  IN p_email VARCHAR(255),
  IN p_domain_match TINYINT,
  IN p_choice VARCHAR(16)
)
BEGIN
  DECLARE v_lead_id CHAR(36);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_assessment_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  IF p_choice NOT IN ('report', 'call', 'summary') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'VALIDATION_ERROR: Invalid lead choice';
  END IF;

  START TRANSACTION;

  SELECT id INTO v_lead_id FROM leads WHERE assessment_id = p_assessment_id LIMIT 1;

  IF v_lead_id IS NULL THEN
    SET v_lead_id = UUID();
    INSERT INTO leads (
      id, assessment_id, work_email, email_domain_match, consent_at, choice, status, created_at
    ) VALUES (
      v_lead_id, p_assessment_id, LOWER(TRIM(p_email)), IFNULL(p_domain_match, 0),
      UTC_TIMESTAMP(3), p_choice, 'New', UTC_TIMESTAMP(3)
    );
  ELSE
    UPDATE leads SET
      work_email = LOWER(TRIM(p_email)),
      email_domain_match = IFNULL(p_domain_match, email_domain_match),
      choice = p_choice,
      consent_at = UTC_TIMESTAMP(3)
    WHERE id = v_lead_id;
  END IF;

  COMMIT;
  SELECT * FROM leads WHERE id = v_lead_id;
END
