-- One prompt template per AI call kind (placeholders only)

INSERT INTO prompt_templates (prompt_key, version, body, active, created_at)
SELECT 'search', 1,
'You research the company at {{website}}.
Return structured JSON for company profile fields only.
Never invent savings or headcount numbers.
Placeholders: {{website}}, {{domain}}, {{today}}.',
1, UTC_TIMESTAMP(3)
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM prompt_templates WHERE prompt_key = 'search' AND version = 1
);

INSERT INTO prompt_templates (prompt_key, version, body, active, created_at)
SELECT 'summary', 1,
'Write a short executive summary in Markdown.
Use only these fixed calculation figures: {{totals_json}}.
Do not change any number. Placeholders: {{company_name}}, {{totals_json}}, {{readiness_band}}.',
1, UTC_TIMESTAMP(3)
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM prompt_templates WHERE prompt_key = 'summary' AND version = 1
);

INSERT INTO prompt_templates (prompt_key, version, body, active, created_at)
SELECT 'report', 1,
'Write the detailed GCC report sections as structured JSON.
Use only these fixed calculation figures: {{totals_json}} and {{rows_json}}.
Do not change any calculated number.
Placeholders: {{company_name}}, {{profile_json}}, {{totals_json}}, {{rows_json}}, {{readiness_band}}.',
1, UTC_TIMESTAMP(3)
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM prompt_templates WHERE prompt_key = 'report' AND version = 1
);
