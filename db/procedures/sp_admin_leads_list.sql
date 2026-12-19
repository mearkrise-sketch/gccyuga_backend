DROP PROCEDURE IF EXISTS sp_admin_leads_list;
CREATE PROCEDURE sp_admin_leads_list(
  IN p_search VARCHAR(255),
  IN p_outcome VARCHAR(16),
  IN p_status VARCHAR(32),
  IN p_to_send_only TINYINT,
  IN p_page INT,
  IN p_page_size INT
)
BEGIN
  DECLARE v_offset INT;
  DECLARE v_limit INT;
  SET v_limit = GREATEST(IFNULL(p_page_size, 20), 1);
  SET v_offset = GREATEST(IFNULL(p_page, 1) - 1, 0) * v_limit;

  SELECT
    l.id AS lead_id,
    l.assessment_id,
    l.work_email,
    l.choice AS outcome,
    l.status,
    l.created_at,
    a.company_name,
    a.business_domain,
    a.hq_country,
    a.website_domain,
    cr.full_name AS contact_name,
    cr.role AS contact_role,
    cr.phone AS contact_phone,
    cr.company AS call_company,
    cr.timeframe,
    cr.preferred_day,
    cr.preferred_slot,
    cr.timezone AS call_timezone,
    mt.saving_k AS estimate_saving_k,
    mt.to_india AS estimate_roles,
    mt.sites AS estimate_sites,
    mt.readiness_band,
    r.id AS report_id,
    r.status AS report_status,
    CASE
      WHEN l.choice = 'report' AND r.id IS NOT NULL AND r.status = 'ready'
           AND (rs.report_id IS NULL OR rs.undone_at IS NOT NULL)
      THEN 1 ELSE 0
    END AS to_send,
    u.name AS emailed_by_name,
    rs.emailed_at,
    lu.remark AS latest_update_remark,
    lu.status_to AS latest_update_status,
    lu.created_at AS latest_update_at,
    (SELECT COUNT(*) FROM lead_updates x WHERE x.lead_id = l.id) AS update_count
  FROM leads l
  JOIN assessments a ON a.id = l.assessment_id
  LEFT JOIN call_requests cr ON cr.lead_id = l.id
  LEFT JOIN model_totals mt ON mt.assessment_id = l.assessment_id
  LEFT JOIN reports r ON r.id = (
    SELECT r2.id FROM reports r2
    WHERE r2.lead_id = l.id
       OR (r2.lead_id IS NULL AND r2.assessment_id = l.assessment_id)
    ORDER BY r2.created_at DESC LIMIT 1
  )
  LEFT JOIN report_sends rs ON rs.report_id = r.id AND rs.undone_at IS NULL
  LEFT JOIN users u ON u.id = rs.emailed_by
  LEFT JOIN lead_updates lu ON lu.id = (
    SELECT x.id FROM lead_updates x WHERE x.lead_id = l.id ORDER BY x.created_at DESC LIMIT 1
  )
  WHERE (p_search IS NULL OR p_search = ''
         OR a.company_name LIKE CONCAT('%', p_search, '%')
         OR l.work_email LIKE CONCAT('%', p_search, '%')
         OR a.website_domain LIKE CONCAT('%', p_search, '%'))
    AND (p_outcome IS NULL OR p_outcome = '' OR l.choice = p_outcome)
    AND (p_status IS NULL OR p_status = '' OR l.status = p_status)
    AND (
      IFNULL(p_to_send_only, 0) = 0
      OR (
        l.choice = 'report' AND r.id IS NOT NULL AND r.status = 'ready'
        AND (rs.report_id IS NULL OR rs.undone_at IS NOT NULL)
      )
    )
  ORDER BY l.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT COUNT(*) AS total
  FROM leads l
  JOIN assessments a ON a.id = l.assessment_id
  LEFT JOIN reports r ON r.id = (
    SELECT r2.id FROM reports r2
    WHERE r2.lead_id = l.id
       OR (r2.lead_id IS NULL AND r2.assessment_id = l.assessment_id)
    ORDER BY r2.created_at DESC LIMIT 1
  )
  LEFT JOIN report_sends rs ON rs.report_id = r.id AND rs.undone_at IS NULL
  WHERE (p_search IS NULL OR p_search = ''
         OR a.company_name LIKE CONCAT('%', p_search, '%')
         OR l.work_email LIKE CONCAT('%', p_search, '%')
         OR a.website_domain LIKE CONCAT('%', p_search, '%'))
    AND (p_outcome IS NULL OR p_outcome = '' OR l.choice = p_outcome)
    AND (p_status IS NULL OR p_status = '' OR l.status = p_status)
    AND (
      IFNULL(p_to_send_only, 0) = 0
      OR (
        l.choice = 'report' AND r.id IS NOT NULL AND r.status = 'ready'
        AND (rs.report_id IS NULL OR rs.undone_at IS NOT NULL)
      )
    );
END
