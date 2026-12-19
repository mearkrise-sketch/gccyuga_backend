DROP PROCEDURE IF EXISTS sp_profile_upsert_field;
CREATE PROCEDURE sp_profile_upsert_field(
  IN p_assessment_id CHAR(36),
  IN p_field_key VARCHAR(64),
  IN p_value_text VARCHAR(1024),
  IN p_value_num DECIMAL(18,4),
  IN p_unit VARCHAR(32),
  IN p_year SMALLINT UNSIGNED,
  IN p_source_url VARCHAR(1024),
  IN p_source_title VARCHAR(512),
  IN p_confidence VARCHAR(16),
  IN p_is_default TINYINT,
  IN p_edited_by_user TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_assessment_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  IF p_confidence IS NOT NULL AND p_confidence NOT IN ('High', 'Medium', 'Low') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'VALIDATION_ERROR: Invalid confidence';
  END IF;

  INSERT INTO profile_fields (
    assessment_id, field_key, value_text, value_num, unit, year,
    source_url, source_title, confidence, is_default, edited_by_user
  ) VALUES (
    p_assessment_id, p_field_key, p_value_text, p_value_num, p_unit, p_year,
    p_source_url, p_source_title, p_confidence, IFNULL(p_is_default, 0), IFNULL(p_edited_by_user, 0)
  )
  ON DUPLICATE KEY UPDATE
    value_text = VALUES(value_text),
    value_num = VALUES(value_num),
    unit = VALUES(unit),
    year = VALUES(year),
    source_url = VALUES(source_url),
    source_title = VALUES(source_title),
    confidence = VALUES(confidence),
    is_default = VALUES(is_default),
    edited_by_user = VALUES(edited_by_user);

  UPDATE assessments SET updated_at = UTC_TIMESTAMP(3) WHERE id = p_assessment_id;

  SELECT * FROM profile_fields WHERE assessment_id = p_assessment_id AND field_key = p_field_key;
END
