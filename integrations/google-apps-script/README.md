# NeerFort — Engineering Consultation → Google Sheets

The website stays static. Inquiries are POSTed from the browser to a Google Apps Script
Web App that is bound to a **private** Google Sheet. This folder is the version-controlled
source of that script; it is never served (`.htaccess` returns 403 for `/integrations/`).

## 1. One-time setup (Google account owner)

1. Create a new Google Sheet in the NeerFort Google account, e.g. **"NeerFort Engineering Leads"**.
   Keep its sharing set to *Restricted* (only NeerFort staff). Never share it publicly.
2. In the Sheet: **Extensions → Apps Script**.
3. Replace the default `Code.gs` with [`Code.gs`](Code.gs).
4. **Project Settings → Show "appsscript.json"** and replace it with [`appsscript.json`](appsscript.json).
5. Select **`setupSheet`** in the toolbar and click **Run** once. Approve the permission prompt
   (scope: *view and manage spreadsheets this app is installed in*). This creates the
   `Engineering Leads` tab, headers, date format and the `New / Contacted / Closed` dropdown.
6. **Deploy → New deployment → type: Web app**
   - Description: `NeerFort leads v1`
   - Execute as: **Me**
   - Who has access: **Anyone**
   Click **Deploy** and copy the **Web app URL** (ends with `/exec`).
7. Send that `/exec` URL to the developer for the proof-of-concept test **before** it is added to the website.

## 2. Website configuration (after the PoC passes)

In `index.html`, set the URL on the form:

```html
<form id="consultation-form" ... data-lead-endpoint="https://script.google.com/macros/s/XXXX/exec">
```

While the attribute is empty, the website hides **Submit Inquiry** and keeps the existing
local *Prepare Inquiry Brief* workflow, so no visitor is ever shown a false success.

`.htaccess` already allows `https://script.google.com` and `https://script.googleusercontent.com`
in the CSP `connect-src`; the website will not reach the endpoint without that header deployed.

## 2b. Sheet formatting & Lead Dashboard (optional, presentation only)

1. In the Apps Script project: **Files → + → Script**, name it `Formatting`, paste [`Formatting.gs`](Formatting.gs), **Save**.
2. Select **`setupLeadManagement`** → **Run** (owner account). It formats `Engineering Leads`
   (navy header with gold rule, banded rows, widths, wrap, frozen header, filter on rows 1–1000,
   Status colours) and creates a formula-only `Lead Dashboard` tab with KPI cards, summaries and charts.
3. Check **Execution log**: the JSON line must show `leadRowsBefore` = `leadRowsAfter`,
   `headersUnchanged: true` and `statusDropdownPresent: true`.

It never writes lead values, keeps the Status dropdown and the text format of Lead IDs / mobile
numbers, aborts if the 8 headers differ, and can be re-run safely. **No new deployment is needed** —
the live Web App keeps running its deployed version. Re-run it once the sheet passes ~1000 leads so
banding, filter and Status colours extend to the new rows.

## 3. Updating the script later

Edit the code, then **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**.
Editing the *existing* deployment keeps the same `/exec` URL. A brand-new deployment creates a new URL.

## How it works

| Step | Detail |
|---|---|
| Request | `POST` `application/x-www-form-urlencoded` — a CORS *simple request* (Apps Script cannot answer preflights) |
| Reply | Google answers `302` → `script.googleusercontent.com` JSON. Browser shows success **only** for `{ ok: true, leadId: "NF-YYYYMMDD-XXXXXX" }` |
| Columns | Lead ID · Submitted At (server time, Asia/Dhaka) · Full Name · Mobile Number · Project Type · Project Details · Source · Status |
| Validation | name 2–100 chars, phone = Bangladesh mobile or international `+` number, project type from the fixed list, details 10–2000 chars, control characters stripped |
| Formula injection | values starting with `= + - @` are stored as text (leading `'`) |
| Spam | hidden honeypot field, minimum 3 s form-fill time, max 3 leads per phone number per hour, max 30 leads per 10 minutes overall |
| Duplicates | each attempt carries a random `submissionId`; repeats within 6 h return the original Lead ID without a new row (safe retry after a network error) |
| Concurrency | `LockService` script lock around dedup + rate-limit + append |
| Logging | failures log only the error type — never visitor data |

## Security limitations (by design of a public Web App)

- The `/exec` URL is public; anyone can POST to it. Protection is validation, honeypot,
  timing, rate limits and dedup — not secrecy.
- Apps Script does not expose the caller's IP address, so **there is no IP-based rate limiting**.
  A determined attacker rotating phone numbers can still add rows up to the global limit
  (30 per 10 minutes), which caps the damage.
- The `Origin` header is not available to Apps Script, so the endpoint cannot restrict which
  websites call it.
- CacheService entries can be evicted early by Google; dedup and rate limits are best-effort.
- The script runs as the sheet owner, but it can only append rows to its own bound spreadsheet
  (`spreadsheets.currentonly` scope). The sheet itself is never exposed to visitors.
