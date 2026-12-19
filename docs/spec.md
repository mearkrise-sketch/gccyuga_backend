---
title: "GCCYuga for Organisations — Functional Specification"
subtitle: "Version 1.0 · 11 December 2026 · Designed by Meark"
---

## Document control

| Item | Detail |
|---|---|
| Product | GCCYuga, Global Capability Centres for organisations (companies and corporates) |
| Version | 1.0, 11 December 2026 |
| Status | For build |
| Scope | One organisation (single installation) for Meark's own site |
| UI reference | Design canvas "GCCYuga for organisations – UI mock" (client flow and Admin pages). The mock files are in the build pack under `design/`. |
| Related | Uses the same platform pattern as OneYuga Higher Education. Admin, AI and non-functional requirements are the same. |

## 1. Purpose

GCCYuga helps a company decide whether it is time for its own Global Capability Centre (GCC) in India. It answers four questions:

1. Which functions could move.
2. From where: its own staff in which countries, or an outsourcing vendor.
3. What it would save.
4. Whether to start with a partner, one city or two cities.

The visitor types only the company website. AI finds the public figures, industry estimates fill the gaps, and every figure can be adjusted. Savings are calculated, never written by AI. The AI writes the summary shown on screen. It also writes a detailed report, which the team downloads and emails by hand.

**What changes the savings:**

