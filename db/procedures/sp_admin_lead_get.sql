DROP PROCEDURE IF EXISTS sp_admin_lead_get;
CREATE PROCEDURE sp_admin_lead_get(IN p_lead_id CHAR(36))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM leads WHERE id = p_lead_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LEAD_NOT_FOUND: Lead not found';
  END IF;

  SELECT l.*, a.company_name, a.business_domain, a.hq_country, a.website_domain,
         a.employees, a.coverage, a.defaults_version
  FROM leads l
  JOIN assessments a ON a.id = l.assessment_id
  WHERE l.id = p_lead_id;

  SELECT * FROM call_requests WHERE lead_id = p_lead_id;
  SELECT * FROM model_totals WHERE assessment_id = (SELECT assessment_id FROM leads WHERE id = p_lead_id);
  -- Prefer reports linked to the lead; also include assessment-scoped reports created before the lead.
  SELECT * FROM reports
  WHERE lead_id = p_lead_id
     OR (lead_id IS NULL AND assessment_id = (SELECT assessment_id FROM leads WHERE id = p_lead_id))
  ORDER BY created_at DESC;
  SELECT * FROM lead_updates WHERE lead_id = p_lead_id ORDER BY created_at DESC;
END
