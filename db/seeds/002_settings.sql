-- Settings keys with empty / placeholder values (A5)

INSERT INTO settings (setting_key, value_json, is_secret, updated_by, updated_at) VALUES
  ('product_name', JSON_QUOTE('GCCYuga'), 0, NULL, UTC_TIMESTAMP(3)),
  ('tagline', JSON_QUOTE('Global Capability Centres for organisations'), 0, NULL, UTC_TIMESTAMP(3)),
  ('footer_text', JSON_QUOTE('Designed by Meark · Estimates only · not financial advice'), 0, NULL, UTC_TIMESTAMP(3)),
  ('logo_data_url', CAST('null' AS JSON), 0, NULL, UTC_TIMESTAMP(3)),
  ('alert_emails', CAST('[]' AS JSON), 0, NULL, UTC_TIMESTAMP(3)),
  ('ai_provider', JSON_QUOTE('anthropic'), 0, NULL, UTC_TIMESTAMP(3)),
  ('ai_anthropic_model', JSON_QUOTE(''), 0, NULL, UTC_TIMESTAMP(3)),
  ('ai_openai_model', JSON_QUOTE(''), 0, NULL, UTC_TIMESTAMP(3)),
  ('ai_anthropic_key', CAST('null' AS JSON), 1, NULL, UTC_TIMESTAMP(3)),
  ('ai_openai_key', CAST('null' AS JSON), 1, NULL, UTC_TIMESTAMP(3)),
  ('search_provider', JSON_QUOTE('builtin'), 0, NULL, UTC_TIMESTAMP(3)),
  ('search_api_name', JSON_QUOTE(''), 0, NULL, UTC_TIMESTAMP(3)),
  ('search_api_key', CAST('null' AS JSON), 1, NULL, UTC_TIMESTAMP(3)),
  ('video_url', JSON_QUOTE(''), 0, NULL, UTC_TIMESTAMP(3)),
  ('video_title', JSON_QUOTE(''), 0, NULL, UTC_TIMESTAMP(3)),
  ('video_length', JSON_QUOTE(''), 0, NULL, UTC_TIMESTAMP(3)),
  ('video_captions_name', CAST('null' AS JSON), 0, NULL, UTC_TIMESTAMP(3)),
  ('report_template_name', CAST('null' AS JSON), 0, NULL, UTC_TIMESTAMP(3)),
  ('retention_months', CAST('24' AS JSON), 0, NULL, UTC_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE
  setting_key = setting_key;
