/**
 * ============================================================================
 * การตั้งค่าหลักของเว็บแอปสำรวจไซส์เสื้อ MAE THA TEAM LAMPANG (รพ.แม่ทะ)
 * ============================================================================
 * วิธีเชื่อมต่อ Google Sheets:
 * 1. นำโค้ดใน google-sheets-setup/Code.gs ไปวางใน Apps Script ของ Google Sheets
 * 2. กด Deploy -> Web app (Who has access: Anyone)
 * 3. คัดลอก URL ที่ได้ (ลงท้ายด้วย /exec) มาวางแทนค่าว่างใน API_URL ด้านล่างนี้
 *
 * ตัวอย่าง:
 * API_URL: "https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxx/exec"
 * ============================================================================
 */
window.APP_CONFIG = {
  // วาง Google Apps Script Web App URL ที่นี่ (หากเว้นว่าง ระบบจะทำงานในโหมดทดลองใช้ Demo Mode)
  API_URL: "https://script.google.com/macros/s/AKfycby-xCNnkaqfrRJEhyIQI6ykEm7cpgURCs4-zvvYeIJtgGIGC0hTCaJ9CwIK9MhrtqFCtQ/exec",

  // ข้อมูลตารางไซส์เสื้อตามภาพที่แนบ (หน่วย: นิ้ว)
  SIZES: [
    { code: "SS", chest: 36, length: 26, label: "SS" },
    { code: "S", chest: 38, length: 27, label: "S" },
    { code: "M", chest: 40, length: 28, label: "M" },
    { code: "L", chest: 42, length: 29, label: "L" },
    { code: "XL", chest: 44, length: 30, label: "XL" },
    { code: "2XL", chest: 46, length: 31, label: "2XL" },
    { code: "3XL", chest: 48, length: 32, label: "3XL" },
    { code: "4XL", chest: 50, length: 33, label: "4XL" }
  ],

  // ไฟล์รูปภาพ
  SHIRT_IMAGE: "assets/shirt-mockup.jpg",
  SIZE_CHART_IMAGE: "assets/size-chart.jpg",

  // ชื่อหน่วยงาน/ทีม (แสดงในส่วนหัวและไฟล์ Export)
  TEAM_NAME: "MAE THA TEAM LAMPANG",
  HOSPITAL_NAME: "โรงพยาบาลแม่ทะ จ.ลำปาง",
  EVENT_NAME: "HEALTH SPORTS DAY",

  // กำหนดวัน-เวลาปิดรับอัตโนมัติ (เวลาประเทศไทย GMT+07:00) — รูปแบบ YYYY-MM-DD HH:mm:ss
  // 18 ธันวาคม 2569 เวลา 23:59 น. (เปิดรับถึง 23:59:59 และปิดรับอัตโนมัติตั้งแต่ 00:00:00 ของวันที่ 19 ธ.ค. 2569)
  DEFAULT_AUTO_CLOSE_AT: "2026-12-18 23:59:59"
};
