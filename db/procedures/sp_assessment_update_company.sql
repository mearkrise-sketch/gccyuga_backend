DROP PROCEDURE IF EXISTS sp_assessment_update_company;
CREATE PROCEDURE sp_assessment_update_company(
  IN p_id CHAR(36),
  IN p_company_name VARCHAR(255),
  IN p_business_domain VARCHAR(16),
  IN p_hq_city VARCHAR(128),
  IN p_hq_country VARCHAR(8),
  IN p_hq_tz VARCHAR(128),
  IN p_hq_gap_hours DECIMAL(6,2),
  IN p_coverage VARCHAR(8),
  IN p_revenue_value DECIMAL(18,2),
  IN p_revenue_currency VARCHAR(8),
  IN p_revenue_year SMALLINT UNSIGNED,
  IN p_opex_value DECIMAL(18,2),
  IN p_staff_costs_value DECIMAL(18,2),
  IN p_employees INT UNSIGNED
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM assessments WHERE id = p_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSESSMENT_NOT_FOUND: Assessment not found';
  END IF;
  IF p_coverage IS NOT NULL AND p_coverage NOT IN ('biz', 'ext', '247') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'VALIDATION_ERROR: Invalid coverage';
  END IF;

  UPDATE assessments SET
    company_name = p_company_name,
    business_domain = p_business_domain,
    hq_city = p_hq_city,
    hq_country = p_hq_country,
    hq_tz = p_hq_tz,
    hq_gap_hours = p_hq_gap_hours,
    coverage = p_coverage,
    revenue_value = p_revenue_value,
    revenue_currency = p_revenue_currency,
    revenue_year = p_revenue_year,
    opex_value = p_opex_value,
    staff_costs_value = p_staff_costs_value,
    employees = p_employees,
    updated_at = UTC_TIMESTAMP(3)
  WHERE id = p_id;

  SELECT * FROM assessments WHERE id = p_id;
END
