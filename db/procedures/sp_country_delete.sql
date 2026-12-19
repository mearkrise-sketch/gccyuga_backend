DROP PROCEDURE IF EXISTS sp_country_delete;
CREATE PROCEDURE sp_country_delete(IN p_id CHAR(36), IN p_country_id BIGINT UNSIGNED)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessment_countries WHERE id = p_country_id AND assessment_id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'COUNTRY_NOT_FOUND: Assessment country not found';
  END IF;
  DELETE FROM assessment_countries WHERE id = p_country_id AND assessment_id = p_id;
  SELECT p_country_id AS id, 1 AS deleted;
END
