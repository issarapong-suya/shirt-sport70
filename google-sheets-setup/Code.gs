/**
 * ============================================================================
 * MAE THA TEAM LAMPANG (โรงพยาบาลแม่ทะ) — ระบบสำรวจไซส์เสื้อกีฬาเจ้าหน้าที่
 * Google Apps Script Backend API
 * ============================================================================
 * วิธีติดตั้งแบบย่อ:
 * 1. นำเข้าไฟล์ staff_170_for_sheets.xlsx ขึ้น Google Sheets (ตั้งชื่อแท็บแรกเป็น "Staff")
 * 2. เปิดเมนู ส่วนขยาย (Extensions) -> Apps Script
 * 3. วางโค้ดนี้ทั้งหมดแทนโค้ดเดิม แล้วกด Save
 * 4. เลือกฟังก์ชัน "setupSheets" ด้านบน แล้วกด Run (อนุญาตสิทธิ์ครั้งแรก)
 *    -> ระบบจะสร้างแท็บ Config, Summary (สูตรสรุปอัตโนมัติ), และ Logs ให้อัตโนมัติ
 * 5. กดปุ่ม "ทำให้ใช้งานได้ (Deploy)" -> "การทำให้ใช้งานได้รายการใหม่ (New deployment)"
 *    - ประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในชื่อ: ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน (Anyone)
 * 6. คัดลอก Web App URL ไปวางในไฟล์ js/config.js ของเว็บแอป
 * ============================================================================
 */

var SHEET_STAFF = 'Staff';
var SHEET_CONFIG = 'Config';
var SHEET_SUMMARY = 'Summary';
var SHEET_LOGS = 'Logs';

var VALID_SIZES = ['SS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'];

// ดัชนีคอลัมน์ในชีต Staff (เริ่มที่ 0, รองรับไฟล์ staff_170_for_sheets.xlsx เดิมได้ทันที)
var COL = {
  ID: 0,             // A: ลำดับ
  PREFIX: 1,         // B: คำนำหน้า
  FIRST_NAME: 2,     // C: ชื่อ
  LAST_NAME: 3,      // D: นามสกุล
  GENDER: 4,         // E: เพศ
  EMAIL: 5,          // F: อีเมล (ไม่ส่งออกสาธารณะเพื่อ PDPA)
  STATUS: 6,         // G: สถานะปัจจุบัน
  POSITION: 7,       // H: ตำแหน่ง
  LEVEL: 8,          // I: ระดับ
  DEPARTMENT: 9,     // J: หน่วยงาน
  DIVISION: 10,      // K: ฝ่าย/แผนก
  MISSION_GROUP: 11, // L: กลุ่มภารกิจ
  GOV_GROUP: 12,     // M: กลุ่มข้าราชการ
  STAFF_TYPE: 13,    // N: ประเภทบุคลากร
  SIZE: 14,          // O: ไซส์เสื้อ
  PHONE: 15,         // P: เบอร์โทร (ไม่ใช้งานฝั่งฟอร์มสาธารณะ)
  NOTE: 16,          // Q: หมายเหตุ (สำหรับแอดมิน)
  RESERVED: 17,      // R: คอลัมน์สำรอง
  UPDATED_AT: 18,    // S: วันที่บันทึก/แก้ไขล่าสุด
  EDIT_COUNT: 19,    // T: จำนวนครั้งที่แก้ไข
  UPDATED_BY: 20     // U: ผู้บันทึกล่าสุด
};

/**
 * เรียกใช้ฟังก์ชันนี้ 1 ครั้งหลังนำเข้าไฟล์ staff_170_for_sheets.xlsx
 * เพื่อสร้างชีต Config, Summary และ Logs พร้อมตั้งค่าเริ่มต้นอัตโนมัติ
 */
