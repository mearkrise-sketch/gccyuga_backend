-- Sector defaults version 1 — exact values from spec §§6.1–6.4

INSERT INTO defaults_versions (
  version, effective_from, overhead_pct, vendor_margin_pct, ph_vendor_factor,
  threshold_partner, threshold_two_cities, threshold_hub, created_by, created_at
) VALUES (
  1, '2026-12-11', 12.00, 30.00, 1.500, 25, 75, 300, NULL, '2026-12-11 03:30:00.000'
) ON DUPLICATE KEY UPDATE
  effective_from = VALUES(effective_from),
  overhead_pct = VALUES(overhead_pct),
  vendor_margin_pct = VALUES(vendor_margin_pct),
  ph_vendor_factor = VALUES(ph_vendor_factor),
  threshold_partner = VALUES(threshold_partner),
  threshold_two_cities = VALUES(threshold_two_cities),
  threshold_hub = VALUES(threshold_hub);

INSERT INTO default_functions (
  version, function_id, name, description, cost_factor, india_cost_k, live_share, sort_order
) VALUES
  (1, 'it',   'IT & engineering',            'Apps, platforms, infrastructure and QA.',     1.300, 45.000, 0.2500, 1),
  (1, 'data', 'Data, analytics & AI',        'Reporting, data engineering and models.',     1.400, 55.000, 0.1500, 2),
  (1, 'fin',  'Finance & accounting',        'Payables, receivables, close and FP&A.',      1.000, 30.000, 0.1500, 3),
  (1, 'hr',   'HR & payroll operations',     'Onboarding, payroll and HR helpdesk.',        0.950, 27.000, 0.2000, 4),
  (1, 'cs',   'Customer operations',         'Service, support, claims and back office.',   0.650, 20.000, 0.6000, 5),
  (1, 'risk', 'Risk, compliance & legal ops','KYC, monitoring and reviews.',                1.150, 35.000, 0.1500, 6),
  (1, 'proc', 'Procurement & supply chain',  'Sourcing, vendor management and P2P.',        0.950, 28.000, 0.1500, 7),
  (1, 'sales','Sales & marketing ops',       'CRM, campaigns and sales support.',           0.900, 27.000, 0.2000, 8)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  cost_factor = VALUES(cost_factor),
  india_cost_k = VALUES(india_cost_k),
  live_share = VALUES(live_share),
  sort_order = VALUES(sort_order);

