DROP PROCEDURE IF EXISTS sp_search_cache_put;
CREATE PROCEDURE sp_search_cache_put(IN p_domain VARCHAR(255), IN p_json JSON)
BEGIN
  INSERT INTO search_cache (domain, result_json, fetched_at)
  VALUES (LOWER(TRIM(p_domain)), p_json, UTC_TIMESTAMP(3))
  ON DUPLICATE KEY UPDATE result_json = VALUES(result_json), fetched_at = VALUES(fetched_at);
  SELECT * FROM search_cache WHERE domain = LOWER(TRIM(p_domain));
END