function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  // บังคับตั้งค่าเขตเวลาของ Google Sheets เป็นเวลาประเทศไทย (GMT+7)
  ss.setSpreadsheetTimeZone('Asia/Bangkok');

  // 1. ตรวจสอบหรือเปลี่ยนชื่อชีตแรกเป็น Staff
  var staffSheet = ss.getSheetByName(SHEET_STAFF);
  if (!staffSheet) {
    staffSheet = ss.getSheets()[0];
    staffSheet.setName(SHEET_STAFF);
  }
  staffSheet.setFrozenRows(1);
  // ตั้งคอลัมน์ S (วันที่บันทึก/แก้ไขล่าสุด) เป็นข้อความธรรมดาเพื่อไม่ให้ Sheets แปลงเขตเวลาผิด
  staffSheet.getRange('S:S').setNumberFormat('@');

  var extraHeaders = [
    'ไซส์เสื้อ',
    'เบอร์โทร',
    'หมายเหตุ',
    'สำรอง',
    'วันที่บันทึก/แก้ไขล่าสุด',
    'จำนวนครั้งที่แก้ไข',
    'ผู้บันทึกล่าสุด'
  ];
  var headerRange = staffSheet.getRange(1, 15, 1, 7);
  var currentHeaders = headerRange.getValues()[0];
  if (!currentHeaders[0]) {
    headerRange.setValues([extraHeaders]);
    headerRange.setBackground('#15803D').setFontColor('#FFFFFF').setFontWeight('bold');
  }
  // ซ่อนคอลัมน์ P และ R ที่ไม่ได้ใช้ในฟอร์มสาธารณะ
  staffSheet.hideColumns(16);
  staffSheet.hideColumns(18);

  // 2. สร้างชีต Config
  var configSheet = ss.getSheetByName(SHEET_CONFIG);
  if (!configSheet) {
    configSheet = ss.insertSheet(SHEET_CONFIG);
    var configRows = [
      ['Key', 'Value', 'คำอธิบาย'],
      ['FORM_OPEN', 'TRUE', 'TRUE = เปิดรับแบบสำรวจ, FALSE = ปิดรับชั่วคราว'],
      ['AUTO_CLOSE_AT', '2026-12-18 23:59:59', 'วัน-เวลาปิดรับอัตโนมัติ (เวลาไทย GMT+7 รูปแบบ YYYY-MM-DD HH:mm:ss, เว้นว่างหากไม่กำหนด)'],
      ['ALLOW_SELF_EDIT', 'TRUE', 'TRUE = อนุญาตให้เจ้าหน้าที่กลับมาแก้ไขไซส์ได้'],
      ['ADMIN_PASSWORD', 'maetha2026', 'รหัสผ่านแอดมิน (แนะนำให้เปลี่ยนเป็นรหัสของคุณเอง)'],
      ['SURVEY_TITLE', 'สำรวจไซส์เสื้อกีฬา MAE THA TEAM LAMPANG', 'ชื่อหัวข้อแบบสำรวจ'],
      ['SURVEY_SUBTITLE', 'โรงพยาบาลแม่ทะ จ.ลำปาง — HEALTH SPORTS DAY', 'คำอธิบายรอง'],
      ['DEADLINE_TEXT', 'กรุณาตรวจสอบตารางไซส์ให้รอบคอบ สามารถกลับมาแก้ไขได้ก่อนปิดรับ', 'ข้อความแจ้งเตือน/กำหนดส่ง'],
      ['CLOSED_MESSAGE', 'ขณะนี้ปิดรับการสำรวจไซส์เสื้อแล้ว หากต้องการแก้ไขกรุณาติดต่อผู้ดูแลระบบ', 'ข้อความเมื่อปิดรับฟอร์ม']
    ];
    configSheet.getRange(1, 1, configRows.length, 3).setValues(configRows);
    configSheet.getRange(1, 1, 1, 3).setBackground('#1E293B').setFontColor('#FFFFFF').setFontWeight('bold');
    configSheet.autoResizeColumns(1, 3);
    configSheet.setFrozenRows(1);
  }

  // 3. สร้างชีต Summary (ใช้สูตรคำนวณสดใน Google Sheets)
  var summarySheet = ss.getSheetByName(SHEET_SUMMARY);
  if (!summarySheet) {
    summarySheet = ss.insertSheet(SHEET_SUMMARY);
    var summaryRows = [
      ['สรุปยอดเสื้อกีฬา MAE THA TEAM LAMPANG (รพ.แม่ทะ)', '', '', ''],
      ['ไซส์เสื้อ', 'รอบอก (นิ้ว)', 'ความยาว (นิ้ว)', 'จำนวน (ตัว)'],
      ['SS', 36, 26, '=COUNTIF(Staff!O2:O, "SS")'],
      ['S', 38, 27, '=COUNTIF(Staff!O2:O, "S")'],
      ['M', 40, 28, '=COUNTIF(Staff!O2:O, "M")'],
      ['L', 42, 29, '=COUNTIF(Staff!O2:O, "L")'],
      ['XL', 44, 30, '=COUNTIF(Staff!O2:O, "XL")'],
      ['2XL', 46, 31, '=COUNTIF(Staff!O2:O, "2XL")'],
      ['3XL', 48, 32, '=COUNTIF(Staff!O2:O, "3XL")'],
      ['4XL', 50, 33, '=COUNTIF(Staff!O2:O, "4XL")'],
      ['รวมผู้ส่งข้อมูลแล้ว', '', '', '=SUM(D3:D10)'],
      ['จำนวนเจ้าหน้าที่ทั้งหมด', '', '', '=COUNTA(Staff!C2:C)'],
      ['ยังไม่ส่งข้อมูล', '', '', '=D12-D11'],
      ['ความคืบหน้า (%)', '', '', '=IF(D12>0, D11/D12, 0)']
    ];
    summarySheet.getRange(1, 1, summaryRows.length, 4).setValues(summaryRows);
    summarySheet.getRange('A1:D1').merge().setBackground('#15803D').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(13);
    summarySheet.getRange('A2:D2').setBackground('#D1FAE5').setFontWeight('bold');
    summarySheet.getRange('A11:D14').setFontWeight('bold');
    summarySheet.getRange('D14').setNumberFormat('0.0%');
    summarySheet.autoResizeColumns(1, 4);
  }

  // 4. สร้างชีต Logs
  var logsSheet = ss.getSheetByName(SHEET_LOGS);
  if (!logsSheet) {
    logsSheet = ss.insertSheet(SHEET_LOGS);
    var logHeaders = [['วันเวลา', 'การกระทำ', 'ลำดับ', 'ชื่อ-นามสกุล', 'ไซส์เดิม', 'ไซส์ใหม่', 'ผู้ดำเนินการ', 'หมายเหตุ']];
    logsSheet.getRange(1, 1, 1, 8).setValues(logHeaders);
    logsSheet.getRange(1, 1, 1, 8).setBackground('#334155').setFontColor('#FFFFFF').setFontWeight('bold');
    logsSheet.getRange('A:A').setNumberFormat('@');
    logsSheet.setFrozenRows(1);
    logsSheet.autoResizeColumns(1, 8);
  }

  Logger.log('setupSheets() เสร็จสมบูรณ์ พร้อม Deploy เป็น Web App ได้ทันที');
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('ระบบสำรวจไซส์เสื้อ MAE THA')
    .addItem('ตั้งค่าชีตเริ่มต้น (Setup Sheets)', 'setupSheets')
    .addToUi();
}

