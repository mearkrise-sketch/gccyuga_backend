-- Client assessment flow

CREATE TABLE assessments (
  id CHAR(36) NOT NULL,
  website_domain VARCHAR(255) NOT NULL,
  company_name VARCHAR(255) NULL,
  business_domain VARCHAR(16) NULL,
  hq_city VARCHAR(128) NULL,
  hq_country VARCHAR(8) NULL,
  hq_tz VARCHAR(128) NULL,
  hq_gap_hours DECIMAL(6, 2) NULL,
  coverage ENUM('biz', 'ext', '247') NULL,
  revenue_value DECIMAL(18, 2) NULL,
  revenue_currency VARCHAR(8) NULL,
  revenue_year SMALLINT UNSIGNED NULL,
  opex_value DECIMAL(18, 2) NULL,
  staff_costs_value DECIMAL(18, 2) NULL,
  employees INT UNSIGNED NULL,
  interests JSON NULL,
  status ENUM('searching', 'profile', 'model', 'generating', 'done', 'failed') NOT NULL DEFAULT 'searching',
  defaults_version INT UNSIGNED NOT NULL,
  client_ip_hash VARCHAR(128) NULL,
  user_agent VARCHAR(512) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  updated_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  KEY idx_assessments_status (status),
  KEY idx_assessments_domain (website_domain),
  KEY idx_assessments_created_at (created_at),
  KEY idx_assessments_defaults_version (defaults_version),
  CONSTRAINT fk_assessments_defaults_version
    FOREIGN KEY (defaults_version) REFERENCES defaults_versions (version)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE profile_fields (
  assessment_id CHAR(36) NOT NULL,
  field_key VARCHAR(64) NOT NULL,
  value_text VARCHAR(1024) NULL,
  value_num DECIMAL(18, 4) NULL,
  unit VARCHAR(32) NULL,
  year SMALLINT UNSIGNED NULL,
  source_url VARCHAR(1024) NULL,
  source_title VARCHAR(512) NULL,
  confidence ENUM('High', 'Medium', 'Low') NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  edited_by_user TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (assessment_id, field_key),
  KEY idx_profile_fields_key (field_key),
  CONSTRAINT fk_profile_fields_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE assessment_countries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  assessment_id CHAR(36) NOT NULL,
  country_code VARCHAR(8) NOT NULL,
  tz_name VARCHAR(128) NULL,
  gap_hours DECIMAL(6, 2) NULL,
  people INT UNSIGNED NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_assessment_countries (assessment_id, country_code),
  KEY idx_assessment_countries_code (country_code),
  CONSTRAINT fk_assessment_countries_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE offshore_presence (
  assessment_id CHAR(36) NOT NULL,
  kind ENUM('none', 'vendor_india', 'vendor_other', 'own_india') NOT NULL DEFAULT 'none',
  vendor_people INT UNSIGNED NULL,
  vendor_work VARCHAR(512) NULL,
  source_url VARCHAR(1024) NULL,
  confidence ENUM('High', 'Medium', 'Low') NULL,
  PRIMARY KEY (assessment_id),
  KEY idx_offshore_presence_kind (kind),
  CONSTRAINT fk_offshore_presence_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE model_settings (
  assessment_id CHAR(36) NOT NULL,
  domain VARCHAR(16) NOT NULL,
  coverage ENUM('biz', 'ext', '247') NOT NULL DEFAULT 'biz',
  overhead_pct DECIMAL(5, 2) NOT NULL,
  vendor_margin_pct DECIMAL(5, 2) NOT NULL,
  PRIMARY KEY (assessment_id),
  KEY idx_model_settings_domain (domain),
  CONSTRAINT fk_model_settings_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE model_inputs (
  assessment_id CHAR(36) NOT NULL,
  function_id VARCHAR(16) NOT NULL,
  source_kind ENUM('own', 'vendor') NOT NULL DEFAULT 'own',
  source_country VARCHAR(8) NOT NULL,
  people_override INT UNSIGNED NULL,
  cost_override_k DECIMAL(10, 3) NULL,
  share_pct DECIMAL(6, 3) NULL,
  PRIMARY KEY (assessment_id, function_id),
  KEY idx_model_inputs_source (source_kind, source_country),
  CONSTRAINT fk_model_inputs_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE model_results (
  assessment_id CHAR(36) NOT NULL,
  function_id VARCHAR(16) NOT NULL,
  people INT UNSIGNED NOT NULL DEFAULT 0,
  cost_today_k DECIMAL(12, 4) NOT NULL DEFAULT 0,
  gcc_cost_k DECIMAL(12, 4) NOT NULL DEFAULT 0,
  saving_per_person_k DECIMAL(12, 4) NOT NULL DEFAULT 0,
  saving_pct DECIMAL(8, 4) NOT NULL DEFAULT 0,
  to_india INT UNSIGNED NOT NULL DEFAULT 0,
  stay INT UNSIGNED NOT NULL DEFAULT 0,
  saving_k DECIMAL(14, 4) NOT NULL DEFAULT 0,
  kind_label VARCHAR(64) NULL,
  PRIMARY KEY (assessment_id, function_id),
  CONSTRAINT fk_model_results_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE model_totals (
  assessment_id CHAR(36) NOT NULL,
  people INT UNSIGNED NOT NULL DEFAULT 0,
  cost_today_k DECIMAL(14, 4) NOT NULL DEFAULT 0,
  to_india INT UNSIGNED NOT NULL DEFAULT 0,
  saving_k DECIMAL(14, 4) NOT NULL DEFAULT 0,
  saving_pct DECIMAL(8, 4) NOT NULL DEFAULT 0,
  readiness_band VARCHAR(32) NOT NULL,
  sites TINYINT UNSIGNED NOT NULL DEFAULT 0,
  saving_pct_of_revenue DECIMAL(8, 4) NULL,
  calculated_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (assessment_id),
  KEY idx_model_totals_band (readiness_band),
  CONSTRAINT fk_model_totals_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE jobs (
  id CHAR(36) NOT NULL,
  assessment_id CHAR(36) NOT NULL,
  kind ENUM('search', 'report') NOT NULL,
  status ENUM('queued', 'running', 'done', 'failed') NOT NULL DEFAULT 'queued',
  progress_pct DECIMAL(5, 2) NOT NULL DEFAULT 0,
  step_key VARCHAR(64) NULL,
  error TEXT NULL,
  started_at DATETIME(3) NULL,
  finished_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  KEY idx_jobs_assessment (assessment_id),
  KEY idx_jobs_status (status),
  KEY idx_jobs_kind_status (kind, status),
  CONSTRAINT fk_jobs_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE job_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  job_id CHAR(36) NOT NULL,
  step_key VARCHAR(64) NOT NULL,
  label VARCHAR(255) NOT NULL,
  found_value VARCHAR(1024) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  KEY idx_job_events_job (job_id, created_at),
  KEY idx_job_events_step (job_id, step_key),
  CONSTRAINT fk_job_events_job
    FOREIGN KEY (job_id) REFERENCES jobs (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE search_cache (
  domain VARCHAR(255) NOT NULL,
  result_json JSON NOT NULL,
  fetched_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (domain),
  KEY idx_search_cache_fetched_at (fetched_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