- **Domain (industry):** decides how big each function is and how much of it suits a GCC.
- **Source country and function:** moving a company's own staff from a high-cost country saves the most.
- **Existing outsourcing:** converting an India vendor team saves less (mainly the vendor's margin), but brings control and knowledge in-house.
- **Time zones and coverage:** roles that must work live with the home country need shift allowances, which reduce the saving.

**When it makes sense:**

| Roles in India | Recommendation |
|---|---|
| Under 25 | Not yet: use a partner-run team. |
| 25–75 | One city, usually built and run by a partner first (BOT). |
| 75–300 | Two cities, for business continuity. |
| 300 or more | A two-city hub with a centre of excellence. |

## 2. Users

| User | What they do |
|---|---|
| Visitor | Someone from a company (for example a CEO, COO, CFO, CIO, or Head of Shared Services or GBS). Uses the client pages without signing in. |
| Member | Internal staff: leads, report downloads, mark as emailed, status updates. |
| Admin | Everything a Member does, plus users and settings. |

## 3. Principles

The same five principles as OneYuga Higher Education:

1. Collect little and find the rest.
2. Show sources.
3. Calculations are deterministic.
4. Use the wait.
5. One responsive design.

## 4. Client journey

| # | Screen | Purpose | AI? |
|---|---|---|---|
| S1 | Enter company website | Single input. | Starts the search |
| S2 | Live progress | Checklist, interest question, one optional video. Moves on when ready. | Search running |
| S3 | Company profile | AI-found figures with sources, all editable; optional financials. | Results shown |
| S4 | Your GCC model | Eight functions: source, people, cost, India share, saving, plus the readiness verdict. | No (calculation) |
| S5 | GCC numbers, lead capture and summary | Calculated numbers at once; staged lead capture; then the summary. | Summary and report written |
| S6 | Detailed report | Preview for admins only; generated as PowerPoint and PDF for the team to email. | Written in S5 |

Every client page has a header with the logo, "GCCYuga" and the four-step indicator (1 Website, 2 Profile, 3 Your GCC model, 4 Proposal). The footer reads "Designed by Meark · Estimates only · not financial advice".

## 5. Screens

### S1 Enter company website

- **Heading:** "Is it time for your company's own capability centre in India?"
- **Intro:** free, about 5 minutes, no sign-up until the end.
- **Field:** Company website (URL or domain), normalised to the registered domain.
- **Button:** **Find our figures** starts the search and opens S2.
- **Four step cards:** Your company profile · Your GCC model · Does it make sense? · Your GCC proposal.
- **Note:** public sources only (annual reports, filings, website, news).

### S2 Live progress while the AI searches

The behaviour is the same as the higher-ed S2: progress bar and time left, ticking checklist, interest chips, one optional video, a green banner, a 5-second auto-advance, **Finish the video first**, and a 90-second timeout with defaults.

**Checklist (each shows the value found):**

1. Company and industry
2. Revenue and financials (including whether operating expenditure is public)
3. Employees
4. Countries and time zones
5. Existing outsourcing and offshore presence (vendor announcements, India entity)
6. Cross-checking sources ("12 of 14 found")

**Interest chips (multi-select):** Lower cost · Talent and skills (AI, data, engineering) · 24 x 7 or extended cover · Bring outsourced work in-house · Room to scale.

**Video:** one, set in Settings. Default title: "GCCs explained: what moves first, ownership models, and when to add a second city".

### S3 Company profile

- **Heading:** "Here's what we found about [company]".
- **Status chip:** "n of 14 fields found".
- **Every AI field:** editable, with a source line (title, link, confidence).

| Group | Field | Notes |
|---|---|---|
| Company | Company name | |
| Company | Business domain | Drop-down: Banking & financial services · Insurance · Retail & e-commerce · Manufacturing · Technology & SaaS · Healthcare & life sciences · Other. Sets the team mix in S4. "Other" uses the cross-industry average mix. |
| Company | Headquarters | City and country. |
| Company | HQ time zone | Calculated, for example "US Eastern (UTC−5) · 10.5 h behind India". |
| Size and money | Annual revenue | With year, for example "US$850 m (FY2025)". Read-back line as in higher-ed. |
| Size and money | Employees | Number. |
| Size and money | Operating expenditure (optional) | Dashed field, "Not public. Add it if you know it." |
| Size and money | Staff costs (optional) | "If added, we use it instead of averages": it scales the cost per person so that total cost matches. |
| Where your people work | Country rows | Country, time-zone gap to India, people (editable). **+ Add a country**. The countries feed the "Today, done by" options in S4. |
| Already offshore? | Radio | None · Outsourced to a vendor in India · Outsourced to a vendor elsewhere (for example the Philippines) · We already have our own centre in India. For the vendor choices: people with the vendor, and for which work. AI note with source and confidence. |
| Hours you need covered | Radio | Our business hours · Extended hours (about 16 x 5) · 24 x 7, each with a one-line note. |

**Buttons:** ← Change website · **Looks right, build my GCC model →**.

### S4 Your GCC model

- **Badge:** "Sector estimates for [domain] · adjust anything".
- **Read-only strip:** employees · headquarters and time zone · revenue · already offshore, with a **Change on profile** link.
- **Two controls:**
  - **Business domain** drop-down. Changing it resets team sizes and GCC shares to that industry's typical mix.
  - **Hours you need covered** drop-down, with a note such as "US Eastern is 10.5 h behind India. Shift allowance on live roles: about 22%."

**Table: one row per function.**

| Column | Content |
|---|---|
| Function | Name and short description. |
| Today, done by | Drop-down: Own staff · [each country from the profile] · Vendor · India · Vendor · Philippines (or other vendor countries). |
| People | Editable. Default = employees × domain share; a vendor row defaults to the vendor headcount from the profile. |
| Cost per person (US$k / yr) | Editable. Default from the source (see 6.2). |
| GCC share in India | Slider 0–100% in steps of 5, with "70% · 235 to India · 101 stay". |
| Saving per person | Percentage, coloured: 50% or more green, 20–50% amber, under 20% red. Below it, the kind: Onshore → India / Vendor → own GCC / Other offshore → India. |
| Saving a year | Calculated. |

Footer row: totals (people, cost today, roles to India, average saving per person, saving a year).

**Readiness panel: "Does a GCC make sense at n roles?"**

- A bar with four bands (under 25, 25–75, 75–300, 300+) and a marker at the current number of roles.
- Four cards, with the current one highlighted:
  - Under 25 roles, not yet: "Too small for your own centre. Use a partner-run team and revisit as you grow."
  - 25–75 roles, one city: "A single-city GCC works, ideally built and run by a partner first."
  - 75–300 roles, two cities: "Add a second city for business continuity, so one site can carry critical work if the other is disrupted."
  - 300+ roles, two-city hub: "A primary hub and a continuity site, with room for a centre of excellence."

**Below the readiness panel:**

- An explanatory note.
- **Show assumptions:** GCC overhead % (default 12), vendor margin % (default 30), the shift allowance applied, and the cost table.
- **Reset to sector defaults.**
- **Totals tiles:** Roles in your India GCC · Saving a year, steady state · Saving on the roles that move · India sites (Partner / 1 city / 2 cities).
- **Buttons:** ← Back to profile · **Generate my GCC proposal**.

**Phone layout:** each function becomes a card; the slider spans the full width.

## 6. Calculations (engine)

### 6.1 Functions, India costs and live-overlap share

| Function | Description | Cost factor vs country average | India GCC loaded cost (US$k / yr) | Share that must work live |
|---|---|---|---|---|
| IT & engineering | Apps, platforms, infrastructure, QA | 1.30 | 45 | 25% |
| Data, analytics & AI | Reporting, data engineering, models | 1.40 | 55 | 15% |
| Finance & accounting | Payables, receivables, close, FP&A | 1.00 | 30 | 15% |
| HR & payroll operations | Onboarding, payroll, HR helpdesk | 0.95 | 27 | 20% |
| Customer operations | Service, support, claims, back office | 0.65 | 20 | 60% |
| Risk, compliance & legal ops | KYC, monitoring, reviews | 1.15 | 35 | 15% |
| Procurement & supply chain | Sourcing, vendor management, P2P | 0.95 | 28 | 15% |
| Sales & marketing ops | CRM, campaigns, sales support | 0.90 | 27 | 20% |

### 6.2 Cost today per person

**Own staff:** country average loaded cost × the function's cost factor.

| Country | Average loaded cost (US$k / yr) | Time zone used |
|---|---|---|
| United States | 105 | US Eastern (UTC−5) |
| United Kingdom | 85 | London (UTC+0) |
| Canada | 88 | Toronto (UTC−5) |
| Australia | 92 | Sydney (UTC+10/11) |
| Germany / Western Europe | 95 | CET (UTC+1) |
| Singapore | 78 | UTC+8 |
| UAE | 70 | UTC+4 |
| Japan | 82 | UTC+9 |

**Vendors:**

- Vendor in India = India GCC cost × shift factor × (1 + vendor margin).
- Vendor in the Philippines = India GCC cost × shift factor × 1.5.

If the user enters staff costs in the profile, the own-staff defaults are scaled so that their total matches.

### 6.3 Shift allowance

1. **Base allowance, from the HQ time-zone gap to India:** 8 hours or more = 18%; 4 to 8 hours = 8%; under 4 hours = 0%.
2. **Coverage add-on:** business hours + 0; extended + 4%; 24 x 7 + 8%.
3. **Shift factor for a function** = 1 + (base + add-on) × the function's live share.

### 6.4 Domain mix (share of employees · default GCC share)

| Function | Banking & FS | Insurance | Retail & e-com | Manufacturing | Technology & SaaS | Healthcare & LS |
|---|---|---|---|---|---|---|
| IT & engineering | 14% · 70% | 12% · 70% | 6% · 70% | 5% · 65% | 35% · 60% | 8% · 65% |
| Data, analytics & AI | 4% · 60% | 4% · 60% | 2% · 60% | 1.5% · 60% | 6% · 60% | 3% · 60% |
| Finance & accounting | 5% · 60% | 5% · 60% | 3% · 60% | 3% · 60% | 3% · 60% | 4% · 60% |
| HR & payroll ops | 2% · 55% | 2% · 55% | 2% · 50% | 2% · 50% | 2% · 55% | 2% · 55% |
| Customer operations | 18% · 55% | 20% · 60% | 8% · 60% | 3% · 50% | 10% · 60% | 10% · 55% |
| Risk, compliance & legal | 6% · 40% | 5% · 40% | 1% · 30% | 1% · 30% | 1% · 35% | 4% · 40% |
| Procurement & supply chain | 1.5% · 50% | 1.5% · 50% | 3% · 55% | 4% · 55% | 1% · 50% | 2% · 50% |
| Sales & marketing ops | 3% · 45% | 3% · 45% | 4% · 50% | 2% · 45% | 6% · 45% | 3% · 45% |

All values in 6.1–6.4 are sector defaults, editable in Settings and versioned.

### 6.5 Formulas

- **India GCC cost per person** = India cost × (1 + overhead) × shift factor.
- **Saving per person** = cost today − India GCC cost per person.
- **People to India** = people × GCC share.
- **Saving a year** = people to India × saving per person.
- **Saving per person %** = saving per person ÷ cost today.
- **Readiness band and India sites** come from the total roles to India: under 25 = partner; 25–75 = 1 city; 75 or more = 2 cities.
- **Two-city plan:**
  - The primary hub (deepest talent pool) takes about two-thirds of the roles.
  - A continuity site in a different city and power grid takes about one-third.
  - Every critical service is staffed in both.

### 6.6 Golden test (sample: Crestview Financial)

Inputs:

- Banking & FS, 2,400 employees, HQ US Eastern (10.5 h gap), extended hours.
- Customer operations with an India vendor (250 people).
- Risk from the UK, sales ops from Canada, the rest from the US.
- Overhead 12%, vendor margin 30%.

Expected results:

| Function | Today | People | Cost (US$k) | Share | To India | Saving per person | Saving a year |
|---|---|---|---|---|---|---|---|
| IT & engineering | Own · US | 336 | 137 | 70% | 235 | 61% | US$19.6 m |
| Data, analytics & AI | Own · US | 96 | 147 | 60% | 58 | 57% | US$4.8 m |
| Finance & accounting | Own · US | 120 | 105 | 60% | 72 | 67% | US$5.1 m |
| HR & payroll ops | Own · US | 48 | 100 | 55% | 26 | 68% | US$1.8 m |
| Customer operations | Vendor · India | 250 | 29 | 55% | 138 | 14% | US$0.56 m |
| Risk, compliance & legal | Own · UK | 144 | 98 | 40% | 58 | 59% | US$3.3 m |
| Procurement & supply chain | Own · US | 36 | 100 | 50% | 18 | 68% | US$1.2 m |
| Sales & marketing ops | Own · Canada | 72 | 79 | 45% | 32 | 60% | US$1.5 m |
| **Total** | | **1,102** | **US$108.1 m** | | **637** | **58%** | **US$37.9 m** |

Readiness: two-city hub (637 roles); India sites: 2 cities. Unit tests must reproduce these values to the rounding shown.

## 7. S5 GCC numbers, staged lead capture and summary

The behaviour is identical to OneYuga Higher Education, section 7, with these differences:

- **Numbers band:** roles in India GCC · saving a year · lower cost on roles moved · India sites ("2 cities · for business continuity").
- **Progress steps:**
  - Reading your profile and model
  - Weighing ownership options and city pairs
  - Planning the roll-out and first roles
  - Checking risks, data and workforce
  - Writing your summary and detailed report
- **Step 1:** work email, required ("confirm the figures belong to your company"), with consent. The three always-enabled buttons are **Email me the report** · **Email the report + book a walkthrough call** · **Just show my summary**. Without a valid email, a red message appears after a click.
- **Step 2 (call choice only):**
  - full name, phone, company (filled in), decision timeframe, preferred day, preferred time (in the visitor's local time)
  - role: CEO / Managing Director · Chief Operating Officer · Chief Financial Officer · CIO / CTO / Chief Digital Officer · Head of Shared Services or GBS · HR or Procurement leader · Other
- **Green banners and the later Book a walkthrough call / Email me the detailed report buttons:** the same as higher-ed.
- **Summary sections (AI-written, full width, with Adjust figures and regenerate at top right):**
  1. Headline and case, including saving as a share of revenue.
  2. Why it fits [company]: scale, where the savings come from (onshore versus vendor), time zones.
  3. When does a GCC make sense? Three bands, with "you are here".
  4. Two cities for business continuity: primary hub and continuity site, with example cities. The final pair is in the detailed report.
  5. Ownership model: neutral list (captive, BOT, hybrid, joint venture); the recommendation is in the detailed report.
  6. How it would roll out: Build 0–6, Bring in 6–18, Scale 18–36 months, with role counts. Vendor conversion is timed to the contract's end.
  7. Saving a year by function: bars.
  8. Safeguards: data stays in company systems through secure virtual desktops, phased scale gates, onshore leaders stay.
  9. Suggested next step: a 3–4 week validation.
  10. Footer disclaimer.
- **Detailed report (PowerPoint and PDF, never emailed automatically). Sections:**
  1. Executive summary
  2. Company at a glance
  3. GCC scope and savings by function (table)
  4. Savings year by year (years 1–5, set-up cost [TO VALIDATE], payback)
  5. When a GCC makes sense, and why two cities
  6. Ownership options
  7. City pair and set-up (primary and continuity city, SEZ / STPI, state incentives [TO VALIDATE])
  8. Time zones and shifts
  9. Bringing the vendor team in-house (handover of 3–6 months)
  10. 36-month roadmap
  11. Risks and safeguards (regulators and data, transition, single-site disruption, wage inflation, vendor exit)
  12. Decision requested



## 8. Admin panel

The admin panel is at `/admin`. It has its own sign-in and is never linked from the client pages.

### A1 Sign-in

| Field | Rules |
|---|---|
| Work email | Must be an active user. |
| Password | At least 14 characters, upper and lower case, a number, a symbol, no spaces. A live checklist and a five-step strength bar show the rules as the user types. Show / Hide toggle. |
| 6-digit authenticator code | TOTP (RFC 6238), 30-second step, one step of clock drift allowed either side, a code can't be reused. A recovery code is accepted in place of it. |

Behaviour:

- **Sign in** is always clickable. If anything is missing or invalid, a red message says what: "Enter your work email", "Your password must meet all five rules", "Enter the 6-digit code from your authenticator app".
- Five failed attempts lock the account for 15 minutes. Wrong password and wrong code count together. The error never says which part was wrong.
- Sessions end after 30 minutes idle (sliding), and after 12 hours regardless.
- Every sign-in, failure, lockout and sign-out is written to the audit log with time, user and IP address.
- Links on the screen: **Forgot password?** (emails a one-time reset link valid for 1 hour; the user keeps the same authenticator) and **First time? Open your invite link**.

### A2 First sign-in from an invite (three steps)

The invite email contains a one-time link, valid for 72 hours. It opens a three-step setup with a progress bar.

1. **Create password.** Same five rules, plus a confirm-password field that must match.
2. **Set up authenticator.**
   - Short instructions: install Google Authenticator, Microsoft Authenticator or Authy; tap **+**, then **Scan a QR code**.
   - The screen shows a QR code for `otpauth://totp/<Product>%20Admin:<email>?secret=<base32>&issuer=<Product>`, and the base32 key written out for anyone who can't scan.
   - The user types the current 6-digit code to verify. Setup only completes when the code is correct.
3. **Save recovery codes.**
   - Ten one-time codes (format `XXXX-XXXX`), with Download (.txt) and Copy buttons.
   - The user must tick "I've saved these codes somewhere safe" before **Finish and go to leads** works.
   - Codes are shown once only and stored hashed.

After setup, every sign-in needs email, password and authenticator code.

### A3 Leads and reports

The admin home page.

- **Header:** product name, tabs **Leads | Users** (Users only for Admins), the signed-in email, **Sign out**.
- **Five counters:**
  - Reports generated
  - Calls requested
  - Reports to send (red): the client asked for the report and it hasn't been marked as emailed
  - Summary only
  - Not yet processed: status = New
- **Filters, combined:**
  - Search box: matches organisation name, website or email.
  - Outcome buttons: All, Report to send, Call requested, Report requested, Summary only.
  - Status drop-down: All statuses or one status.
- **List:** one row per generated report, **newest first**. Unprocessed rows (status New) have a light tint.

| Column | Content |
|---|---|
| Generated | Date and time (IST). |
| Organisation | Name, website and country (plus domain for GCCYuga). |
| Contact | Work email. Name, role and phone, if a call was requested. Otherwise "No call details yet". |
| Outcome | Badge: **Report + call requested**, **Report requested**, or **Summary only** (email given, report not requested). Below the badge: the call day and slot, or "Saw summary only; did not ask for the report". |
| GCC estimate | Saving a year and roles in India, plus the city plan for GCCYuga. |
| Reports | **View summary**, **View full report** and **Download**, which offers PowerPoint (.pptx) or PDF. Then one of two states, described below the table. |
| Status and remarks | The latest update in a box: status pill, remark text, who and when. A **Remarks history (n)** link. Then an **Add update** form: status drop-down, remark box and **Add update** button. |

**Reports column, after Download.** Each row shows one of two states:

- **Not yet emailed:** a red "REPORT TO SEND" tag (only if the report was requested), a hint line, and a **Mark as emailed** button. After a download the hint reads "PowerPoint downloaded · not yet marked as emailed".
- **Emailed:** "✓ Emailed · [who] · [when]", with **Undo**.

**Statuses:** New, Contacted, Call scheduled, Proposal sent, Won, Not now.

**Status and remarks history.**

- Each **Add update** saves a new entry: status, remark text, user and timestamp. The status before the change is also kept, so the history can show "Status: Contacted → Call scheduled".
- The update needs a remark or a status change. If neither, a red message says so.
- The button turns orange while there's an unsaved update.
- Entries are never edited or deleted.
- **Remarks history (n)** opens a right-hand panel (full screen on phones) listing every entry, newest first. Each shows date and time, who made it, a status pill, the status change and the remark.

**Detailed reports are sent by hand.** The platform never emails the detailed report to the client. Staff download it, email it from their own mailbox, then click **Mark as emailed**. This records who and when, and Undo is allowed. Downloads are written to the audit log.

**Responsive:** below about 900 px wide, each lead becomes a card:

1. A dark header with the organisation name.
2. Generated date and GCC estimate side by side.
3. Outcome, contact, reports, and status and remarks, each full width.

Below about 420 px, everything is one column.

### A4 Users

Admins only.

- **Add user:** full name, work email, role. Saving sends an invite (A2) and adds the user as "Not set up yet".
  - Member: sees and updates leads.
  - Admin: also manages users and settings.
  - Duplicate emails and invalid emails are refused with a red message.
- **List columns:**
  - User: name and email; your own row shows "(you)".
  - Role.
  - Access: an Active / Inactive switch.
  - Authenticator: "✓ Set up", "Not set up yet · Waiting for first sign-in from invite", or "Reset · set up again at next sign-in".
  - Last sign-in.
  - Actions.
- **Actions:**
  - **Resend invite**, only while the user hasn't completed setup. It sends a new 72-hour link.
  - **Reset authenticator**, with a confirm step: "[name] will have to scan a new QR code at next sign-in. Their old codes stop working." It clears the TOTP secret and recovery codes; at the next sign-in the user repeats step 2 and step 3 of A2.
- **Rules:**
  - Inactive users can't sign in, and any open sessions end at once. Their remarks and history stay on each lead.
  - An admin can't deactivate themselves or remove their own Admin role.
  - There must always be at least one active Admin.

### A5 Settings (not in the UI mock; build as a simple form)

Admins only.

| Setting | Notes |
|---|---|
| Product name, logo, footer details | Used on the client pages, the summary PDF and the detailed report. |
| New-lead alert emails | Up to two addresses. Each new lead triggers an internal alert with the organisation, outcome, estimate and a link to the lead. |
| AI provider | Claude (default) or OpenAI. Set the model name for each. API keys are stored encrypted, shown masked, and can be tested with a **Test connection** button. |
| Web search | Provider and key for the search the AI uses: the AI provider's built-in web search, or a separate search API. |
| Explainer video | Video URL (MP4 or a YouTube or Vimeo embed), title, length, captions file. |
| Sector defaults | Every default value used by the calculation engine (see the Calculations section), editable with an effective-from date. Changes apply to new assessments only; existing reports keep the values they were made with. |
| Report template | Upload of the PowerPoint master (.potx or .pptx) used for the detailed deck. |
| Data retention | Months to keep leads and reports (default 24). |


## 9. AI behaviour and guardrails

- **One provider interface.** All AI calls go through one interface with two adapters: Anthropic (Claude, default) and OpenAI. The admin choice in Settings picks the adapter. Every call has:
  - a timeout (search 90 s, summary 45 s, detailed report 180 s)
  - one automatic retry
  - a stored log entry: provider, model, tokens, cost estimate, duration, success
- **Numbers never come from the AI.** All savings, counts and percentages are calculated by the calculation engine. They are passed to the AI as fixed values, and the AI must not change them. The server checks the AI output: if a number in the text doesn't match the passed values, the text is regenerated once, then the mismatch is flagged in the log.
- **Sources and confidence.** Each figure the AI finds returns `{value, unit, year, sourceUrl, sourceTitle, confidence: High|Medium|Low}`. A missing figure returns `null`, and the screen shows the sector default, marked **Default**. The AI must not invent figures.
- **Structured output.** Every AI call uses JSON schema / structured output. Free text appears only in the summary and report sections, as Markdown with no HTML.
- **Prompts are stored as editable templates** in the database (versioned). Each report records the prompt version and the sector-default version it used.
- **Caching.** Search results are cached by normalised domain for 30 days, so a repeat visit, or a colleague from the same organisation, loads instantly. A cache entry can be refreshed from the admin panel.
- **Async jobs.** Search, summary and detailed report run as background jobs (queue). The client polls or uses server-sent events for progress steps, so the screen can show live checklist and progress text.

## 10. Non-functional requirements

| Area | Requirement |
|---|---|
| Responsive | One responsive design for every screen size; no separate mobile pages. Tables turn into cards below about 900 px; touch targets at least 44 px; no sideways scrolling of the page (wide tables scroll inside their own box). |
| Accessibility | WCAG 2.1 AA: real buttons, links, labels, focus outlines, aria-live for progress and errors, 4.5:1 text contrast, works by keyboard. |
| Performance | First page interactive in under 2 s on 4G. Calculations update in under 100 ms. AI search target under 60 s, timeout 90 s. Summary target under 30 s. |
| Security | HTTPS only (HSTS). Passwords hashed with Argon2id. TOTP secrets and API keys encrypted at rest (AES-256-GCM, key in environment). CSRF protection. Rate limits on every public endpoint (for example 10 assessments per IP per hour). Input validation on server. OWASP Top 10 reviewed. |
| Privacy | Consent text with link to the privacy policy at the email step. Data kept for the retention period in Settings, then deleted. On request, an admin can delete a lead and its reports. No personal data is sent to the AI except the institution or company website and public figures. |
| Audit | Admin sign-ins, user changes, settings changes, report downloads, "Mark as emailed" and status updates are logged with user, time and IP. |
| Hosting | DigitalOcean droplet (Ubuntu LTS), Nginx reverse proxy, Node.js app, MySQL 8 (managed or on the droplet), Redis for the job queue, daily database backups kept 30 days, uptime monitoring. |
| Browsers | Latest two versions of Chrome, Edge, Safari (macOS and iOS) and Firefox; Android Chrome. |
| Language and time | English only. Admin times in IST; client-facing times in the client's local time. |


## 11. Data model (MySQL)

| Table | Key fields |
|---|---|
| `assessments` | id, created_at, domain, company_name, business_domain, hq_country, hq_tz, coverage (biz, ext, 247), interests (JSON), status (searching, profile, model, generating, done), client_ip_hash, user_agent |
| `profile_fields` | assessment_id, key, value, unit, year, source_url, source_title, confidence, is_default, edited_by_user |
| `countries` | assessment_id, country, tz_name, utc_offset, people |
| `offshore` | assessment_id, kind (none, vendor_india, vendor_other, own_india), vendor_people, vendor_work, source_url, confidence |
| `model_inputs` | assessment_id, function_id, source (own-COUNTRY or vendor-COUNTRY), people_override, cost_override, share_pct, overhead_pct, vendor_margin_pct, defaults_version |
| `model_results` | assessment_id, function_id, people, cost_today, gcc_cost, saving_per_person, to_india, stay, saving; totals row with readiness_band and sites |
| `leads` | id, assessment_id, work_email, email_domain_match, consent_at, choice (report, call, summary), call_name, call_role, call_phone, call_timeframe, call_day, call_slot, call_tz, created_at |
| `reports` | id, lead_id, summary_md, detailed_json, pptx_path, pdf_path, prompt_version, provider, model, generated_at, status |
| `report_sends` | report_id, downloaded_format, downloaded_by, downloaded_at, emailed_by, emailed_at, undone_at |
| `lead_updates` | id, lead_id, status_from, status_to, remark, user_id, created_at (append-only) |
| `users` | id, name, email, role (admin, member), active, password_hash, totp_secret_enc, totp_enabled, last_sign_in_at |
| `recovery_codes` | user_id, code_hash, used_at |
| `invites` | user_id, token_hash, expires_at, used_at |
| `audit_log` | id, user_id, action, target, ip, created_at |
| `settings` | key, value_json, updated_by, updated_at |
| `sector_defaults` | version, effective_from, values_json |
| `ai_calls` | id, assessment_id, kind (search, campus_parse, summary, report), provider, model, tokens_in, tokens_out, cost_est, ms, ok, error |
| `search_cache` | domain, result_json, fetched_at |

## 12. API outline

**Public (no sign-in, rate-limited):**

- `POST /api/assessments` with `{website}` → `{id}` (starts the search job)
- `GET /api/assessments/:id/progress` (server-sent events: checklist steps and found values)
- `GET /api/assessments/:id/profile`, `PUT /api/assessments/:id/profile`
- `PUT /api/assessments/:id/interests`
- `GET /api/assessments/:id/model`, `PUT /api/assessments/:id/model` (returns results)
- `POST /api/assessments/:id/generate` (starts the summary and report job)
- `POST /api/assessments/:id/lead` with `{email, consent, choice}`
- `PUT /api/leads/:id/call` with the call details
- `POST /api/leads/:id/request-report` (summary-only to report)
- `GET /api/assessments/:id/summary`

**Admin (session plus role):**

- `/api/admin/auth/*`: sign-in, TOTP, recovery, reset, invite setup
- `/api/admin/leads`: list with filters, KPIs
- `/api/admin/leads/:id/updates`: GET, POST
- `/api/admin/reports/:id/download?format=pptx|pdf`
- `/api/admin/reports/:id/mark-emailed`: POST, DELETE for undo
- `/api/admin/users/*`
- `/api/admin/settings/*`

## 13. Open questions

1. Should the visitor get an automatic acknowledgement email (not the report)? This spec assumes none. Same for GCCYuga.
2. Who signs off the industry mixes, country costs, India costs and vendor margin before launch? They ship as editable defaults.
3. Is a reviewer step needed before a report is marked ready to send? This spec assumes staff simply download and send.
4. The explainer video's content and hosting.
5. The PowerPoint template design (Meark branding).
6. Which further countries and vendor locations to list in "Today, done by", and their default costs.

## 14. Glossary

- **GCC:** Global Capability Centre, an organisation's own team and site in India.
- **BOT:** build-operate-transfer: a partner builds and runs the centre, then hands it over.
- **Business continuity site:** a second India city that can carry critical work if the primary site is disrupted.
- **Vendor conversion:** moving work done by an outsourcing vendor into the company's own GCC.
- **TOTP:** time-based one-time password (authenticator code).