/* ============================================================================
 * HTTP HANDLERS (GET / POST)
 * ============================================================================ */

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'init';
    if (action === 'init' || action === 'status') {
      return jsonResponse(handleInit());
    }
    if (action === 'ping') {
      return jsonResponse({ ok: true, message: 'pong', serverTime: formatNow() });
    }
    return jsonResponse({ ok: false, error: 'Unknown GET action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = body.action || '';

    switch (action) {
      case 'submit':
        return jsonResponse(handleSubmit(body));
      case 'adminLogin':
        return jsonResponse(handleAdminLogin(body));
      case 'adminUpdateStaff':
        return jsonResponse(handleAdminUpdateStaff(body));
      case 'adminUpdateConfig':
        return jsonResponse(handleAdminUpdateConfig(body));
      case 'adminExport':
        return jsonResponse(handleAdminExport(body));
      default:
        return jsonResponse({ ok: false, error: 'Unknown POST action: ' + action });
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================================================================
 * CORE HANDLERS
 * ============================================================================ */

function handleInit() {
  var cfg = getConfigMap();
  var rows = getAllStaffRows();
  return {
    ok: true,
    config: getPublicConfig(cfg),
    staff: rows.map(sanitizePublicRow),
    stats: buildStats(rows),
    serverTime: formatNow()
  };
}

function handleSubmit(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var cfg = getConfigMap();
    if (!isEffectivelyOpen(cfg)) {
      var autoClosed = isAutoClosed(cfg);
      return {
        ok: false,
        code: 'FORM_CLOSED',
        error: autoClosed
          ? 'หมดเวลาการสำรวจแล้ว ระบบปิดรับอัตโนมัติตามกำหนด (' + cfg.AUTO_CLOSE_AT + ' น.)'
          : (cfg.CLOSED_MESSAGE || 'ขณะนี้ปิดรับการสำรวจไซส์เสื้อแล้ว')
      };
    }

    var staffId = Number(body.staffId);
    var size = String(body.size || '').trim().toUpperCase();

    if (!staffId || isNaN(staffId)) {
      return { ok: false, error: 'กรุณาเลือกรายชื่อเจ้าหน้าที่' };
    }
    if (VALID_SIZES.indexOf(size) === -1) {
      return { ok: false, error: 'กรุณาเลือกไซส์เสื้อที่ถูกต้อง (SS - 4XL)' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_STAFF);
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return { ok: false, error: 'ไม่พบข้อมูลรายชื่อเจ้าหน้าที่ในระบบ' };
    }

    var data = sheet.getRange(2, 1, lastRow - 1, 21).getValues();
    var rowIndex = -1;
    for (var i = 0; i < data.length; i++) {
      if (Number(data[i][COL.ID]) === staffId) {
        rowIndex = i;
        break;
      }
    }
    if (rowIndex === -1) {
      return { ok: false, error: 'ไม่พบรายชื่อเจ้าหน้าที่ลำดับที่ ' + staffId };
    }

    var row = data[rowIndex];
    var existingSize = String(row[COL.SIZE] || '').trim();
    var isEdit = existingSize !== '';

    if (isEdit && !toBool(cfg.ALLOW_SELF_EDIT, true)) {
      return { ok: false, code: 'EDIT_DISABLED', error: 'ระบบปิดการแก้ไขด้วยตนเองแล้ว กรุณาติดต่อผู้ดูแลระบบ' };
    }

    var nowStr = formatNow();
    var editCount = (Number(row[COL.EDIT_COUNT]) || 0) + 1;
    var existingPhone = String(row[COL.PHONE] || '');
    var existingNote = String(row[COL.NOTE] || '');

    var sheetRowNum = rowIndex + 2;
    // บังคับเก็บคอลัมน์วันที่ (S) เป็น Plain Text เพื่อไม่ให้ Google Sheets แปลง Timezone เพี้ยน
    sheet.getRange(sheetRowNum, 19).setNumberFormat('@');
    sheet.getRange(sheetRowNum, 15, 1, 7).setValues([[
      size,
      existingPhone,
      existingNote,
      '',
      nowStr,
      editCount,
      'Staff'
    ]]);

    row[COL.SIZE] = size;
    row[COL.UPDATED_AT] = nowStr;
    row[COL.EDIT_COUNT] = editCount;
    row[COL.UPDATED_BY] = 'Staff';

    var fullName = buildFullName(row);
    appendLog(isEdit ? 'STAFF_EDIT' : 'STAFF_SUBMIT', staffId, fullName, existingSize || '-', size, 'Staff', '');

    return {
      ok: true,
      isEdit: isEdit,
      message: isEdit
        ? 'อัปเดตไซส์เสื้อเป็น "' + size + '" เรียบร้อยแล้ว'
        : 'บันทึกไซส์เสื้อ "' + size + '" เรียบร้อยแล้ว',
      record: sanitizePublicRow(row),
      stats: buildStats(data),
      serverTime: nowStr
    };
  } finally {
    lock.releaseLock();
  }
}

function handleAdminLogin(body) {
  var cfg = getConfigMap();
  if (!verifyAdminPassword(body.password, cfg)) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง' };
  }

  var rows = getAllStaffRows();
  return {
    ok: true,
    config: getPublicConfig(cfg),
    staff: rows.map(sanitizeAdminRow),
    stats: buildStats(rows),
    logs: getRecentLogs(60),
    serverTime: formatNow()
  };
}

function handleAdminUpdateStaff(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var cfg = getConfigMap();
    if (!verifyAdminPassword(body.password, cfg)) {
      return { ok: false, code: 'UNAUTHORIZED', error: 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง' };
    }

    var staffId = Number(body.staffId);
    var size = String(body.size || '').trim().toUpperCase();
    var note = String(body.note || '').trim().substring(0, 250);
    var clearEntry = Boolean(body.clearEntry);

    if (!staffId || isNaN(staffId)) {
      return { ok: false, error: 'ไม่พบลำดับเจ้าหน้าที่' };
    }
    if (!clearEntry && size !== '' && VALID_SIZES.indexOf(size) === -1) {
      return { ok: false, error: 'ไซส์เสื้อไม่ถูกต้อง' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_STAFF);
    var lastRow = sheet.getLastRow();
    var data = sheet.getRange(2, 1, lastRow - 1, 21).getValues();

    var rowIndex = -1;
    for (var i = 0; i < data.length; i++) {
      if (Number(data[i][COL.ID]) === staffId) {
        rowIndex = i;
        break;
      }
    }
    if (rowIndex === -1) {
      return { ok: false, error: 'ไม่พบรายชื่อเจ้าหน้าที่ลำดับที่ ' + staffId };
    }

    var row = data[rowIndex];
    var oldSize = String(row[COL.SIZE] || '').trim();
    var nowStr = formatNow();
    var editCount = (Number(row[COL.EDIT_COUNT]) || 0) + 1;

    var newSize = clearEntry ? '' : size;
    var newNote = clearEntry ? '' : note;
    var newUpdatedAt = clearEntry ? '' : nowStr;
    var newEditCount = clearEntry ? 0 : editCount;
    var newUpdatedBy = clearEntry ? '' : 'Admin';

    sheet.getRange(rowIndex + 2, 19).setNumberFormat('@');
    sheet.getRange(rowIndex + 2, 15, 1, 7).setValues([[
      newSize,
      String(row[COL.PHONE] || ''),
      newNote,
      '',
      newUpdatedAt,
      newEditCount,
      newUpdatedBy
    ]]);

    row[COL.SIZE] = newSize;
    row[COL.NOTE] = newNote;
    row[COL.UPDATED_AT] = newUpdatedAt;
    row[COL.EDIT_COUNT] = newEditCount;
    row[COL.UPDATED_BY] = newUpdatedBy;

    var actionType = clearEntry ? 'ADMIN_CLEAR' : 'ADMIN_EDIT';
    appendLog(actionType, staffId, buildFullName(row), oldSize || '-', newSize || '-', 'Admin', newNote);

    return {
      ok: true,
      message: clearEntry
        ? 'ล้างข้อมูลการเลือกไซส์เรียบร้อยแล้ว'
        : 'อัปเดตข้อมูลเจ้าหน้าที่เรียบร้อยแล้ว',
      record: sanitizeAdminRow(row),
      stats: buildStats(data),
      logs: getRecentLogs(60)
    };
  } finally {
    lock.releaseLock();
  }
}

function handleAdminUpdateConfig(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var cfg = getConfigMap();
    if (!verifyAdminPassword(body.password, cfg)) {
      return { ok: false, code: 'UNAUTHORIZED', error: 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง' };
    }

    var updates = {};
    if (typeof body.formOpen === 'boolean') updates.FORM_OPEN = body.formOpen ? 'TRUE' : 'FALSE';
    if (typeof body.allowSelfEdit === 'boolean') updates.ALLOW_SELF_EDIT = body.allowSelfEdit ? 'TRUE' : 'FALSE';
    if (typeof body.autoCloseAt === 'string') updates.AUTO_CLOSE_AT = body.autoCloseAt.trim();
    if (typeof body.surveyTitle === 'string' && body.surveyTitle.trim()) updates.SURVEY_TITLE = body.surveyTitle.trim();
    if (typeof body.surveySubtitle === 'string') updates.SURVEY_SUBTITLE = body.surveySubtitle.trim();
    if (typeof body.deadlineText === 'string') updates.DEADLINE_TEXT = body.deadlineText.trim();
    if (typeof body.closedMessage === 'string') updates.CLOSED_MESSAGE = body.closedMessage.trim();
    if (typeof body.newAdminPassword === 'string' && body.newAdminPassword.trim().length >= 4) {
      updates.ADMIN_PASSWORD = body.newAdminPassword.trim();
    }

    saveConfigUpdates(updates);
    appendLog('ADMIN_CONFIG', '-', 'ผู้ดูแลระบบ', '-', '-', 'Admin', 'อัปเดตการตั้งค่าระบบ');

    var freshCfg = getConfigMap();
    return {
      ok: true,
      message: 'บันทึกการตั้งค่าระบบเรียบร้อยแล้ว',
      config: getPublicConfig(freshCfg),
      logs: getRecentLogs(60)
    };
  } finally {
    lock.releaseLock();
  }
}

function handleAdminExport(body) {
  var cfg = getConfigMap();
  if (!verifyAdminPassword(body.password, cfg)) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง' };
  }

  var rows = getAllStaffRows();
  return {
    ok: true,
    staff: rows.map(sanitizeAdminRow),
    stats: buildStats(rows),
    exportedAt: formatNow()
  };
}

/* ============================================================================
 * HELPER FUNCTIONS
 * ============================================================================ */

function getAllStaffRows() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_STAFF);
  if (!sheet) throw new Error('ไม่พบชีต "Staff" กรุณารัน setupSheets() ก่อน');
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, 21).getValues();
  return values.filter(function(r) {
    return String(r[COL.FIRST_NAME] || '').trim() !== '';
  });
}

