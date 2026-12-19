DROP PROCEDURE IF EXISTS sp_ai_call_log;
CREATE PROCEDURE sp_ai_call_log(
  IN p_assessment_id CHAR(36),
  IN p_kind VARCHAR(32),
  IN p_provider VARCHAR(32),
  IN p_model VARCHAR(64),
  IN p_tokens_in INT UNSIGNED,
  IN p_tokens_out INT UNSIGNED,
  IN p_cost_est DECIMAL(12,6),
  IN p_ms INT UNSIGNED,
  IN p_ok TINYINT,
  IN p_error TEXT
)
BEGIN
  INSERT INTO ai_calls (
    assessment_id, kind, provider, model, tokens_in, tokens_out, cost_est, ms, ok, error, created_at
  ) VALUES (
    p_assessment_id, p_kind, p_provider, p_model, p_tokens_in, p_tokens_out, p_cost_est, p_ms, IFNULL(p_ok, 0), p_error, UTC_TIMESTAMP(3)
  );
  SELECT * FROM ai_calls WHERE id = LAST_INSERT_ID();
END
