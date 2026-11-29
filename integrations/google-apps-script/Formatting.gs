/**
 * NeerFort — Engineering Leads sheet formatting + Lead Dashboard (presentation only)
 *
 * Add this as a SEPARATE file in the same Apps Script project as Code.gs, then run
 * `setupLeadManagement` once from the editor (or the two functions separately).
 *
 * Safety guarantees:
 *  - Never writes, clears, sorts or reorders any lead value on "Engineering Leads".
 *  - Aborts without changing anything if the 8 headers are not exactly as expected.
 *  - Leaves the Status dropdown (data validation) and number formats of the text columns untouched,
 *    so Lead IDs and "+880…" mobile numbers keep their stored text values.
 *  - Not called by doPost()/doGet(); the live Web App deployment is unaffected (no redeploy needed).
 *  - Idempotent: re-running replaces only the formatting objects this file creates.
 */

var LEAD_UI_ = {
  LEADS_SHEET: 'Engineering Leads',
  DASH_SHEET: 'Lead Dashboard',
  DASH_TITLE: 'NeerFort — Engineering Lead Dashboard',
  HEADERS: ['Lead ID', 'Submitted At', 'Full Name', 'Mobile Number', 'Project Type', 'Project Details', 'Source', 'Status'],
  WIDTHS: [190, 165, 170, 145, 190, 350, 120, 125],
  MIN_ROWS: 1000,
  HEADER_PROTECTION: 'NeerFort header row (warning only)',
  COLORS: {
    navy: '#101820', charcoal: '#171C22', gold: '#C9A66B', offWhite: '#F5F5F2', white: '#FFFFFF', grey: '#8B929A'
  },
  STATUS_STYLES: [
    { text: 'New', background: '#F3E7CF', font: '#5A4318' },
    { text: 'Contacted', background: '#DCEAF7', font: '#1E3A5F' },
    { text: 'Closed', background: '#DDF0E2', font: '#1D5A32' }
  ],
  PROJECT_TYPES: [
    'Structural Retrofitting', 'Geotechnical Engineering', 'Industrial Construction',
    'Civil Infrastructure', 'Architectural Facades', 'Interior & Fit-Out', 'Other'
  ]
};

/** Runs both steps. The dashboard step only starts after the leads sheet was formatted successfully. */
function setupLeadManagement() {
  formatEngineeringLeadsSheet();
  buildLeadDashboard();
}