function sanitizePublicRow(r) {
  var size = String(r[COL.SIZE] || '').trim();
  return {
    id: Number(r[COL.ID]),
    prefix: String(r[COL.PREFIX] || '').trim(),
    firstName: String(r[COL.FIRST_NAME] || '').trim(),
    lastName: String(r[COL.LAST_NAME] || '').trim(),
    gender: String(r[COL.GENDER] || '').trim(),
    position: String(r[COL.POSITION] || '').trim(),
    level: String(r[COL.LEVEL] || '').trim(),
    department: String(r[COL.DEPARTMENT] || '').trim(),
    division: String(r[COL.DIVISION] || '').trim(),
    missionGroup: String(r[COL.MISSION_GROUP] || '').trim(),
    staffType: String(r[COL.STAFF_TYPE] || '').trim(),
    size: size,
    hasResponded: size !== '',
    updatedAt: formatCellDate(r[COL.UPDATED_AT]),
    editCount: Number(r[COL.EDIT_COUNT]) || 0
  };
}

function sanitizeAdminRow(r) {
  var pub = sanitizePublicRow(r);
  pub.note = String(r[COL.NOTE] || '').trim();
  pub.govGroup = String(r[COL.GOV_GROUP] || '').trim();
  pub.updatedBy = String(r[COL.UPDATED_BY] || '').trim();
  return pub;
}

