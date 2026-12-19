DROP PROCEDURE IF EXISTS sp_assessment_create;
CREATE PROCEDURE sp_assessment_create(
  IN p_id CHAR(36),
  IN p_domain VARCHAR(255),
  IN p_ip_hash VARCHAR(128),
  IN p_ua VARCHAR(512)
)
BEGIN
  DECLARE v_version INT UNSIGNED;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT version INTO v_version FROM defaults_versions ORDER BY version DESC LIMIT 1;
  IF v_version IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'DEFAULTS_NOT_FOUND: No defaults version exists';
  END IF;

  INSERT INTO assessments (
    id, website_domain, status, defaults_version, client_ip_hash, user_agent, created_at, updated_at
  ) VALUES (
    p_id, LOWER(TRIM(p_domain)), 'searching', v_version, p_ip_hash, p_ua, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)
  );

  COMMIT;

  SELECT * FROM assessments WHERE id = p_id;
END
