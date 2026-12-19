DROP PROCEDURE IF EXISTS sp_search_cache_get;
CREATE PROCEDURE sp_search_cache_get(IN p_domain VARCHAR(255), IN p_max_age_days INT)
BEGIN
  SELECT domain, result_json, fetched_at
  FROM search_cache
  WHERE domain = LOWER(TRIM(p_domain))
    AND fetched_at >= DATE_SUB(UTC_TIMESTAMP(3), INTERVAL IFNULL(p_max_age_days, 30) DAY);
END