function buildStats(rows) {
  var bySize = {};
  VALID_SIZES.forEach(function(s) { bySize[s] = 0; });

  var deptMap = {};
  var groupMap = {};
  var responded = 0;

  rows.forEach(function(r) {
    var size = String(r[COL.SIZE] || '').trim().toUpperCase();
    var dept = String(r[COL.DEPARTMENT] || 'ไม่ระบุ').trim();
    var group = String(r[COL.MISSION_GROUP] || 'ไม่ระบุ').trim();

    if (!deptMap[dept]) deptMap[dept] = { name: dept, total: 0, responded: 0, pending: 0 };
    if (!groupMap[group]) groupMap[group] = { name: group, total: 0, responded: 0, pending: 0 };

    deptMap[dept].total++;
    groupMap[group].total++;

    if (size && bySize.hasOwnProperty(size)) {
      responded++;
      bySize[size]++;
      deptMap[dept].responded++;
      groupMap[group].responded++;
    } else {
      deptMap[dept].pending++;
      groupMap[group].pending++;
    }
  });

  var byDepartment = Object.keys(deptMap).sort().map(function(k) { return deptMap[k]; });
  var byMissionGroup = Object.keys(groupMap).sort().map(function(k) { return groupMap[k]; });

  return {
    total: rows.length,
    responded: responded,
    pending: rows.length - responded,
    percent: rows.length > 0 ? Math.round((responded / rows.length) * 1000) / 10 : 0,
    bySize: bySize,
    byDepartment: byDepartment,
    byMissionGroup: byMissionGroup
  };
}

