DROP PROCEDURE IF EXISTS sp_lead_updates_list;
CREATE PROCEDURE sp_lead_updates_list(IN p_lead_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM leads WHERE id = p_lead_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LEAD_NOT_FOUND: Lead not found';
  END IF;
  SELECT u.*, usr.name AS user_name
  FROM lead_updates u
  LEFT JOIN users usr ON usr.id = u.user_id
  WHERE u.lead_id = p_lead_id
  ORDER BY u.created_at DESC, u.id DESC;
END
