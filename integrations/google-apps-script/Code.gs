/**
 * NeerFort — Engineering Consultation lead receiver (Google Apps Script Web App)
 *
 * Bind this script to the PRIVATE spreadsheet that stores leads
 * (Spreadsheet → Extensions → Apps Script). No spreadsheet ID, key or secret is
 * needed in the website: the browser only knows the public Web App /exec URL.
 *
 * Request  : POST application/x-www-form-urlencoded (a CORS "simple request").
 * Response : JSON { ok: true, leadId } when the row is stored,
 *            JSON { ok: false, code } otherwise. ContentService always answers
 *            HTTP 200, so the website decides success ONLY from `ok` + `leadId`.
 */

var CONFIG = {
  SHEET_NAME: 'Engineering Leads',
  HEADERS: ['Lead ID', 'Submitted At', 'Full Name', 'Mobile Number', 'Project Type', 'Project Details', 'Source', 'Status'],
  SOURCE: 'neerfort.com',
  DEFAULT_STATUS: 'New',
  STATUSES: ['New', 'Contacted', 'Closed'],
  TIMEZONE: 'Asia/Dhaka',
  PROJECT_TYPES: [
    'Structural Retrofitting',
    'Geotechnical Engineering',
    'Industrial Construction',
    'Civil Infrastructure',
    'Architectural Facades',
    'Interior & Fit-Out',
    'Other'
  ],
  LIMITS: { nameMin: 2, nameMax: 100, phoneMax: 25, messageMin: 10, messageMax: 2000 },
  MIN_ELAPSED_MS: 3000,          // form completed faster than this = automated
  DEDUP_TTL_SECONDS: 21600,      // 6 h: retries with the same submissionId return the same lead
  PHONE_LIMIT: 3,                // max stored leads per phone number …
  PHONE_WINDOW_SECONDS: 3600,    // … per hour
  GLOBAL_LIMIT: 30,              // max stored leads for the whole form …
  GLOBAL_WINDOW_SECONDS: 600,    // … per 10 minutes (flood brake; Apps Script cannot see client IPs)
  LOCK_WAIT_MS: 10000
};

function doGet() {
  // Health check for the communication proof-of-concept. Returns no data.
  return reply_({ ok: true, service: 'neerfort-leads', version: 1 });
}

function doPost(e) {
  try {
    var p = (e && e.parameter) || {};

    // 1. Spam signals (rejected without storing anything)
    if (String(p.website || '').trim() !== '') return reply_({ ok: false, code: 'REJECTED' });
    var elapsed = Number(p.elapsedMs);
    if (!isFinite(elapsed) || elapsed < CONFIG.MIN_ELAPSED_MS) return reply_({ ok: false, code: 'REJECTED' });

    // 2. Server-side validation (never trust the browser)
    var lead = validateLead_(p);
    if (lead.error) return reply_({ ok: false, code: 'VALIDATION', field: lead.error });

    var submissionId = String(p.submissionId || '');
    if (!/^[A-Za-z0-9-]{8,64}$/.test(submissionId)) return reply_({ ok: false, code: 'VALIDATION', field: 'submissionId' });

    // 3. Serialise dedup / rate-limit / append so concurrent requests cannot interleave
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(CONFIG.LOCK_WAIT_MS)) return reply_({ ok: false, code: 'BUSY' });
    try {
      var cache = CacheService.getScriptCache();
      var dupKey = 'sub:' + submissionId;
      var existing = cache.get(dupKey);
      if (existing) return reply_({ ok: true, leadId: existing, duplicate: true });

      var phoneKey = 'rl:phone:' + lead.phone;
      var globalKey = 'rl:global';
      var phoneCount = Number(cache.get(phoneKey) || 0);
      var globalCount = Number(cache.get(globalKey) || 0);
      if (phoneCount >= CONFIG.PHONE_LIMIT || globalCount >= CONFIG.GLOBAL_LIMIT) {
        return reply_({ ok: false, code: 'RATE_LIMIT' });
      }

      var now = new Date();
      var leadId = makeLeadId_(now);
      var sheet = getLeadSheet_();
      var row = [
        leadId,
        now,
        safeCell_(lead.name),
        safeCell_(lead.phone),
        safeCell_(lead.projectType),
        safeCell_(lead.message),
        CONFIG.SOURCE,
        CONFIG.DEFAULT_STATUS
      ];
      sheet.getRange(sheet.getLastRow() + 1, 1, 1, row.length).setValues([row]);
      SpreadsheetApp.flush();

      cache.put(dupKey, leadId, CONFIG.DEDUP_TTL_SECONDS);
      cache.put(phoneKey, String(phoneCount + 1), CONFIG.PHONE_WINDOW_SECONDS);
      cache.put(globalKey, String(globalCount + 1), CONFIG.GLOBAL_WINDOW_SECONDS);

      return reply_({ ok: true, leadId: leadId });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    // Log the failure type only — never the visitor's personal data.
    console.error('doPost failed: ' + (err && err.name ? err.name : 'Error'));
    return reply_({ ok: false, code: 'SERVER_ERROR' });
  }
}