/** Formats the "Engineering Leads" tab. Presentation only — lead values are never written. */
function formatEngineeringLeadsSheet() {
  var C = LEAD_UI_.COLORS;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(LEAD_UI_.LEADS_SHEET);
  if (!sheet) throw new Error('Sheet "' + LEAD_UI_.LEADS_SHEET + '" not found. Nothing was changed.');

  // 1. Schema guard — stop before touching anything if the headers differ.
  var headers = sheet.getRange(1, 1, 1, LEAD_UI_.HEADERS.length).getDisplayValues()[0];
  for (var i = 0; i < LEAD_UI_.HEADERS.length; i++) {
    if (headers[i] !== LEAD_UI_.HEADERS[i]) {
      throw new Error('Unexpected header in column ' + (i + 1) + ': "' + headers[i] + '". Nothing was changed.');
    }
  }
  var lastRowBefore = sheet.getLastRow();

  // 2. Make sure the formatted area covers future appended rows (adds empty rows only).
  if (sheet.getMaxRows() < LEAD_UI_.MIN_ROWS) {
    sheet.insertRowsAfter(sheet.getMaxRows(), LEAD_UI_.MIN_ROWS - sheet.getMaxRows());
  }
  var maxRows = sheet.getMaxRows();
  var cols = LEAD_UI_.HEADERS.length;
  var dataRows = maxRows - 1;
  var table = sheet.getRange(1, 1, maxRows, cols);
  var data = sheet.getRange(2, 1, dataRows, cols);

  // 3. Alternating rows via banding (replaces only banding on this sheet; never cell values).
  sheet.getBandings().forEach(function (b) { b.remove(); });
  table.applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, true, false)
    .setHeaderRowColor(C.navy)
    .setFirstRowColor(C.white)
    .setSecondRowColor(C.offWhite);

  // 4. Header row
  var header = sheet.getRange(1, 1, 1, cols);
  header
    .setBackground(C.navy)
    .setFontColor(C.white)
    .setFontWeight('bold')
    .setFontSize(10)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setWrap(true)
    .setBorder(null, null, true, null, null, null, C.gold, SpreadsheetApp.BorderStyle.SOLID_THICK);
  sheet.setRowHeight(1, 42);
  sheet.setFrozenRows(1);

  // 5. Data area: typography & alignment (formats only)
  data.setFontSize(10).setFontColor(C.charcoal).setVerticalAlignment('middle');
  sheet.getRange(2, 1, dataRows, 1).setHorizontalAlignment('left').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP); // Lead ID
  sheet.getRange(2, 2, dataRows, 1).setHorizontalAlignment('center').setNumberFormat('yyyy-mm-dd hh:mm'); // Submitted At (dates only)
  sheet.getRange(2, 3, dataRows, 1).setHorizontalAlignment('left').setWrap(true); // Full Name
  sheet.getRange(2, 4, dataRows, 1).setHorizontalAlignment('left').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP); // Mobile
  sheet.getRange(2, 5, dataRows, 1).setHorizontalAlignment('left').setWrap(true); // Project Type
  sheet.getRange(2, 6, dataRows, 1).setHorizontalAlignment('left').setVerticalAlignment('top').setWrap(true); // Details
  sheet.getRange(2, 7, dataRows, 1).setHorizontalAlignment('center').setFontColor(C.grey); // Source
  sheet.getRange(2, 8, dataRows, 1).setHorizontalAlignment('center').setFontWeight('bold'); // Status

  for (var c = 0; c < cols; c++) sheet.setColumnWidth(c + 1, LEAD_UI_.WIDTHS[c]);
  if (lastRowBefore > 1) sheet.autoResizeRows(2, lastRowBefore - 1);

  // 6. Filter covering the whole table (existing + future rows)
  var filter = sheet.getFilter();
  if (filter) {
    var fr = filter.getRange();
    var coversTable = fr.getRow() === 1 && fr.getColumn() === 1 && fr.getNumColumns() >= cols && fr.getLastRow() >= maxRows;
    if (!coversTable) { filter.remove(); filter = null; }
  }
  if (!filter) table.createFilter();

  // 7. Status conditional formatting (keeps every other rule; replaces only these three)
  var statusRange = sheet.getRange(2, 8, dataRows, 1);
  var statusTexts = LEAD_UI_.STATUS_STYLES.map(function (s) { return s.text; });
  var kept = sheet.getConditionalFormatRules().filter(function (rule) {
    var cond = rule.getBooleanCondition();
    if (!cond || cond.getCriteriaType() !== SpreadsheetApp.BooleanCriteria.TEXT_EQUAL_TO) return true;
    var onlyStatusCol = rule.getRanges().every(function (r) { return r.getColumn() === 8 && r.getNumColumns() === 1; });
    return !(onlyStatusCol && statusTexts.indexOf(String(cond.getCriteriaValues()[0])) !== -1);
  });
  var ours = LEAD_UI_.STATUS_STYLES.map(function (s) {
    return SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo(s.text)
      .setBackground(s.background)
      .setFontColor(s.font)
      .setBold(true)
      .setRanges([statusRange])
      .build();
  });
  sheet.setConditionalFormatRules(kept.concat(ours));

  // 8. Warning-only protection on the header row (prevents accidental renames; owner can still edit)
  var hasHeaderProtection = sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE).some(function (p) {
    return p.getDescription() === LEAD_UI_.HEADER_PROTECTION;
  });
  if (!hasHeaderProtection) header.protect().setDescription(LEAD_UI_.HEADER_PROTECTION).setWarningOnly(true);

  SpreadsheetApp.flush();

  // 9. Post-run integrity report (no personal data is logged)
  var dv = sheet.getRange(2, 8).getDataValidation();
  console.log(JSON.stringify({
    leadRowsBefore: Math.max(lastRowBefore - 1, 0),
    leadRowsAfter: Math.max(sheet.getLastRow() - 1, 0),
    headersUnchanged: sheet.getRange(1, 1, 1, cols).getDisplayValues()[0].join('|') === LEAD_UI_.HEADERS.join('|'),
    statusDropdownPresent: !!dv,
    filterRange: sheet.getFilter() ? sheet.getFilter().getRange().getA1Notation() : null,
    frozenRows: sheet.getFrozenRows()
  }));
}