function getConfigMap() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_CONFIG);
  var cfg = {
    FORM_OPEN: 'TRUE',
    AUTO_CLOSE_AT: '2026-12-18 23:59:59',
    ALLOW_SELF_EDIT: 'TRUE',
    ADMIN_PASSWORD: 'maetha2026',
    SURVEY_TITLE: 'สำรวจไซส์เสื้อกีฬา MAE THA TEAM LAMPANG',
    SURVEY_SUBTITLE: 'โรงพยาบาลแม่ทะ จ.ลำปาง — HEALTH SPORTS DAY',
    DEADLINE_TEXT: 'กรุณาตรวจสอบตารางไซส์ให้รอบคอบ สามารถกลับมาแก้ไขได้ก่อนปิดรับ',
    CLOSED_MESSAGE: 'ขณะนี้ปิดรับการสำรวจไซส์เสื้อแล้ว หากต้องการแก้ไขกรุณาติดต่อผู้ดูแลระบบ'
  };
  if (!sheet) return cfg;

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return cfg;
  var values = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  values.forEach(function(r) {
    var k = String(r[0] || '').trim();
    if (!k) return;
    if (k === 'AUTO_CLOSE_AT' && Object.prototype.toString.call(r[1]) === '[object Date]') {
      cfg[k] = formatCellDate(r[1]);
    } else {
      cfg[k] = String(r[1] === undefined || r[1] === null ? '' : r[1]).trim();
    }
  });
  return cfg;
}