function validateLead_(p) {
  var name = cleanLine_(p.name);
  if (name.length < CONFIG.LIMITS.nameMin || name.length > CONFIG.LIMITS.nameMax) return { error: 'name' };

  var phone = normalizePhone_(p.phone);
  if (!phone) return { error: 'phone' };

  var projectType = String(p.projectType || '');
  if (CONFIG.PROJECT_TYPES.indexOf(projectType) === -1) return { error: 'projectType' };

  var message = cleanMultiline_(p.message);
  if (message.length < CONFIG.LIMITS.messageMin || message.length > CONFIG.LIMITS.messageMax) return { error: 'message' };

  return { name: name, phone: phone, projectType: projectType, message: message };
}

// Bangladesh mobile (01XXXXXXXXX, +8801…, 008801…) → +8801XXXXXXXXX; international E.164 → +XXXXXXXX.
function normalizePhone_(raw) {
  var s = String(raw || '');
  if (s.length > CONFIG.LIMITS.phoneMax) return '';
  var c = s.replace(/[\s\-().]/g, '');
  var m = c.match(/^(?:\+?880|00880)(1[3-9]\d{8})$/) || c.match(/^0(1[3-9]\d{8})$/);
  if (m) return '+880' + m[1];
  if (/^(?:\+|00)880/.test(c)) return '';
  var intl = c.match(/^(?:\+|00)([1-9]\d{7,14})$/);
  return intl ? '+' + intl[1] : '';
}

function cleanLine_(v) {
  return String(v || '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
}

function cleanMultiline_(v) {
  return String(v || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Spreadsheet formula-injection guard: text starting with = + - @ (or tab/CR) is stored as literal text.
function safeCell_(v) {
  var s = String(v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function makeLeadId_(date) {
  var day = Utilities.formatDate(date, CONFIG.TIMEZONE, 'yyyyMMdd');
  var rand = Utilities.getUuid().replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
  return 'NF-' + day + '-' + rand;
}

function getLeadSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) throw new Error('Lead sheet missing — run setupSheet() once.');
  return sheet;
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Run ONCE from the Apps Script editor (Run → setupSheet) to create/format the sheet.
 * Safe to re-run: it never deletes existing rows.
 */
function setupSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(CONFIG.TIMEZONE);
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME) || ss.insertSheet(CONFIG.SHEET_NAME);
  sheet.getRange(1, 1, 1, CONFIG.HEADERS.length).setValues([CONFIG.HEADERS]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  sheet.getRange('B2:B').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  sheet.getRange('F2:F').setWrap(true);
  var statusRule = SpreadsheetApp.newDataValidation().requireValueInList(CONFIG.STATUSES, true).setAllowInvalid(false).build();
  sheet.getRange('H2:H').setDataValidation(statusRule);
  sheet.setColumnWidths(1, 8, 150);
  sheet.setColumnWidth(6, 360);
}
