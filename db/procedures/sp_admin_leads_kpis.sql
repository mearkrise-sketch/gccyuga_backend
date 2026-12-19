DROP PROCEDURE IF EXISTS sp_admin_leads_kpis;
CREATE PROCEDURE sp_admin_leads_kpis()
BEGIN
  SELECT
    (SELECT COUNT(*) FROM reports WHERE status = 'ready') AS reports_generated,
    (SELECT COUNT(*) FROM leads WHERE choice = 'call') AS calls_requested,
    (SELECT COUNT(*)
       FROM leads l
       JOIN reports r ON r.lead_id = l.id AND r.status = 'ready'
       LEFT JOIN report_sends rs ON rs.report_id = r.id AND rs.undone_at IS NULL
      WHERE l.choice = 'report' AND rs.report_id IS NULL) AS reports_to_send,
    (SELECT COUNT(*) FROM leads WHERE choice = 'summary') AS summary_only,
    (SELECT COUNT(*) FROM leads WHERE status = 'New') AS not_yet_processed;
END