function parseAutoCloseMs(str) {
  var s = String(str || '').trim();
  if (!s) return null;
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  var iso = m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + (m[6] || '59') + '+07:00';
  var ms = Date.parse(iso);
  return isNaN(ms) ? null : ms;
}

function isAutoClosed(cfg) {
  var closeMs = parseAutoCloseMs(cfg.AUTO_CLOSE_AT);
  if (closeMs === null) return false;
  return new Date().getTime() > closeMs;
}

function isEffectivelyOpen(cfg) {
  return toBool(cfg.FORM_OPEN, true) && !isAutoClosed(cfg);
}

function getPublicConfig(cfg) {
  var manualOpen = toBool(cfg.FORM_OPEN, true);
  var autoClosed = isAutoClosed(cfg);
  return {
    formOpen: manualOpen && !autoClosed,
    manualFormOpen: manualOpen,
    autoCloseAt: cfg.AUTO_CLOSE_AT || '',
    isAutoClosed: autoClosed,
    allowSelfEdit: toBool(cfg.ALLOW_SELF_EDIT, true),
    surveyTitle: cfg.SURVEY_TITLE,
    surveySubtitle: cfg.SURVEY_SUBTITLE,
    deadlineText: cfg.DEADLINE_TEXT,
    closedMessage: cfg.CLOSED_MESSAGE
  };
}

