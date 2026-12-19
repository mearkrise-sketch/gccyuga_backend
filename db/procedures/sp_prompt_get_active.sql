DROP PROCEDURE IF EXISTS sp_prompt_get_active;
CREATE PROCEDURE sp_prompt_get_active(IN p_key VARCHAR(64))
BEGIN
  SELECT * FROM prompt_templates
  WHERE prompt_key = p_key AND active = 1
  ORDER BY version DESC
  LIMIT 1;
END
