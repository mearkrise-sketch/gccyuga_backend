DROP PROCEDURE IF EXISTS sp_user_get_by_email;
CREATE PROCEDURE sp_user_get_by_email(IN p_email VARCHAR(255))
BEGIN
  SELECT * FROM users WHERE email = LOWER(TRIM(p_email)) LIMIT 1;
END
