# PHFFL analytics

- Public website: `analytics.js` sends fixed section names (no URL paths or visitor IDs) to `/track` and installs the Cloudflare Web Analytics beacon. DNT/GPC suppress browser telemetry. Press links are counted separately as opens; direct visits to standalone historical issue HTML are not instrumented.
- Assistant review: the user can uncheck the optional review checkbox before asking. Only answered football questions with review enabled are saved; rejected questions are counted without text. Common sensitive patterns are removed; this is best-effort redaction, not a guarantee of anonymization. The original prompt and answer are limited to 500/2400 characters; no prior conversation or raw IP is saved in the analytics database.
- A separate, daily rotated salted-IP rate limiter protects ingestion, not used in analytics reporting. Data writes are background operations and cannot block the Assistant.
- D1 database `phffl-analytics`: run `analytics-schema.sql` before first deploy, bind as `ANALYTICS` (see deployment.json). Daily cron `15 3 * * *` on phffl-oracle prunes text older than 30 days and aggregates older than 365 days.
- Private dashboard: https://phffl-analytics.phffl-league.workers.dev/ . Worker `admin.mjs`, D1 `ANALYTICS` binding, plain-text `ACCESS_AUD` set to the actual Cloudflare Access application's audience. App attaches only to the admin Worker and allows the sole verified Cloudflare account email via one-time PIN. The Worker denies requests unless Access validates the expected audience. Preview URLs disabled. No account-wide Access rules.
- Web Analytics account dashboard provides aggregate visitor, device, referrer, country and performance details. Custom section counts are not unique visitor counts. Collection starts at deployment; no retrospective traffic data.

Run tests: `node oracle/analytics-test.mjs`.
