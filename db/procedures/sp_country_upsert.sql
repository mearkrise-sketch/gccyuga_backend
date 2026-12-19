DROP PROCEDURE IF EXISTS sp_country_upsert;
CREATE PROCEDURE sp_country_upsert(
  IN p_assessment_id CHAR(36),
  IN p_id BIGINT UNSIGNED,
  IN p_country_code VARCHAR(8),
  IN p_tz_name VARCHAR(128),
  IN p_gap_hours DECIMAL(6,2),
  IN p_people INT UNSIGNED
)
BEGIN
  DECLARE v_id BIGINT UNSIGNED;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_assessment_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;

  START TRANSACTION;

  IF p_id IS NOT NULL AND p_id > 0 THEN
    IF NOT EXISTS (SELECT 1 FROM assessment_countries WHERE id = p_id AND assessment_id = p_assessment_id) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'COUNTRY_NOT_FOUND: Assessment country not found';
    END IF;
    UPDATE assessment_countries SET
      country_code = p_country_code,
      tz_name = p_tz_name,
      gap_hours = p_gap_hours,
      people = p_people
    WHERE id = p_id;
    SET v_id = p_id;
  ELSE
    INSERT INTO assessment_countries (assessment_id, country_code, tz_name, gap_hours, people)
    VALUES (p_assessment_id, p_country_code, p_tz_name, p_gap_hours, p_people)
    ON DUPLICATE KEY UPDATE
      tz_name = VALUES(tz_name),
      gap_hours = VALUES(gap_hours),
      people = VALUES(people),
      id = LAST_INSERT_ID(id);
    SET v_id = IF(LAST_INSERT_ID() = 0, (SELECT id FROM assessment_countries WHERE assessment_id = p_assessment_id AND country_code = p_country_code), LAST_INSERT_ID());
  END IF;

  COMMIT;
  SELECT * FROM assessment_countries WHERE id = v_id;
END