/** Builds/refreshes the formula-driven "Lead Dashboard" tab. It never writes to "Engineering Leads". */
function buildLeadDashboard() {
  var C = LEAD_UI_.COLORS;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss.getSheetByName(LEAD_UI_.LEADS_SHEET)) throw new Error('Sheet "' + LEAD_UI_.LEADS_SHEET + '" not found.');

  var dash = ss.getSheetByName(LEAD_UI_.DASH_SHEET);
  if (dash) {
    if (dash.getRange('A1').getDisplayValue() !== LEAD_UI_.DASH_TITLE) {
      throw new Error('A different "' + LEAD_UI_.DASH_SHEET + '" tab already exists. Rename it first; nothing was changed.');
    }
    dash.getCharts().forEach(function (ch) { dash.removeChart(ch); });
    dash.clear(); // dashboard tab only: it holds formulas and labels, never lead data
  } else {
    dash = ss.insertSheet(LEAD_UI_.DASH_SHEET, ss.getSheets().length);
  }

  var L = "'" + LEAD_UI_.LEADS_SHEET + "'!";
  dash.setHiddenGridlines(true);
  dash.getRange('A:K').setFontColor(C.charcoal).setFontSize(10).setVerticalAlignment('middle');
  [150, 90, 24, 200, 90, 24, 130, 90, 24, 150, 90].forEach(function (w, i) { dash.setColumnWidth(i + 1, w); });

  // Title
  dash.getRange('A1:K1').merge().setValue(LEAD_UI_.DASH_TITLE)
    .setBackground(C.navy).setFontColor(C.white).setFontWeight('bold').setFontSize(16).setHorizontalAlignment('left');
  dash.setRowHeight(1, 46);
  dash.getRange('A1').setBorder(null, null, true, null, null, null, C.gold, SpreadsheetApp.BorderStyle.SOLID_THICK);
  dash.getRange('A2:K2').merge()
    .setValue('Live summary of the Engineering Leads tab. Updates automatically — please do not type in this tab.')
    .setFontColor(C.grey).setFontStyle('italic');

  // KPI cards (row 4 label, row 5 value)
  var kpis = [
    ['A4:B4', 'A5:B5', 'TOTAL LEADS', '=COUNTA(' + L + 'A2:A)'],
    ['D4:E4', 'D5:E5', 'NEW', '=COUNTIF(' + L + 'H2:H,"New")'],
    ['G4:H4', 'G5:H5', 'CONTACTED', '=COUNTIF(' + L + 'H2:H,"Contacted")'],
    ['J4:K4', 'J5:K5', 'CLOSED', '=COUNTIF(' + L + 'H2:H,"Closed")']
  ];
  kpis.forEach(function (k, idx) {
    dash.getRange(k[0]).merge().setValue(k[2])
      .setBackground(idx === 0 ? C.navy : C.charcoal).setFontColor(C.gold).setFontWeight('bold').setFontSize(9).setHorizontalAlignment('left');
    dash.getRange(k[1]).merge().setFormula(k[3])
      .setBackground(idx === 0 ? C.navy : C.charcoal).setFontColor(C.white).setFontWeight('bold').setFontSize(24)
      .setHorizontalAlignment('left').setNumberFormat('0');
  });
  dash.setRowHeights(5, 1, 44);

  // Summary tables (row 8 headings, row 9 table headers)
  function sectionTitle(a1, text) {
    dash.getRange(a1).merge().setValue(text).setFontWeight('bold').setFontSize(11).setFontColor(C.navy)
      .setBorder(null, null, true, null, null, null, C.gold, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  }
  function tableHeader(a1, values) {
    dash.getRange(a1).setValues([values]).setBackground(C.navy).setFontColor(C.white).setFontWeight('bold');
  }

  sectionTitle('A8:B8', 'Leads by Status');
  tableHeader('A9:B9', ['Status', 'Leads']);
  var statusRows = LEAD_UI_.STATUS_STYLES.map(function (s) { return [s.text, '=COUNTIF(' + L + 'H2:H,"' + s.text + '")']; });
  dash.getRange(10, 1, statusRows.length, 2).setValues(statusRows);

  sectionTitle('D8:E8', 'Leads by Project Type');
  tableHeader('D9:E9', ['Project Type', 'Leads']);
  var typeRows = LEAD_UI_.PROJECT_TYPES.map(function (t, i) { return [t, '=COUNTIF(' + L + 'E2:E,D' + (10 + i) + ')']; });
  dash.getRange(10, 4, typeRows.length, 2).setValues(typeRows);

  sectionTitle('G8:H8', 'Monthly Lead Submissions');
  tableHeader('G9:H9', ['Month', 'Leads']);
  dash.getRange('G10').setFormula(
    '=IFERROR(QUERY(ARRAYFORMULA(IF(' + L + 'B2:B="",,DATE(YEAR(' + L + 'B2:B),MONTH(' + L + 'B2:B),1))),' +
    '"select Col1, count(Col1) where Col1 is not null group by Col1 order by Col1 label count(Col1) \'\'",0),"")'
  );
  dash.getRange('G10:G45').setNumberFormat('mmm yyyy').setHorizontalAlignment('left');
  dash.getRange('B10:B12').setNumberFormat('0');
  dash.getRange('E10:E16').setNumberFormat('0');
  dash.getRange('H10:H45').setNumberFormat('0');
  [dash.getRange('A10:B12'), dash.getRange('D10:E16')].forEach(function (r) {
    r.setBorder(null, null, true, null, null, true, '#E3E3DC', SpreadsheetApp.BorderStyle.SOLID);
  });

  // Charts (placed below the tables)
  dash.insertChart(dash.newChart().setChartType(Charts.ChartType.PIE)
    .addRange(dash.getRange('A9:B12')).setPosition(19, 1, 0, 0)
    .setOption('title', 'Leads by Status').setOption('pieHole', 0.5)
    .setOption('colors', [C.gold, '#5B7FA6', '#4E8F63'])
    .setOption('legend', { position: 'right' }).setOption('width', 420).setOption('height', 260).build());
  dash.insertChart(dash.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(dash.getRange('D9:E16')).setPosition(19, 5, 40, 0)
    .setOption('title', 'Leads by Project Type').setOption('colors', [C.navy])
    .setOption('legend', { position: 'none' }).setOption('width', 460).setOption('height', 260).build());
  dash.insertChart(dash.newChart().setChartType(Charts.ChartType.COLUMN)
    .addRange(dash.getRange('G9:H45')).setPosition(34, 1, 0, 0)
    .setOption('title', 'Monthly Lead Submissions').setOption('colors', [C.gold])
    .setOption('legend', { position: 'none' }).setOption('width', 900).setOption('height', 280).build());

  dash.setFrozenRows(2);
  var hasProtection = dash.getProtections(SpreadsheetApp.ProtectionType.SHEET).length > 0;
  if (!hasProtection) dash.protect().setDescription('Lead Dashboard (formulas, warning only)').setWarningOnly(true);
  SpreadsheetApp.flush();
}
