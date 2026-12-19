-- Audit, settings, prompts and AI call log

CREATE TABLE audit_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id CHAR(36) NULL,
  action VARCHAR(64) NOT NULL,
  target_type VARCHAR(64) NULL,
  target_id VARCHAR(64) NULL,
  ip VARCHAR(64) NULL,
  meta JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  KEY idx_audit_log_user (user_id, created_at),
  KEY idx_audit_log_action (action),
  KEY idx_audit_log_target (target_type, target_id),
  KEY idx_audit_log_created_at (created_at),
  CONSTRAINT fk_audit_log_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE settings (
  setting_key VARCHAR(64) NOT NULL,
  value_json JSON NULL,
  is_secret TINYINT(1) NOT NULL DEFAULT 0,
  updated_by CHAR(36) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (setting_key),
  KEY idx_settings_updated_by (updated_by),
  CONSTRAINT fk_settings_updated_by
    FOREIGN KEY (updated_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE prompt_templates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  prompt_key VARCHAR(64) NOT NULL,
  version INT UNSIGNED NOT NULL,
  body MEDIUMTEXT NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  UNIQUE KEY uq_prompt_templates_key_version (prompt_key, version),
  KEY idx_prompt_templates_active (prompt_key, active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE ai_calls (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  assessment_id CHAR(36) NULL,
  kind VARCHAR(32) NOT NULL,
  provider VARCHAR(32) NOT NULL,
  model VARCHAR(64) NULL,
  tokens_in INT UNSIGNED NULL,
  tokens_out INT UNSIGNED NULL,
  cost_est DECIMAL(12, 6) NULL,
  ms INT UNSIGNED NULL,
  ok TINYINT(1) NOT NULL DEFAULT 0,
  error TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  KEY idx_ai_calls_assessment (assessment_id, created_at),
  KEY idx_ai_calls_kind (kind),
  KEY idx_ai_calls_ok (ok),
  CONSTRAINT fk_ai_calls_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
