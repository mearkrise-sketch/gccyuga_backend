DROP PROCEDURE IF EXISTS sp_offshore_upsert;
CREATE PROCEDURE sp_offshore_upsert(
  IN p_assessment_id CHAR(36),
  IN p_kind VARCHAR(32),
  IN p_vendor_people INT UNSIGNED,
  IN p_vendor_work VARCHAR(512),
  IN p_source_url VARCHAR(1024),
  IN p_confidence VARCHAR(16)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_assessment_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  IF p_kind NOT IN ('none', 'vendor_india', 'vendor_other', 'own_india') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'VALIDATION_ERROR: Invalid offshore kind';
  END IF;
  IF p_confidence IS NOT NULL AND p_confidence NOT IN ('High', 'Medium', 'Low') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'VALIDATION_ERROR: Invalid confidence';
  END IF;

  INSERT INTO offshore_presence (assessment_id, kind, vendor_people, vendor_work, source_url, confidence)
  VALUES (p_assessment_id, p_kind, p_vendor_people, p_vendor_work, p_source_url, p_confidence)
  ON DUPLICATE KEY UPDATE
    kind = VALUES(kind),
    vendor_people = VALUES(vendor_people),
    vendor_work = VALUES(vendor_work),
    source_url = VALUES(source_url),
    confidence = VALUES(confidence);

  SELECT * FROM offshore_presence WHERE assessment_id = p_assessment_id;
END
