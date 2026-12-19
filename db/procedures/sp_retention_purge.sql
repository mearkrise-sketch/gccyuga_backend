DROP PROCEDURE IF EXISTS sp_retention_purge;
CREATE PROCEDURE sp_retention_purge(IN p_months INT)
BEGIN
  DECLARE v_cutoff DATETIME(3);
  DECLARE v_leads INT DEFAULT 0;
  DECLARE v_reports INT DEFAULT 0;
  DECLARE v_assessments INT DEFAULT 0;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  SET v_cutoff = DATE_SUB(UTC_TIMESTAMP(3), INTERVAL GREATEST(IFNULL(p_months, 24), 1) MONTH);

  START TRANSACTION;

  SELECT COUNT(*) INTO v_reports FROM reports r
  JOIN assessments a ON a.id = r.assessment_id
  WHERE a.created_at < v_cutoff;
  DELETE r FROM reports r
  JOIN assessments a ON a.id = r.assessment_id
  WHERE a.created_at < v_cutoff;

  SELECT COUNT(*) INTO v_leads FROM leads l
  JOIN assessments a ON a.id = l.assessment_id
  WHERE a.created_at < v_cutoff;
  DELETE l FROM leads l
  JOIN assessments a ON a.id = l.assessment_id
  WHERE a.created_at < v_cutoff;

  SELECT COUNT(*) INTO v_assessments FROM assessments WHERE created_at < v_cutoff;
  DELETE FROM assessments WHERE created_at < v_cutoff;

  COMMIT;

  SELECT v_leads AS leads_deleted, v_reports AS reports_deleted, v_assessments AS assessments_deleted, v_cutoff AS cutoff_at;
END
