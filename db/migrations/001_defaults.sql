-- Versioned sector defaults (spec 6.1–6.4)

CREATE TABLE defaults_versions (
  version INT UNSIGNED NOT NULL,
  effective_from DATE NOT NULL,
  overhead_pct DECIMAL(5, 2) NOT NULL DEFAULT 12.00,
  vendor_margin_pct DECIMAL(5, 2) NOT NULL DEFAULT 30.00,
  ph_vendor_factor DECIMAL(6, 3) NOT NULL DEFAULT 1.500,
  threshold_partner INT UNSIGNED NOT NULL DEFAULT 25,
  threshold_two_cities INT UNSIGNED NOT NULL DEFAULT 75,
  threshold_hub INT UNSIGNED NOT NULL DEFAULT 300,
  created_by CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (version),
  KEY idx_defaults_versions_effective_from (effective_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE default_functions (
  version INT UNSIGNED NOT NULL,
  function_id VARCHAR(16) NOT NULL,
  name VARCHAR(128) NOT NULL,
  description VARCHAR(512) NOT NULL,
  cost_factor DECIMAL(6, 3) NOT NULL,
  india_cost_k DECIMAL(10, 3) NOT NULL,
  live_share DECIMAL(6, 4) NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (version, function_id),
  KEY idx_default_functions_sort (version, sort_order),
  CONSTRAINT fk_default_functions_version
    FOREIGN KEY (version) REFERENCES defaults_versions (version)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE default_domain_mix (
  version INT UNSIGNED NOT NULL,
  domain VARCHAR(16) NOT NULL,
  function_id VARCHAR(16) NOT NULL,
  share_of_employees_pct DECIMAL(6, 3) NOT NULL,
  gcc_share_pct DECIMAL(6, 3) NOT NULL,
  PRIMARY KEY (version, domain, function_id),
  KEY idx_default_domain_mix_domain (version, domain),
  CONSTRAINT fk_default_domain_mix_version
    FOREIGN KEY (version) REFERENCES defaults_versions (version)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_default_domain_mix_function
    FOREIGN KEY (version, function_id) REFERENCES default_functions (version, function_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE default_countries (
  version INT UNSIGNED NOT NULL,
  country_code VARCHAR(8) NOT NULL,
  name VARCHAR(128) NOT NULL,
  tz_name VARCHAR(128) NOT NULL,
  avg_cost_k DECIMAL(10, 3) NOT NULL,
  is_vendor_location TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (version, country_code),
  KEY idx_default_countries_vendor (version, is_vendor_location),
  CONSTRAINT fk_default_countries_version
    FOREIGN KEY (version) REFERENCES defaults_versions (version)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE default_shift_rules (
  version INT UNSIGNED NOT NULL,
  gap_min_hours DECIMAL(6, 2) NOT NULL,
  gap_max_hours DECIMAL(6, 2) NULL,
  base_pct DECIMAL(5, 2) NOT NULL,
  PRIMARY KEY (version, gap_min_hours),
  KEY idx_default_shift_rules_gap (version, gap_min_hours, gap_max_hours),
  CONSTRAINT fk_default_shift_rules_version
    FOREIGN KEY (version) REFERENCES defaults_versions (version)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE default_coverage_addons (
  version INT UNSIGNED NOT NULL,
  coverage ENUM('biz', 'ext', '247') NOT NULL,
  addon_pct DECIMAL(5, 2) NOT NULL,
  PRIMARY KEY (version, coverage),
  CONSTRAINT fk_default_coverage_addons_version
    FOREIGN KEY (version) REFERENCES defaults_versions (version)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