function saveConfigUpdates(updates) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_CONFIG);
  if (!sheet) {
    setupSheets();
    sheet = ss.getSheetByName(SHEET_CONFIG);
  }
  var lastRow = sheet.getLastRow();
  var values = lastRow >= 2 ? sheet.getRange(2, 1, lastRow - 1, 2).getValues() : [];

  Object.keys(updates).forEach(function(key) {
    var found = false;
    for (var i = 0; i < values.length; i++) {
      if (String(values[i][0]).trim() === key) {
        var cell = sheet.getRange(i + 2, 2);
        if (key === 'AUTO_CLOSE_AT') cell.setNumberFormat('@');
        cell.setValue(updates[key]);
        found = true;
        break;
      }
    }
    if (!found) {
      var newRow = sheet.getLastRow() + 1;
      if (key === 'AUTO_CLOSE_AT') sheet.getRange(newRow, 2).setNumberFormat('@');
      sheet.getRange(newRow, 1, 1, 3).setValues([[key, updates[key], '']]);
    }
  });
}

function verifyAdminPassword(inputPassword, cfg) {
  var expected = String(cfg.ADMIN_PASSWORD || 'maetha2026').trim();
  return String(inputPassword || '').trim() === expected;
}

function buildFullName(r) {
  return String(r[COL.PREFIX] || '').trim() + String(r[COL.FIRST_NAME] || '').trim() + ' ' + String(r[COL.LAST_NAME] || '').trim();
}

function appendLog(action, staffId, fullName, oldSize, newSize, actor, note) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_LOGS);
    if (!sheet) return;
    var nextRow = sheet.getLastRow() + 1;
    sheet.getRange(nextRow, 1).setNumberFormat('@');
    sheet.getRange(nextRow, 1, 1, 8).setValues([[formatNow(), action, staffId, fullName, oldSize, newSize, actor, note || '']]);
  } catch (e) {
    // ignore log errors
  }
}

function getRecentLogs(limit) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_LOGS);
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var startRow = Math.max(2, lastRow - limit + 1);
  var values = sheet.getRange(startRow, 1, lastRow - startRow + 1, 8).getValues();
  return values.reverse().map(function(r) {
    return {
      timestamp: formatCellDate(r[0]),
      action: String(r[1] || ''),
      staffId: String(r[2] || ''),
      fullName: String(r[3] || ''),
      oldSize: String(r[4] || ''),
      newSize: String(r[5] || ''),
      actor: String(r[6] || ''),
      note: String(r[7] || '')
    };
  });
}

function toBool(val, defaultVal) {
  if (val === undefined || val === null || val === '') return defaultVal;
  return String(val).trim().toUpperCase() === 'TRUE';
}

function formatNow() {
  return Utilities.formatDate(new Date(), 'GMT+07:00', 'yyyy-MM-dd HH:mm:ss');
}

function formatCellDate(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    // หากเซลล์เดิมถูก Google Sheets แปลงเป็น Date ตาม Timezone ของชีต ให้ดึงค่าตาม Timezone ของชีตเดิมคืนมาเพื่อไม่ให้เพี้ยนซ้ำ
    var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'GMT+07:00';
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd HH:mm:ss');
  }
  return String(val);
}