-- Domain mix: share_of_employees_pct · gcc_share_pct (spec 6.4)
INSERT INTO default_domain_mix (version, domain, function_id, share_of_employees_pct, gcc_share_pct) VALUES
  -- Banking & FS (bfs)
  (1, 'bfs', 'it',   14.000, 70.000),
  (1, 'bfs', 'data',  4.000, 60.000),
  (1, 'bfs', 'fin',   5.000, 60.000),
  (1, 'bfs', 'hr',    2.000, 55.000),
  (1, 'bfs', 'cs',   18.000, 55.000),
  (1, 'bfs', 'risk',  6.000, 40.000),
  (1, 'bfs', 'proc',  1.500, 50.000),
  (1, 'bfs', 'sales', 3.000, 45.000),
  -- Insurance (ins)
  (1, 'ins', 'it',   12.000, 70.000),
  (1, 'ins', 'data',  4.000, 60.000),
  (1, 'ins', 'fin',   5.000, 60.000),
  (1, 'ins', 'hr',    2.000, 55.000),
  (1, 'ins', 'cs',   20.000, 60.000),
  (1, 'ins', 'risk',  5.000, 40.000),
  (1, 'ins', 'proc',  1.500, 50.000),
  (1, 'ins', 'sales', 3.000, 45.000),
  -- Retail & e-com (ret)
  (1, 'ret', 'it',    6.000, 70.000),
  (1, 'ret', 'data',  2.000, 60.000),
  (1, 'ret', 'fin',   3.000, 60.000),
  (1, 'ret', 'hr',    2.000, 50.000),
  (1, 'ret', 'cs',    8.000, 60.000),
  (1, 'ret', 'risk',  1.000, 30.000),
  (1, 'ret', 'proc',  3.000, 55.000),
  (1, 'ret', 'sales', 4.000, 50.000),
  -- Manufacturing (mfg)
  (1, 'mfg', 'it',    5.000, 65.000),
  (1, 'mfg', 'data',  1.500, 60.000),
  (1, 'mfg', 'fin',   3.000, 60.000),
  (1, 'mfg', 'hr',    2.000, 50.000),
  (1, 'mfg', 'cs',    3.000, 50.000),
  (1, 'mfg', 'risk',  1.000, 30.000),
  (1, 'mfg', 'proc',  4.000, 55.000),
  (1, 'mfg', 'sales', 2.000, 45.000),
  -- Technology & SaaS (tech)
  (1, 'tech', 'it',   35.000, 60.000),
  (1, 'tech', 'data',  6.000, 60.000),
  (1, 'tech', 'fin',   3.000, 60.000),
  (1, 'tech', 'hr',    2.000, 55.000),
  (1, 'tech', 'cs',   10.000, 60.000),
  (1, 'tech', 'risk',  1.000, 35.000),
  (1, 'tech', 'proc',  1.000, 50.000),
  (1, 'tech', 'sales', 6.000, 45.000),
  -- Healthcare & LS (hls)
  (1, 'hls', 'it',    8.000, 65.000),
  (1, 'hls', 'data',  3.000, 60.000),
  (1, 'hls', 'fin',   4.000, 60.000),
  (1, 'hls', 'hr',    2.000, 55.000),
  (1, 'hls', 'cs',   10.000, 55.000),
  (1, 'hls', 'risk',  4.000, 40.000),
  (1, 'hls', 'proc',  2.000, 50.000),
  (1, 'hls', 'sales', 3.000, 45.000),
  -- Other (conservative mid mix aligned with manufacturing-like baseline)
  (1, 'other', 'it',    5.000, 65.000),
  (1, 'other', 'data',  1.500, 60.000),
  (1, 'other', 'fin',   3.000, 60.000),
  (1, 'other', 'hr',    2.000, 50.000),
  (1, 'other', 'cs',    3.000, 50.000),
  (1, 'other', 'risk',  1.000, 30.000),
  (1, 'other', 'proc',  4.000, 55.000),
  (1, 'other', 'sales', 2.000, 45.000)
ON DUPLICATE KEY UPDATE
  share_of_employees_pct = VALUES(share_of_employees_pct),
  gcc_share_pct = VALUES(gcc_share_pct);

INSERT INTO default_countries (version, country_code, name, tz_name, avg_cost_k, is_vendor_location) VALUES
  (1, 'us', 'United States',              'US Eastern (UTC−5)',    105.000, 0),
  (1, 'uk', 'United Kingdom',             'London (UTC+0)',         85.000, 0),
  (1, 'ca', 'Canada',                     'Toronto (UTC−5)',        88.000, 0),
  (1, 'au', 'Australia',                  'Sydney (UTC+10/11)',     92.000, 0),
  (1, 'de', 'Germany / Western Europe',   'CET (UTC+1)',            95.000, 0),
  (1, 'sg', 'Singapore',                  'Singapore (UTC+8)',      78.000, 0),
  (1, 'ae', 'UAE',                        'Gulf (UTC+4)',           70.000, 0),
  (1, 'jp', 'Japan',                      'Tokyo (UTC+9)',          82.000, 0),
  (1, 'in', 'India',                      'India Standard (UTC+5:30)', 30.000, 1),
  (1, 'ph', 'Philippines',                'Manila (UTC+8)',         45.000, 1)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  tz_name = VALUES(tz_name),
  avg_cost_k = VALUES(avg_cost_k),
  is_vendor_location = VALUES(is_vendor_location);

-- Shift base allowance (spec 6.3): ≥8h → 18%; 4–8h → 8%; <4h → 0%
INSERT INTO default_shift_rules (version, gap_min_hours, gap_max_hours, base_pct) VALUES
  (1, 0.00, 4.00, 0.00),
  (1, 4.00, 8.00, 8.00),
  (1, 8.00, NULL, 18.00)
ON DUPLICATE KEY UPDATE
  gap_max_hours = VALUES(gap_max_hours),
  base_pct = VALUES(base_pct);

INSERT INTO default_coverage_addons (version, coverage, addon_pct) VALUES
  (1, 'biz', 0.00),
  (1, 'ext', 4.00),
  (1, '247', 8.00)
ON DUPLICATE KEY UPDATE
  addon_pct = VALUES(addon_pct);
