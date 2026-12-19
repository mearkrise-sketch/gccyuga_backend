-- Leads, reports and append-only status history

CREATE TABLE leads (
  id CHAR(36) NOT NULL,
  assessment_id CHAR(36) NOT NULL,
  work_email VARCHAR(255) NOT NULL,
  email_domain_match TINYINT(1) NOT NULL DEFAULT 0,
  consent_at DATETIME(3) NOT NULL,
  choice ENUM('report', 'call', 'summary') NOT NULL,
  status ENUM('New', 'Contacted', 'Call scheduled', 'Proposal sent', 'Won', 'Not now') NOT NULL DEFAULT 'New',
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  KEY idx_leads_assessment (assessment_id),
  KEY idx_leads_status (status),
  KEY idx_leads_created_at (created_at),
  KEY idx_leads_email (work_email),
  CONSTRAINT fk_leads_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE call_requests (
  lead_id CHAR(36) NOT NULL,
  full_name VARCHAR(128) NOT NULL,
  role VARCHAR(128) NULL,
  phone VARCHAR(64) NULL,
  company VARCHAR(255) NULL,
  timeframe VARCHAR(128) NULL,
  preferred_day DATE NULL,
  preferred_slot VARCHAR(128) NULL,
  timezone VARCHAR(128) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (lead_id),
  CONSTRAINT fk_call_requests_lead
    FOREIGN KEY (lead_id) REFERENCES leads (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE reports (
  id CHAR(36) NOT NULL,
  assessment_id CHAR(36) NOT NULL,
  lead_id CHAR(36) NULL,
  summary_md MEDIUMTEXT NULL,
  detailed_json JSON NULL,
  pptx_path VARCHAR(1024) NULL,
  pdf_path VARCHAR(1024) NULL,
  prompt_version INT UNSIGNED NULL,
  defaults_version INT UNSIGNED NOT NULL,
  provider VARCHAR(32) NULL,
  model VARCHAR(64) NULL,
  status ENUM('queued', 'writing', 'ready', 'failed') NOT NULL DEFAULT 'queued',
  generated_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  KEY idx_reports_assessment (assessment_id),
  KEY idx_reports_lead (lead_id),
  KEY idx_reports_status (status),
  KEY idx_reports_defaults_version (defaults_version),
  CONSTRAINT fk_reports_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reports_lead
    FOREIGN KEY (lead_id) REFERENCES leads (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_reports_defaults_version
    FOREIGN KEY (defaults_version) REFERENCES defaults_versions (version)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE report_downloads (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  report_id CHAR(36) NOT NULL,
  format ENUM('pptx', 'pdf') NOT NULL,
  user_id CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  KEY idx_report_downloads_report (report_id, created_at),
  KEY idx_report_downloads_user (user_id),
  CONSTRAINT fk_report_downloads_report
    FOREIGN KEY (report_id) REFERENCES reports (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_report_downloads_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE report_sends (
  report_id CHAR(36) NOT NULL,
  emailed_by CHAR(36) NOT NULL,
  emailed_at DATETIME(3) NOT NULL,
  undone_at DATETIME(3) NULL,
  PRIMARY KEY (report_id),
  KEY idx_report_sends_emailed_by (emailed_by),
  CONSTRAINT fk_report_sends_report
    FOREIGN KEY (report_id) REFERENCES reports (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_report_sends_user
    FOREIGN KEY (emailed_by) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE lead_updates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  lead_id CHAR(36) NOT NULL,
  status_from ENUM('New', 'Contacted', 'Call scheduled', 'Proposal sent', 'Won', 'Not now') NULL,
  status_to ENUM('New', 'Contacted', 'Call scheduled', 'Proposal sent', 'Won', 'Not now') NOT NULL,
  remark TEXT NOT NULL,
  user_id CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  KEY idx_lead_updates_lead (lead_id, created_at),
  KEY idx_lead_updates_user (user_id),
  CONSTRAINT fk_lead_updates_lead
    FOREIGN KEY (lead_id) REFERENCES leads (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_lead_updates_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
