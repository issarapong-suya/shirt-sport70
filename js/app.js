/**
 * ============================================================================
 * MAE THA TEAM LAMPANG (โรงพยาบาลแม่ทะ) — Shirt Size Survey Frontend App
 * 100% Cloud Static SPA (Vercel / GitHub Pages) + Google Sheets Apps Script API
 * ============================================================================
 */
(function () {
  'use strict';

  const CONFIG = window.APP_CONFIG || {};
  const SIZES = CONFIG.SIZES || [];
  const URL_PARAMS = new URLSearchParams(window.location.search);
  const API_URL = (URL_PARAMS.get('api') || CONFIG.API_URL || '').trim();
  const IS_DEMO = !API_URL;
  const DEMO_STORAGE_KEY = 'maetha_shirt_survey_demo_v2';

  // Inline SVG icons (Zero emojis)
  const SVG = {
    checkSm: '<svg class="icon icon-sm" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    alertLg: '<svg class="icon icon-xl icon-red" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
    arrowRight: '<svg class="icon" style="color:var(--slate-400);" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
    save: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
    closeSm: '<svg class="icon icon-sm" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
  };

  // Application State
  const state = {
    activeTab: 'survey',
    config: {
      formOpen: true,
      manualFormOpen: true,
      autoCloseAt: CONFIG.DEFAULT_AUTO_CLOSE_AT || '2026-12-18 23:59:59',
      allowSelfEdit: true,
      surveyTitle: 'สำรวจไซส์เสื้อกีฬา MAE THA TEAM LAMPANG',
      surveySubtitle: 'โรงพยาบาลแม่ทะ จ.ลำปาง — HEALTH SPORTS DAY',
      deadlineText: 'กรุณาตรวจสอบตารางไซส์ให้รอบคอบ สามารถกลับมาแก้ไขได้ก่อนปิดรับ',
      closedMessage: 'ขณะนี้ปิดรับการสำรวจไซส์เสื้อแล้ว หากต้องการแก้ไขกรุณาติดต่อผู้ดูแลระบบ'
    },
    staff: [],
    stats: null,
    selectedStaffId: null,
    selectedSize: '',
    // Dashboard filters
    dashGroupMode: 'dept', // 'dept' | 'mission'
    dashStatus: 'all',     // 'all' | 'pending' | 'done'
    dashSize: '',          // '' | 'SS'..'4XL'
    dashDept: '',
    dashMissionGroup: '',
    dashSearch: '',
    topSizeCode: '',
    // Admin state
    adminPassword: '',
    adminAuthenticated: false,
    adminStaff: [],
    adminLogs: [],
    adminStatus: 'all',
    adminDept: '',
    adminSearch: ''
  };

  /* ==========================================================================
     DEMO BACKEND (ใช้เฉพาะตอนยังไม่ใส่ API_URL)
     ========================================================================== */
  function loadDemoDB() {
    try {
      const saved = localStorage.getItem(DEMO_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) { /* ignore */ }
    const seed = {
      config: {
        formOpen: true,
        autoCloseAt: CONFIG.DEFAULT_AUTO_CLOSE_AT || '2026-12-18 23:59:59',
        allowSelfEdit: true,
        adminPassword: 'maetha2026',
        surveyTitle: 'สำรวจไซส์เสื้อกีฬา MAE THA TEAM LAMPANG',
        surveySubtitle: 'โรงพยาบาลแม่ทะ จ.ลำปาง — HEALTH SPORTS DAY',
        deadlineText: 'กรุณาตรวจสอบตารางไซส์ให้รอบคอบ สามารถกลับมาแก้ไขได้ก่อนปิดรับ',
        closedMessage: 'ขณะนี้ปิดรับการสำรวจไซส์เสื้อแล้ว หากต้องการแก้ไขกรุณาติดต่อผู้ดูแลระบบ'
      },
      staff: JSON.parse(JSON.stringify(window.DEMO_SEED_STAFF || [])),
      logs: [
        { timestamp: '2026-12-15 09:40:00', action: 'STAFF_SUBMIT', staffId: '9', fullName: 'นายอนุชา ใจมั่น', oldSize: '-', newSize: 'L', actor: 'Staff', note: '' },
        { timestamp: '2026-12-15 09:32:00', action: 'STAFF_SUBMIT', staffId: '6', fullName: 'นายกิตติพงษ์ วงศ์คำ', oldSize: '-', newSize: '2XL', actor: 'Staff', note: '' }
      ]
    };
    saveDemoDB(seed);
    return seed;
  }

  function saveDemoDB(db) {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
    } catch (e) { /* ignore */ }
  }

  function computeStats(rows) {
    const bySize = {};
    SIZES.forEach(s => { bySize[s.code] = 0; });
    const deptMap = {};
    const groupMap = {};
    let responded = 0;

    rows.forEach(r => {
      const dept = r.department || 'ไม่ระบุ';
      const group = r.missionGroup || 'ไม่ระบุ';
      if (!deptMap[dept]) deptMap[dept] = { name: dept, total: 0, responded: 0, pending: 0 };
      if (!groupMap[group]) groupMap[group] = { name: group, total: 0, responded: 0, pending: 0 };
      deptMap[dept].total++;
      groupMap[group].total++;
      if (r.size && bySize.hasOwnProperty(r.size)) {
        responded++;
        bySize[r.size]++;
        deptMap[dept].responded++;
        groupMap[group].responded++;
      } else {
        deptMap[dept].pending++;
        groupMap[group].pending++;
      }
    });

    return {
      total: rows.length,
      responded,
      pending: rows.length - responded,
      percent: rows.length ? Math.round((responded / rows.length) * 1000) / 10 : 0,
      bySize,
      byDepartment: Object.keys(deptMap).sort().map(k => deptMap[k]),
      byMissionGroup: Object.keys(groupMap).sort().map(k => groupMap[k])
    };
  }

  function formatNowLocal() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function demoApi(action, payload) {
    return new Promise(resolve => {
      setTimeout(() => {
        const db = loadDemoDB();
        const sanitizePub = r => ({
          id: r.id, prefix: r.prefix, firstName: r.firstName, lastName: r.lastName,
          gender: r.gender, position: r.position, level: r.level,
          department: r.department, division: r.division, missionGroup: r.missionGroup,
          staffType: r.staffType, size: r.size || '', hasResponded: Boolean(r.size),
          updatedAt: r.updatedAt || '', editCount: r.editCount || 0
        });
        const pubCfg = {
          formOpen: db.config.formOpen,
          manualFormOpen: db.config.formOpen,
          autoCloseAt: db.config.autoCloseAt !== undefined ? db.config.autoCloseAt : (CONFIG.DEFAULT_AUTO_CLOSE_AT || ''),
          allowSelfEdit: db.config.allowSelfEdit,
          surveyTitle: db.config.surveyTitle,
          surveySubtitle: db.config.surveySubtitle,
          deadlineText: db.config.deadlineText,
          closedMessage: db.config.closedMessage
        };

        if (action === 'init') {
          return resolve({ ok: true, config: pubCfg, staff: db.staff.map(sanitizePub), stats: computeStats(db.staff), serverTime: formatNowLocal() });
        }

        if (action === 'submit') {
          if (!db.config.formOpen) return resolve({ ok: false, error: db.config.closedMessage });
          const row = db.staff.find(s => Number(s.id) === Number(payload.staffId));
          if (!row) return resolve({ ok: false, error: 'ไม่พบรายชื่อเจ้าหน้าที่' });

          const isEdit = Boolean(row.size);
          if (isEdit && !db.config.allowSelfEdit) {
            return resolve({ ok: false, error: 'ระบบปิดการแก้ไขด้วยตนเองแล้ว กรุณาติดต่อผู้ดูแลระบบ' });
          }

          const oldSize = row.size || '-';
          row.size = payload.size;
          row.updatedAt = formatNowLocal();
          row.editCount = (row.editCount || 0) + 1;
          row.updatedBy = 'Staff';

          db.logs.unshift({
            timestamp: row.updatedAt,
            action: isEdit ? 'STAFF_EDIT' : 'STAFF_SUBMIT',
            staffId: String(row.id),
            fullName: `${row.prefix}${row.firstName} ${row.lastName}`,
            oldSize,
            newSize: row.size,
            actor: 'Staff',
            note: ''
          });
          saveDemoDB(db);
          return resolve({
            ok: true,
            isEdit,
            message: isEdit ? `อัปเดตไซส์เสื้อเป็น "${row.size}" เรียบร้อยแล้ว` : `บันทึกไซส์เสื้อ "${row.size}" เรียบร้อยแล้ว`,
            record: sanitizePub(row),
            stats: computeStats(db.staff),
            serverTime: row.updatedAt
          });
        }

        if (action === 'adminLogin') {
          if (String(payload.password || '') !== db.config.adminPassword) {
            return resolve({ ok: false, error: 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง' });
          }
          return resolve({
            ok: true,
            config: pubCfg,
            staff: db.staff.map(r => ({ ...sanitizePub(r), note: r.note || '', updatedBy: r.updatedBy || '' })),
            stats: computeStats(db.staff),
            logs: db.logs.slice(0, 60)
          });
        }

        if (action === 'adminUpdateStaff') {
          if (String(payload.password || '') !== db.config.adminPassword) return resolve({ ok: false, error: 'รหัสผ่านไม่ถูกต้อง' });
          const row = db.staff.find(s => Number(s.id) === Number(payload.staffId));
          if (!row) return resolve({ ok: false, error: 'ไม่พบรายชื่อ' });
          const oldSize = row.size || '-';
          const nowStr = formatNowLocal();
          if (payload.clearEntry) {
            row.size = ''; row.note = ''; row.updatedAt = ''; row.editCount = 0; row.updatedBy = '';
          } else {
            row.size = payload.size || '';
            row.note = payload.note || '';
            row.updatedAt = nowStr;
            row.editCount = (row.editCount || 0) + 1;
            row.updatedBy = 'Admin';
          }
          db.logs.unshift({
            timestamp: nowStr,
            action: payload.clearEntry ? 'ADMIN_CLEAR' : 'ADMIN_EDIT',
            staffId: String(row.id),
            fullName: `${row.prefix}${row.firstName} ${row.lastName}`,
            oldSize,
            newSize: row.size || '-',
            actor: 'Admin',
            note: row.note
          });
          saveDemoDB(db);
          return resolve({
            ok: true,
            message: payload.clearEntry ? 'ล้างข้อมูลเรียบร้อยแล้ว' : 'อัปเดตข้อมูลเจ้าหน้าที่เรียบร้อยแล้ว',
            record: { ...sanitizePub(row), note: row.note, updatedBy: row.updatedBy },
            stats: computeStats(db.staff),
            logs: db.logs.slice(0, 60)
          });
        }

        if (action === 'adminUpdateConfig') {
          if (String(payload.password || '') !== db.config.adminPassword) return resolve({ ok: false, error: 'รหัสผ่านไม่ถูกต้อง' });
          if (typeof payload.formOpen === 'boolean') db.config.formOpen = payload.formOpen;
          if (typeof payload.allowSelfEdit === 'boolean') db.config.allowSelfEdit = payload.allowSelfEdit;
          if (typeof payload.autoCloseAt === 'string') db.config.autoCloseAt = payload.autoCloseAt.trim();
          if (payload.surveyTitle) db.config.surveyTitle = payload.surveyTitle;
          if (typeof payload.deadlineText === 'string') db.config.deadlineText = payload.deadlineText;
          if (typeof payload.closedMessage === 'string') db.config.closedMessage = payload.closedMessage;
          if (payload.newAdminPassword && payload.newAdminPassword.length >= 4) db.config.adminPassword = payload.newAdminPassword;
          db.logs.unshift({ timestamp: formatNowLocal(), action: 'ADMIN_CONFIG', staffId: '-', fullName: 'ผู้ดูแลระบบ', oldSize: '-', newSize: '-', actor: 'Admin', note: 'อัปเดตการตั้งค่าระบบ' });
          saveDemoDB(db);
          return resolve({
            ok: true,
            message: 'บันทึกการตั้งค่าระบบเรียบร้อยแล้ว',
            config: {
              formOpen: db.config.formOpen,
              manualFormOpen: db.config.formOpen,
              autoCloseAt: db.config.autoCloseAt || '',
              allowSelfEdit: db.config.allowSelfEdit,
              surveyTitle: db.config.surveyTitle,
              surveySubtitle: db.config.surveySubtitle,
              deadlineText: db.config.deadlineText,
              closedMessage: db.config.closedMessage
            },
            logs: db.logs.slice(0, 60)
          });
        }

        if (action === 'adminExport') {
          if (String(payload.password || '') !== db.config.adminPassword) return resolve({ ok: false, error: 'รหัสผ่านไม่ถูกต้อง' });
          return resolve({
            ok: true,
            staff: db.staff.map(r => ({ ...sanitizePub(r), note: r.note || '', updatedBy: r.updatedBy || '' })),
            stats: computeStats(db.staff),
            exportedAt: formatNowLocal()
          });
        }

        resolve({ ok: false, error: 'Unknown action' });
      }, 200);
    });
  }

  /* ==========================================================================
     API CLIENT (Live Google Apps Script หรือ Demo Mode)
     ========================================================================== */
  async function apiGet(action) {
    if (IS_DEMO) return demoApi(action, {});
    const sep = API_URL.includes('?') ? '&' : '?';
    const res = await fetch(`${API_URL}${sep}action=${encodeURIComponent(action)}&t=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow'
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  }

  async function apiPost(action, payload) {
    if (IS_DEMO) return demoApi(action, payload);
    const res = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...payload })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  }

  /* ==========================================================================
     UTILITIES
     ========================================================================== */
  function $(id) { return document.getElementById(id); }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fullName(s) {
    return `${s.prefix || ''}${s.firstName || ''} ${s.lastName || ''}`.trim();
  }

  function formatThaiTimestamp(str) {
    if (!str) return '-';
    const s = String(str).trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (m) {
      const yearBE = Number(m[1]) + 543;
      return `${m[3]}/${m[2]}/${yearBE} ${m[4]}:${m[5]} น.`;
    }
    return s;
  }

  const THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  function parseAutoCloseMs(str) {
    const s = String(str || '').trim();
    if (!s) return null;
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (!m) return null;
    const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || '59'}+07:00`;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? null : ms;
  }

  function formatThaiDeadlineShort(str) {
    const m = String(str || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    if (!m) return str || '';
    const day = Number(m[3]);
    const month = THAI_MONTHS_SHORT[Number(m[2]) - 1] || m[2];
    const yearBE = Number(m[1]) + 543;
    return `${day} ${month} ${yearBE} เวลา ${m[4]}:${m[5]} น.`;
  }

  function isDeadlinePassed() {
    const ms = parseAutoCloseMs(state.config.autoCloseAt);
    return ms !== null && Date.now() > ms;
  }

  function isFormEffectivelyOpen() {
    const manualOpen = state.config.manualFormOpen !== undefined ? Boolean(state.config.manualFormOpen) : Boolean(state.config.formOpen);
    return manualOpen && !isDeadlinePassed();
  }

  function toDatetimeLocalValue(str) {
    const m = String(str || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}` : '';
  }

  function fromDatetimeLocalValue(val) {
    const m = String(val || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:59` : '';
  }

  let countdownInterval = null;
  let lastEffectiveOpen = null;

  function updateCountdownUI() {
    const box = $('countdown-box');
    const labelEl = $('countdown-label');
    const timerEl = $('countdown-timer');
    if (!box || !labelEl || !timerEl) return;

    const closeStr = state.config.autoCloseAt || '';
    const closeMs = parseAutoCloseMs(closeStr);
    if (closeMs === null) {
      box.style.display = 'none';
      return;
    }

    box.style.display = 'block';
    const prettyDate = formatThaiDeadlineShort(closeStr);
    const diff = closeMs - Date.now();

    if (diff <= 0) {
      box.classList.add('expired');
      labelEl.textContent = `ปิดรับอัตโนมัติแล้ว (${prettyDate})`;
      timerEl.textContent = 'หมดเวลาส่งแบบสำรวจ';
    } else {
      box.classList.remove('expired');
      labelEl.textContent = `ปิดรับอัตโนมัติ: ${prettyDate}`;
      const totalSec = Math.floor(diff / 1000);
      const days = Math.floor(totalSec / 86400);
      const hrs = Math.floor((totalSec % 86400) / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      const parts = [];
      if (days > 0) parts.push(`${days} วัน`);
      parts.push(`${String(hrs).padStart(2, '0')} ชม.`);
      parts.push(`${String(mins).padStart(2, '0')} นาที`);
      parts.push(`${String(secs).padStart(2, '0')} วินาที`);
      timerEl.textContent = `เหลือเวลาอีก ${parts.join(' ')}`;
    }

    const nowOpen = isFormEffectivelyOpen();
    if (lastEffectiveOpen !== null && lastEffectiveOpen !== nowOpen) {
      applyHeaderAndConfig();
      if (state.selectedStaffId) selectStaff(state.selectedStaffId, false);
    }
    lastEffectiveOpen = nowOpen;
  }

  function startCountdownLoop() {
    if (countdownInterval) clearInterval(countdownInterval);
    updateCountdownUI();
    countdownInterval = setInterval(updateCountdownUI, 1000);
  }

  let toastTimer = null;
  function showToast(msg, type = 'info') {
    const el = $('toast');
    el.textContent = msg;
    el.className = `toast show ${type === 'error' ? 'error' : type === 'success' ? 'success' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('show'); }, 3600);
  }

  function openModal(id) {
    const el = $(id);
    if (el) el.classList.add('open');
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.remove('open');
  }

  /* ==========================================================================
     INITIALIZATION & DATA LOAD
     ========================================================================== */
  async function loadInitialData(showToastOnDone = false) {
    const refreshBtn = $('btn-refresh');
    refreshBtn.classList.add('spinning');
    try {
      const data = await apiGet('init');
      if (!data.ok) throw new Error(data.error || 'ไม่สามารถโหลดข้อมูลได้');

      const incomingCfg = data.config || {};
      state.config = {
        ...state.config,
        ...incomingCfg,
        manualFormOpen: incomingCfg.manualFormOpen !== undefined ? Boolean(incomingCfg.manualFormOpen) : Boolean(incomingCfg.formOpen),
        autoCloseAt: incomingCfg.autoCloseAt !== undefined ? incomingCfg.autoCloseAt : (CONFIG.DEFAULT_AUTO_CLOSE_AT || '')
      };
      state.staff = data.staff || [];
      state.stats = data.stats || computeStats(state.staff);

      $('global-loading').style.display = 'none';
      applyHeaderAndConfig();
      startCountdownLoop();
      populateDepartmentDropdowns();
      renderSurveyStaffList();
      if (state.selectedStaffId) {
        selectStaff(state.selectedStaffId, false);
      }
      renderDashboard();
      switchTab(state.activeTab);

      if (showToastOnDone) showToast('อัปเดตข้อมูลล่าสุดเรียบร้อยแล้ว', 'success');
    } catch (err) {
      $('global-loading').innerHTML = `
        <div style="margin-bottom:8px;">${SVG.alertLg}</div>
        <div class="font-heading" style="font-weight:700; color:var(--red-600);">ไม่สามารถเชื่อมต่อฐานข้อมูล Google Sheets ได้</div>
        <div style="font-size:0.9rem; color:var(--slate-600); margin-top:6px;">${escapeHtml(err.message)}</div>
        <button type="button" class="btn btn-primary btn-sm" style="margin-top:14px;" onclick="location.reload()">ลองใหม่อีกครั้ง</button>
      `;
      showToast('เกิดข้อผิดพลาดในการโหลดข้อมูล: ' + err.message, 'error');
    } finally {
      refreshBtn.classList.remove('spinning');
    }
  }

  function applyHeaderAndConfig() {
    const c = state.config;
    $('header-title').textContent = c.surveyTitle || 'สำรวจไซส์เสื้อกีฬา MAE THA TEAM LAMPANG';
    $('header-subtitle').textContent = c.surveySubtitle || 'โรงพยาบาลแม่ทะ จ.ลำปาง — HEALTH SPORTS DAY';
    $('deadline-note').textContent = c.deadlineText || '';

    const pill = $('form-status-pill');
    const statusText = $('form-status-text');
    const closedAlert = $('closed-alert');
    const effectiveOpen = isFormEffectivelyOpen();
    lastEffectiveOpen = effectiveOpen;
    if (effectiveOpen) {
      pill.classList.remove('closed');
      statusText.textContent = 'กำลังเปิดรับแบบสำรวจ';
      closedAlert.style.display = 'none';
    } else {
      pill.classList.add('closed');
      statusText.textContent = 'ปิดรับแบบสำรวจแล้ว';
      const autoClosedMsg = isDeadlinePassed()
        ? `หมดเวลาการสำรวจแล้ว ระบบปิดรับอัตโนมัติตามกำหนด (${formatThaiDeadlineShort(c.autoCloseAt)})`
        : (c.closedMessage || 'ขณะนี้ปิดรับการสำรวจไซส์เสื้อแล้ว');
      $('closed-alert-text').textContent = autoClosedMsg;
      closedAlert.style.display = 'flex';
    }
    updateCountdownUI();

    const st = state.stats || { total: 0, responded: 0, pending: 0, percent: 0 };
    $('mini-progress-text').textContent = `${st.responded} / ${st.total} คน`;
    $('mini-progress-bar').style.width = `${st.percent}%`;
    $('mini-progress-pct').textContent = `${st.percent}%`;
    $('mini-pending-text').textContent = `รอส่งข้อมูล ${st.pending} คน`;
    $('staff-count-hint').textContent = `ทั้งหมด ${st.total} คน`;
  }

  function populateDepartmentDropdowns() {
    const depts = [...new Set(state.staff.map(s => s.department).filter(Boolean))].sort();
    const fillSelect = (id, currentVal) => {
      const sel = $(id);
      if (!sel) return;
      sel.innerHTML = `<option value="">ทุกหน่วยงาน (${depts.length})</option>` +
        depts.map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
      if (currentVal && depts.includes(currentVal)) sel.value = currentVal;
    };
    fillSelect('survey-dept-filter', $('survey-dept-filter').value);
    fillSelect('dash-dept-filter', state.dashDept);
    fillSelect('admin-dept-filter', state.adminDept);
  }

  /* ==========================================================================
     TAB NAVIGATION
     ========================================================================== */
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    if (tabName === 'dashboard') {
      renderDashboard();
    }
  }

  /* ==========================================================================
     TAB 1: SURVEY FORM (2 STEPS + CONFIRM EDIT ALERT)
     ========================================================================== */
  function buildSizeGrid() {
    const grid = $('size-grid');
    grid.innerHTML = SIZES.map(sz => `
      <div class="size-card" role="radio" aria-checked="false" tabindex="0" data-size="${escapeHtml(sz.code)}">
        <div class="size-code">${escapeHtml(sz.label)}</div>
        <div class="size-dims">อก ${sz.chest}" · ยาว ${sz.length}"</div>
      </div>
    `).join('');

    grid.querySelectorAll('.size-card').forEach(card => {
      const pick = () => setSelectedSize(card.dataset.size);
      card.addEventListener('click', pick);
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pick();
        }
      });
    });

    $('modal-size-table-body').innerHTML = SIZES.map(sz => `
      <tr>
        <td><strong style="color:var(--pink-700);">${escapeHtml(sz.label)}</strong></td>
        <td>${sz.chest} นิ้ว</td>
        <td>${sz.length} นิ้ว</td>
      </tr>
    `).join('');

    $('admin-edit-size').innerHTML = `<option value="">— ยังไม่เลือกไซส์ —</option>` +
      SIZES.map(sz => `<option value="${escapeHtml(sz.code)}">${escapeHtml(sz.label)} (อก ${sz.chest}" / ยาว ${sz.length}")</option>`).join('');

    const dashSizeEl = $('dash-size-filter');
    if (dashSizeEl) {
      dashSizeEl.innerHTML = `<option value="">ทุกไซส์</option>` +
        SIZES.map(sz => `<option value="${escapeHtml(sz.code)}">ไซส์ ${escapeHtml(sz.label)}</option>`).join('');
    }
  }

  function setSelectedSize(code) {
    state.selectedSize = code || '';
    document.querySelectorAll('#size-grid .size-card').forEach(card => {
      const isSel = card.dataset.size === state.selectedSize;
      card.classList.toggle('selected', isSel);
      card.setAttribute('aria-checked', String(isSel));
    });
  }

  function renderSurveyStaffList() {
    const dept = $('survey-dept-filter').value;
    const q = $('survey-search-input').value.trim().toLowerCase();
    const listEl = $('staff-results-list');

    const filtered = state.staff.filter(s => {
      if (dept && s.department !== dept) return false;
      if (!q) return true;
      const hay = `${s.id} ${s.prefix} ${s.firstName} ${s.lastName} ${s.position} ${s.department} ${s.missionGroup}`.toLowerCase();
      return hay.includes(q);
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="padding:24px; text-align:center; color:var(--slate-400);">ไม่พบรายชื่อที่ตรงกับคำค้นหา</div>`;
      return;
    }

    listEl.innerHTML = filtered.slice(0, 175).map(s => {
      const isSelected = Number(state.selectedStaffId) === Number(s.id);
      const badge = s.hasResponded
        ? `<span class="badge badge-done">${SVG.checkSm} ไซส์ ${escapeHtml(s.size)}</span>`
        : `<span class="badge badge-pending">ยังไม่เลือก</span>`;
      return `
        <div class="staff-option ${isSelected ? 'selected' : ''}" role="option" aria-selected="${isSelected}" data-id="${s.id}">
          <div>
            <div class="staff-option-name">${escapeHtml(s.id)}. ${escapeHtml(fullName(s))}</div>
            <div class="staff-option-meta">${escapeHtml(s.position)} · ${escapeHtml(s.department)}</div>
          </div>
          ${badge}
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('.staff-option').forEach(el => {
      el.addEventListener('click', () => selectStaff(Number(el.dataset.id), true));
    });
  }

  function selectStaff(staffId, scrollToForm = true) {
    const person = state.staff.find(s => Number(s.id) === Number(staffId));
    if (!person) return;

    state.selectedStaffId = person.id;
    $('staff-results-list').style.display = 'none';
    $('selected-profile-wrap').style.display = 'block';
    $('sel-fullname').textContent = `${person.id}. ${fullName(person)}`;
    $('sel-meta').textContent = `${person.position}${person.level && person.level !== 'ไม่มีระดับงาน' ? ' (' + person.level + ')' : ''} · ${person.department} · ${person.missionGroup}`;

    const existingBanner = $('existing-status-banner');
    const submitBtn = $('btn-submit-survey');
    const submitText = $('btn-submit-text');

    if (person.hasResponded) {
      existingBanner.style.display = 'flex';
      $('existing-size-label').textContent = person.size;
      $('existing-updated-label').textContent = person.updatedAt ? `(อัปเดต: ${formatThaiTimestamp(person.updatedAt)})` : '';
      setSelectedSize(person.size);
      submitText.textContent = 'บันทึกการแก้ไขไซส์เสื้อ';
    } else {
      existingBanner.style.display = 'none';
      setSelectedSize('');
      submitText.textContent = 'ยืนยันการเลือกไซส์เสื้อ';
    }

    const effectiveOpen = isFormEffectivelyOpen();
    const canSubmit = effectiveOpen && (!person.hasResponded || state.config.allowSelfEdit);
    submitBtn.disabled = !canSubmit;
    if (!effectiveOpen) {
      submitText.textContent = 'ปิดรับแบบสำรวจแล้ว';
    } else if (person.hasResponded && !state.config.allowSelfEdit) {
      submitText.textContent = 'ปิดการแก้ไขด้วยตนเองแล้ว (ติดต่อแอดมิน)';
    }

    const formEl = $('survey-form');
    formEl.style.display = 'block';
    if (scrollToForm) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function resetStaffSelection() {
    state.selectedStaffId = null;
    state.selectedSize = '';
    $('selected-profile-wrap').style.display = 'none';
    $('survey-form').style.display = 'none';
    $('staff-results-list').style.display = 'block';
    renderSurveyStaffList();
    $('survey-search-input').focus();
  }

  function handleSurveySubmit(e) {
    e.preventDefault();
    if (!isFormEffectivelyOpen()) {
      applyHeaderAndConfig();
      showToast('หมดเวลาการสำรวจแล้ว ระบบปิดรับอัตโนมัติ', 'error');
      return;
    }
    if (!state.selectedStaffId) {
      showToast('กรุณาเลือกรายชื่อของท่านก่อน', 'error');
      return;
    }
    if (!state.selectedSize) {
      showToast('กรุณาเลือกไซส์เสื้อ (SS – 4XL)', 'error');
      return;
    }

    const person = state.staff.find(s => Number(s.id) === Number(state.selectedStaffId));
    if (!person) return;

    // หากเคยส่งข้อมูลแล้ว ให้แสดง Alert ถามยืนยันก่อนบันทึกการแก้ไข
    if (person.hasResponded) {
      const sameSize = person.size === state.selectedSize;
      $('confirm-edit-title').textContent = 'ยืนยันการแก้ไขไซส์เสื้อ?';
      $('confirm-edit-desc').innerHTML = sameSize
        ? `รายชื่อ <strong>${escapeHtml(fullName(person))}</strong> เลือกไซส์ <strong>${escapeHtml(state.selectedSize)}</strong> เหมือนเดิม ต้องการยืนยันการบันทึกหรือไม่?`
        : `ท่านต้องการเปลี่ยนไซส์เสื้อของ <strong>${escapeHtml(fullName(person))}</strong> ใช่หรือไม่?`;
      $('confirm-edit-diff').innerHTML = sameSize
        ? `<span class="size-diff-new">ไซส์ ${escapeHtml(state.selectedSize)}</span>`
        : `<span class="size-diff-old">${escapeHtml(person.size)}</span> ${SVG.arrowRight} <span class="size-diff-new">${escapeHtml(state.selectedSize)}</span>`;
      openModal('modal-confirm-edit');
      return;
    }

    // ส่งครั้งแรก บันทึกทันที
    executeSurveySubmit();
  }

  async function executeSurveySubmit() {
    closeModal('modal-confirm-edit');
    if (!isFormEffectivelyOpen()) {
      applyHeaderAndConfig();
      showToast('หมดเวลาการสำรวจแล้ว ระบบปิดรับอัตโนมัติ', 'error');
      return;
    }

    const btn = $('btn-submit-survey');
    const prevText = $('btn-submit-text').textContent;
    btn.disabled = true;
    $('btn-submit-text').textContent = 'กำลังบันทึกข้อมูลขึ้น Cloud...';

    try {
      const res = await apiPost('submit', {
        staffId: state.selectedStaffId,
        size: state.selectedSize
      });

      if (!res.ok) {
        showToast(res.error || 'บันทึกไม่สำเร็จ', 'error');
        btn.disabled = false;
        $('btn-submit-text').textContent = prevText;
        return;
      }

      const idx = state.staff.findIndex(s => Number(s.id) === Number(res.record.id));
      if (idx !== -1) state.staff[idx] = res.record;
      state.stats = res.stats || computeStats(state.staff);

      applyHeaderAndConfig();
      renderDashboard();
      selectStaff(res.record.id, false);

      const szObj = SIZES.find(z => z.code === res.record.size);
      $('success-title').textContent = res.isEdit ? 'อัปเดตไซส์เสื้อเรียบร้อยแล้ว!' : 'บันทึกไซส์เสื้อเรียบร้อยแล้ว!';
      $('receipt-summary').innerHTML = `
        <div class="receipt-row"><span>ชื่อ - นามสกุล</span><strong>${escapeHtml(fullName(res.record))}</strong></div>
        <div class="receipt-row"><span>หน่วยงาน</span><strong>${escapeHtml(res.record.department)}</strong></div>
        <div class="receipt-row"><span>ไซส์เสื้อที่เลือก</span><strong style="color:var(--pink-600); font-size:1.15rem;">${escapeHtml(res.record.size)} ${szObj ? `(อก ${szObj.chest}" / ยาว ${szObj.length}")` : ''}</strong></div>
        <div class="receipt-row"><span>เวลาบันทึก</span><strong>${escapeHtml(formatThaiTimestamp(res.record.updatedAt || res.serverTime))}</strong></div>
      `;
      openModal('modal-success');
      showToast(res.message || 'บันทึกเรียบร้อย', 'success');
    } catch (err) {
      showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ: ' + err.message, 'error');
      btn.disabled = false;
      $('btn-submit-text').textContent = prevText;
    }
  }

  /* ==========================================================================
     TAB 2: DASHBOARD (INTERACTIVE KPI CARDS + SIZE BARS + DEPT PROGRESS)
     ========================================================================== */
  function syncDashboardFilterControls() {
    $('dash-status-pills').querySelectorAll('.filter-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.status === state.dashStatus);
    });
    if ($('dash-size-filter')) $('dash-size-filter').value = state.dashSize;
    if ($('dash-dept-filter')) $('dash-dept-filter').value = state.dashDept;
    if ($('dash-search')) $('dash-search').value = state.dashSearch;

    // Highlight active KPI Card
    const kpiTotal = $('kpi-card-total');
    const kpiResp = $('kpi-card-responded');
    const kpiPend = $('kpi-card-pending');
    const kpiTop = $('kpi-card-topsize');
    if (kpiTotal && kpiResp && kpiPend && kpiTop) {
      const isTopActive = Boolean(state.topSizeCode && state.dashSize === state.topSizeCode);
      kpiTop.classList.toggle('active', isTopActive);
      kpiResp.classList.toggle('active', !isTopActive && state.dashStatus === 'done' && !state.dashSize);
      kpiPend.classList.toggle('active', !isTopActive && state.dashStatus === 'pending');
      kpiTotal.classList.toggle('active', !isTopActive && state.dashStatus === 'all' && !state.dashSize && !state.dashDept && !state.dashMissionGroup);
    }

    // Highlight active Size bar
    document.querySelectorAll('#size-bars-container .size-bar-row').forEach(row => {
      row.classList.toggle('active', Boolean(state.dashSize && row.dataset.size === state.dashSize));
    });

    // Highlight active Dept / Mission row
    document.querySelectorAll('#dept-progress-list .dept-item').forEach(el => {
      const name = el.dataset.groupName;
      const isActive = state.dashGroupMode === 'dept'
        ? (state.dashDept === name)
        : (state.dashMissionGroup === name);
      el.classList.toggle('active', isActive);
    });
  }

  function scrollToDashTable() {
    const card = $('dash-staff-card');
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function clearAllDashFilters() {
    state.dashStatus = 'all';
    state.dashSize = '';
    state.dashDept = '';
    state.dashMissionGroup = '';
    state.dashSearch = '';
    syncDashboardFilterControls();
    renderDashStaffTable();
  }

  function renderActiveFilterChips() {
    const wrap = $('dash-active-filters');
    if (!wrap) return;
    const chips = [];
    if (state.dashStatus === 'done') {
      chips.push({ label: 'สถานะ: ตอบแล้ว', key: 'status' });
    } else if (state.dashStatus === 'pending') {
      chips.push({ label: 'สถานะ: ยังไม่ตอบ', key: 'status' });
    }
    if (state.dashSize) {
      chips.push({ label: `ไซส์: ${state.dashSize}`, key: 'size' });
    }
    if (state.dashDept) {
      chips.push({ label: `หน่วยงาน: ${state.dashDept}`, key: 'dept' });
    }
    if (state.dashMissionGroup) {
      chips.push({ label: `กลุ่มภารกิจ: ${state.dashMissionGroup}`, key: 'mission' });
    }
    if (state.dashSearch.trim()) {
      chips.push({ label: `คำค้น: "${state.dashSearch.trim()}"`, key: 'search' });
    }

    if (chips.length === 0) {
      wrap.style.display = 'none';
      wrap.innerHTML = '';
      return;
    }

    wrap.style.display = 'flex';
    wrap.innerHTML =
      `<span style="font-weight:700; color:var(--pink-800);">กำลังกรอง:</span>` +
      chips.map(c => `
        <span class="filter-chip">
          ${escapeHtml(c.label)}
          <button type="button" data-remove-filter="${c.key}" aria-label="ลบตัวกรอง">${SVG.closeSm}</button>
        </span>
      `).join('') +
      `<button type="button" class="btn-clear-filters" id="btn-clear-dash-filters">ล้างตัวกรองทั้งหมด</button>`;

    wrap.querySelectorAll('[data-remove-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.removeFilter;
        if (k === 'status') state.dashStatus = 'all';
        if (k === 'size') state.dashSize = '';
        if (k === 'dept') state.dashDept = '';
        if (k === 'mission') state.dashMissionGroup = '';
        if (k === 'search') state.dashSearch = '';
        syncDashboardFilterControls();
        renderDashStaffTable();
      });
    });
    const clearBtn = $('btn-clear-dash-filters');
    if (clearBtn) clearBtn.addEventListener('click', clearAllDashFilters);
  }

  function renderDashboard() {
    const st = state.stats || computeStats(state.staff);
    $('kpi-total').textContent = st.total;
    $('kpi-responded').textContent = st.responded;
    $('kpi-percent').textContent = `${st.percent}% ของทั้งหมด`;
    $('kpi-pending').textContent = st.pending;

    let topCode = '';
    let topCount = 0;
    SIZES.forEach(sz => {
      const cnt = (st.bySize && st.bySize[sz.code]) || 0;
      if (cnt > topCount) {
        topCount = cnt;
        topCode = sz.code;
      }
    });
    state.topSizeCode = topCode;
    $('kpi-top-size').textContent = topCode || '-';
    $('kpi-top-size-count').textContent = topCount > 0 ? `${topCount} ตัว` : 'ยังไม่มีข้อมูล';
    $('dash-total-shirts').textContent = `รวม ${st.responded} ตัว`;

    const maxSizeCount = Math.max(1, ...SIZES.map(sz => (st.bySize && st.bySize[sz.code]) || 0));
    $('size-bars-container').innerHTML = SIZES.map(sz => {
      const cnt = (st.bySize && st.bySize[sz.code]) || 0;
      const pctBar = Math.round((cnt / maxSizeCount) * 100);
      const pctShare = st.responded > 0 ? Math.round((cnt / st.responded) * 100) : 0;
      const isAct = state.dashSize === sz.code;
      return `
        <div class="size-bar-row ${isAct ? 'active' : ''}" role="button" tabindex="0" data-size="${escapeHtml(sz.code)}" title="คลิกเพื่อดูรายชื่อผู้ที่เลือกไซส์ ${escapeHtml(sz.label)}">
          <div class="size-bar-label">${escapeHtml(sz.label)}</div>
          <div class="size-bar-track">
            <div class="size-bar-fill" style="width:${cnt > 0 ? Math.max(4, pctBar) : 0}%;"></div>
          </div>
          <div class="size-bar-count">${cnt} <span style="font-weight:500; font-size:0.78rem; color:var(--slate-400);">(${pctShare}%)</span></div>
        </div>
      `;
    }).join('');

    $('size-bars-container').querySelectorAll('.size-bar-row').forEach(row => {
      const toggleSize = () => {
        const code = row.dataset.size;
        if (state.dashSize === code) {
          state.dashSize = '';
        } else {
          state.dashSize = code;
          state.dashStatus = 'done';
        }
        syncDashboardFilterControls();
        renderDashStaffTable();
        scrollToDashTable();
      };
      row.addEventListener('click', toggleSize);
      row.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSize(); }
      });
    });

    const groups = state.dashGroupMode === 'mission' ? (st.byMissionGroup || []) : (st.byDepartment || []);
    $('dept-progress-list').innerHTML = groups.map(g => {
      const pct = g.total > 0 ? Math.round((g.responded / g.total) * 100) : 0;
      const isDoneAll = g.pending === 0 && g.total > 0;
      const isAct = state.dashGroupMode === 'dept' ? (state.dashDept === g.name) : (state.dashMissionGroup === g.name);
      return `
        <div class="dept-item ${isAct ? 'active' : ''}" role="button" tabindex="0" data-group-name="${escapeHtml(g.name)}">
          <div class="dept-item-top">
            <span>${escapeHtml(g.name)}</span>
            <span class="dept-item-nums">
              <strong style="color:${isDoneAll ? 'var(--green-600)' : 'var(--slate-800)'};">${g.responded}/${g.total}</strong>
              ${g.pending > 0 ? `<span style="color:var(--amber-600);">(ค้าง ${g.pending})</span>` : '<span style="color:var(--green-600);">(ครบ!)</span>'}
            </span>
          </div>
          <div class="progress-track" style="height:7px;">
            <div class="progress-fill ${isDoneAll ? 'green' : ''}" style="width:${pct}%;"></div>
          </div>
        </div>
      `;
    }).join('');

    $('dept-progress-list').querySelectorAll('.dept-item').forEach(el => {
      const toggleGroup = () => {
        const name = el.dataset.groupName;
        if (state.dashGroupMode === 'dept') {
          state.dashMissionGroup = '';
          state.dashDept = (state.dashDept === name) ? '' : name;
        } else {
          state.dashDept = '';
          state.dashMissionGroup = (state.dashMissionGroup === name) ? '' : name;
        }
        syncDashboardFilterControls();
        renderDashStaffTable();
        scrollToDashTable();
      };
      el.addEventListener('click', toggleGroup);
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleGroup(); }
      });
    });

    syncDashboardFilterControls();
    renderDashStaffTable();
  }

  function renderDashStaffTable() {
    renderActiveFilterChips();
    const q = state.dashSearch.trim().toLowerCase();
    const rows = state.staff.filter(s => {
      if (state.dashStatus === 'done' && !s.hasResponded) return false;
      if (state.dashStatus === 'pending' && s.hasResponded) return false;
      if (state.dashSize && s.size !== state.dashSize) return false;
      if (state.dashDept && s.department !== state.dashDept) return false;
      if (state.dashMissionGroup && s.missionGroup !== state.dashMissionGroup) return false;
      if (q) {
        const hay = `${s.id} ${fullName(s)} ${s.position} ${s.department} ${s.missionGroup} ${s.size}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $('dash-list-count').textContent = `แสดง ${rows.length} รายการ`;
    const tbody = $('dash-staff-tbody');
    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:28px; color:var(--slate-400);">ไม่พบข้อมูลตามเงื่อนไขที่เลือก</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map(s => `
      <tr>
        <td>${s.id}</td>
        <td><strong>${escapeHtml(fullName(s))}</strong></td>
        <td>${escapeHtml(s.position)}</td>
        <td>${escapeHtml(s.department)}</td>
        <td>
          ${s.hasResponded
            ? `<span class="badge badge-done">${SVG.checkSm} ไซส์ ${escapeHtml(s.size)}</span>`
            : `<span class="badge badge-pending">ยังไม่ตอบ</span>`}
        </td>
        <td style="font-size:0.84rem; color:var(--slate-500); white-space:nowrap;">${escapeHtml(formatThaiTimestamp(s.updatedAt))}</td>
      </tr>
    `).join('');
  }

  /* ==========================================================================
     TAB 3: ADMIN PANEL
     ========================================================================== */
  async function handleAdminLogin(e) {
    e.preventDefault();
    const pwd = $('admin-password-input').value.trim();
    if (!pwd) return;

    const btn = $('btn-admin-login');
    btn.disabled = true;
    btn.textContent = 'กำลังตรวจสอบรหัสผ่าน...';

    try {
      const res = await apiPost('adminLogin', { password: pwd });
      if (!res.ok) {
        showToast(res.error || 'รหัสผ่านไม่ถูกต้อง', 'error');
        return;
      }
      state.adminPassword = pwd;
      state.adminAuthenticated = true;
      state.adminStaff = res.staff || [];
      state.adminLogs = res.logs || [];
      const incomingCfg = res.config || {};
      state.config = {
        ...state.config,
        ...incomingCfg,
        manualFormOpen: incomingCfg.manualFormOpen !== undefined ? Boolean(incomingCfg.manualFormOpen) : Boolean(incomingCfg.formOpen),
        autoCloseAt: incomingCfg.autoCloseAt !== undefined ? incomingCfg.autoCloseAt : state.config.autoCloseAt
      };
      state.stats = res.stats || state.stats;

      $('admin-login-card').style.display = 'none';
      $('admin-workspace').style.display = 'block';
      syncAdminConfigForm();
      renderAdminStaffTable();
      renderAdminLogs();
      showToast('เข้าสู่ระบบผู้ดูแลสำเร็จ', 'success');
    } catch (err) {
      showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'เข้าสู่ระบบแอดมิน';
    }
  }

  function handleAdminLogout() {
    state.adminPassword = '';
    state.adminAuthenticated = false;
    state.adminStaff = [];
    state.adminLogs = [];
    $('admin-password-input').value = '';
    $('admin-workspace').style.display = 'none';
    $('admin-login-card').style.display = 'block';
    showToast('ออกจากระบบผู้ดูแลแล้ว');
  }

  function syncAdminConfigForm() {
    const c = state.config;
    $('cfg-form-open').checked = c.manualFormOpen !== undefined ? Boolean(c.manualFormOpen) : Boolean(c.formOpen);
    $('cfg-allow-edit').checked = Boolean(c.allowSelfEdit);
    if ($('cfg-auto-close')) $('cfg-auto-close').value = toDatetimeLocalValue(c.autoCloseAt);
    $('cfg-title').value = c.surveyTitle || '';
    $('cfg-deadline').value = c.deadlineText || '';
    $('cfg-closed-msg').value = c.closedMessage || '';
    $('cfg-new-password').value = '';
  }

  async function handleSaveAdminConfig() {
    const btn = $('btn-save-config');
    btn.disabled = true;
    btn.textContent = 'กำลังบันทึก...';

    const newPwd = $('cfg-new-password').value.trim();
    if (newPwd && newPwd.length < 4) {
      showToast('รหัสผ่านแอดมินใหม่ต้องมีอย่างน้อย 4 ตัวอักษร', 'error');
      btn.disabled = false;
      btn.innerHTML = `${SVG.save} บันทึกการตั้งค่าระบบ`;
      return;
    }

    try {
      const autoCloseStr = $('cfg-auto-close') ? fromDatetimeLocalValue($('cfg-auto-close').value) : state.config.autoCloseAt;
      const res = await apiPost('adminUpdateConfig', {
        password: state.adminPassword,
        formOpen: $('cfg-form-open').checked,
        allowSelfEdit: $('cfg-allow-edit').checked,
        autoCloseAt: autoCloseStr,
        surveyTitle: $('cfg-title').value.trim(),
        deadlineText: $('cfg-deadline').value.trim(),
        closedMessage: $('cfg-closed-msg').value.trim(),
        newAdminPassword: newPwd || undefined
      });

      if (!res.ok) {
        showToast(res.error || 'บันทึกไม่สำเร็จ', 'error');
        return;
      }

      if (newPwd) state.adminPassword = newPwd;
      const incomingCfg = res.config || {};
      state.config = {
        ...state.config,
        ...incomingCfg,
        manualFormOpen: incomingCfg.manualFormOpen !== undefined ? Boolean(incomingCfg.manualFormOpen) : Boolean(incomingCfg.formOpen),
        autoCloseAt: incomingCfg.autoCloseAt !== undefined ? incomingCfg.autoCloseAt : autoCloseStr
      };
      state.adminLogs = res.logs || state.adminLogs;
      applyHeaderAndConfig();
      syncAdminConfigForm();
      renderAdminLogs();
      showToast(res.message || 'บันทึกการตั้งค่าแล้ว', 'success');
    } catch (err) {
      showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = `${SVG.save} บันทึกการตั้งค่าระบบ`;
    }
  }

  function renderAdminStaffTable() {
    const q = state.adminSearch.trim().toLowerCase();
    const rows = state.adminStaff.filter(s => {
      if (state.adminStatus === 'done' && !s.hasResponded) return false;
      if (state.adminStatus === 'pending' && s.hasResponded) return false;
      if (state.adminDept && s.department !== state.adminDept) return false;
      if (q) {
        const hay = `${s.id} ${fullName(s)} ${s.department} ${s.position} ${s.size} ${s.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $('admin-list-count').textContent = `แสดง ${rows.length} / ${state.adminStaff.length} รายการ`;
    const tbody = $('admin-staff-tbody');
    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:26px; color:var(--slate-400);">ไม่พบรายชื่อ</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map(s => `
      <tr>
        <td>${s.id}</td>
        <td>
          <strong>${escapeHtml(fullName(s))}</strong>
          <div style="font-size:0.78rem; color:var(--slate-500);">${escapeHtml(s.position)}</div>
        </td>
        <td>${escapeHtml(s.department)}</td>
        <td>
          ${s.hasResponded
            ? `<span class="badge badge-done">${escapeHtml(s.size)}</span>`
            : `<span class="badge badge-pending">ยังไม่ตอบ</span>`}
        </td>
        <td style="font-size:0.84rem; color:var(--slate-600);">
          ${s.note ? escapeHtml(s.note) : '<span style="color:var(--slate-400);">-</span>'}
        </td>
        <td style="font-size:0.8rem; color:var(--slate-500); white-space:nowrap;">
          ${escapeHtml(formatThaiTimestamp(s.updatedAt))}
          ${s.updatedBy ? `<div>(${escapeHtml(s.updatedBy)})</div>` : ''}
        </td>
        <td style="text-align:right;">
          <button type="button" class="btn btn-secondary btn-sm btn-admin-edit-row" data-id="${s.id}">แก้ไข</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.btn-admin-edit-row').forEach(btn => {
      btn.addEventListener('click', () => openAdminEditModal(Number(btn.dataset.id)));
    });
  }

  function renderAdminLogs() {
    const tbody = $('admin-logs-tbody');
    if (!state.adminLogs || state.adminLogs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--slate-400);">ยังไม่มีประวัติการทำรายการ</td></tr>`;
      return;
    }
    tbody.innerHTML = state.adminLogs.map(l => `
      <tr>
        <td style="white-space:nowrap; font-size:0.82rem;">${escapeHtml(formatThaiTimestamp(l.timestamp))}</td>
        <td><span class="badge badge-slate">${escapeHtml(l.action)}</span></td>
        <td>${escapeHtml(l.fullName)}</td>
        <td><strong>${escapeHtml(l.oldSize)} → ${escapeHtml(l.newSize)}</strong></td>
        <td>${escapeHtml(l.actor)}</td>
      </tr>
    `).join('');
  }

  function openAdminEditModal(staffId) {
    const person = state.adminStaff.find(s => Number(s.id) === Number(staffId));
    if (!person) return;
    $('admin-edit-id').value = person.id;
    $('admin-edit-title').textContent = `แก้ไข: ${fullName(person)}`;
    $('admin-edit-subtitle').textContent = `ลำดับที่ ${person.id} · ${person.position} · ${person.department}`;
    $('admin-edit-size').value = person.size || '';
    $('admin-edit-note').value = person.note || '';
    openModal('modal-admin-edit');
  }

  async function submitAdminStaffUpdate(clearEntry = false) {
    const staffId = Number($('admin-edit-id').value);
    if (!staffId) return;
    if (clearEntry && !confirm('ยืนยันล้างข้อมูลการเลือกไซส์ของเจ้าหน้าที่รายนี้?')) return;

    const btn = $('btn-admin-save-staff');
    btn.disabled = true;
    try {
      const res = await apiPost('adminUpdateStaff', {
        password: state.adminPassword,
        staffId,
        size: $('admin-edit-size').value,
        note: $('admin-edit-note').value.trim(),
        clearEntry
      });
      if (!res.ok) {
        showToast(res.error || 'อัปเดตไม่สำเร็จ', 'error');
        return;
      }

      const aIdx = state.adminStaff.findIndex(s => Number(s.id) === staffId);
      if (aIdx !== -1) state.adminStaff[aIdx] = res.record;
      const pIdx = state.staff.findIndex(s => Number(s.id) === staffId);
      if (pIdx !== -1) state.staff[pIdx] = res.record;

      state.stats = res.stats || computeStats(state.staff);
      state.adminLogs = res.logs || state.adminLogs;

      applyHeaderAndConfig();
      renderDashboard();
      renderAdminStaffTable();
      renderAdminLogs();
      closeModal('modal-admin-edit');
      showToast(res.message || 'อัปเดตเรียบร้อยแล้ว', 'success');
    } catch (err) {
      showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  /* ==========================================================================
     EXPORT EXCEL (.xlsx) & CSV (UTF-8 BOM)
     ========================================================================== */
  async function fetchFreshExportData() {
    const res = await apiPost('adminExport', { password: state.adminPassword });
    if (!res.ok) throw new Error(res.error || 'ไม่สามารถดึงข้อมูลส่งออกได้');
    return res;
  }

  async function handleExportXlsx() {
    if (typeof window.XLSX === 'undefined') {
      showToast('ไลบรารี Excel กำลังโหลด กรุณาลองใหม่หรือใช้ Export CSV', 'error');
      return;
    }
    const btn = $('btn-export-xlsx');
    btn.disabled = true;
    try {
      const data = await fetchFreshExportData();
      const wb = window.XLSX.utils.book_new();
      const staffRows = data.staff || [];
      const stats = data.stats || computeStats(staffRows);

      // Sheet 1: รายชื่อทั้งหมด
      const sheet1Data = staffRows.map(s => ({
        'ลำดับ': s.id,
        'คำนำหน้า': s.prefix,
        'ชื่อ': s.firstName,
        'นามสกุล': s.lastName,
        'เพศ': s.gender,
        'ตำแหน่ง': s.position,
        'ระดับ': s.level,
        'หน่วยงาน': s.department,
        'ฝ่าย/แผนก': s.division,
        'กลุ่มภารกิจ': s.missionGroup,
        'ประเภทบุคลากร': s.staffType,
        'สถานะการตอบ': s.hasResponded ? 'ตอบแล้ว' : 'ยังไม่ตอบ',
        'ไซส์เสื้อ': s.size || '-',
        'หมายเหตุ': s.note || '',
        'วันที่อัปเดตล่าสุด': s.updatedAt || '',
        'ผู้บันทึกล่าสุด': s.updatedBy || ''
      }));
      const ws1 = window.XLSX.utils.json_to_sheet(sheet1Data);
      window.XLSX.utils.book_append_sheet(wb, ws1, '1_รายชื่อทั้งหมด');

      // Sheet 2: สรุปยอดแต่ละไซส์ (สำหรับส่งโรงงานผลิตเสื้อ)
      const sheet2Data = SIZES.map(sz => ({
        'ไซส์เสื้อ': sz.label,
        'รอบอก (นิ้ว)': sz.chest,
        'ความยาว (นิ้ว)': sz.length,
        'จำนวน (ตัว)': (stats.bySize && stats.bySize[sz.code]) || 0
      }));
      sheet2Data.push({ 'ไซส์เสื้อ': 'รวมผู้ส่งข้อมูลแล้ว', 'รอบอก (นิ้ว)': '', 'ความยาว (นิ้ว)': '', 'จำนวน (ตัว)': stats.responded });
      sheet2Data.push({ 'ไซส์เสื้อ': 'ยังไม่ส่งข้อมูล', 'รอบอก (นิ้ว)': '', 'ความยาว (นิ้ว)': '', 'จำนวน (ตัว)': stats.pending });
      sheet2Data.push({ 'ไซส์เสื้อ': 'เจ้าหน้าที่ทั้งหมด', 'รอบอก (นิ้ว)': '', 'ความยาว (นิ้ว)': '', 'จำนวน (ตัว)': stats.total });
      const ws2 = window.XLSX.utils.json_to_sheet(sheet2Data);
      window.XLSX.utils.book_append_sheet(wb, ws2, '2_สรุปยอดแต่ละไซส์');

      // Sheet 3: สรุปตามหน่วยงาน
      const sheet3Data = (stats.byDepartment || []).map(d => ({
        'หน่วยงาน': d.name,
        'ทั้งหมด (คน)': d.total,
        'ตอบแล้ว (คน)': d.responded,
        'ยังไม่ตอบ (คน)': d.pending,
        'ความคืบหน้า (%)': d.total ? Math.round((d.responded / d.total) * 1000) / 10 : 0
      }));
      const ws3 = window.XLSX.utils.json_to_sheet(sheet3Data);
      window.XLSX.utils.book_append_sheet(wb, ws3, '3_สรุปตามหน่วยงาน');

      // Sheet 4: รายชื่อผู้ที่ยังไม่ตอบ
      const pendingRows = staffRows.filter(s => !s.hasResponded).map(s => ({
        'ลำดับ': s.id,
        'ชื่อ - นามสกุล': fullName(s),
        'ตำแหน่ง': s.position,
        'หน่วยงาน': s.department,
        'กลุ่มภารกิจ': s.missionGroup
      }));
      const ws4 = window.XLSX.utils.json_to_sheet(pendingRows.length ? pendingRows : [{ 'สถานะ': 'ทุกคนส่งข้อมูลครบแล้ว' }]);
      window.XLSX.utils.book_append_sheet(wb, ws4, '4_รายชื่อยังไม่ตอบ');

      const dateTag = formatNowLocal().slice(0, 10);
      window.XLSX.writeFile(wb, `MAETHA_Shirt_Survey_${dateTag}.xlsx`);
      showToast('ดาวน์โหลดไฟล์ Excel (.xlsx) เรียบร้อยแล้ว', 'success');
    } catch (err) {
      showToast('ส่งออก Excel ไม่สำเร็จ: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function handleExportCsv() {
    const btn = $('btn-export-csv');
    btn.disabled = true;
    try {
      const data = await fetchFreshExportData();
      const headers = ['ลำดับ', 'คำนำหน้า', 'ชื่อ', 'นามสกุล', 'เพศ', 'ตำแหน่ง', 'หน่วยงาน', 'กลุ่มภารกิจ', 'สถานะ', 'ไซส์เสื้อ', 'หมายเหตุ', 'วันที่อัปเดต'];
      const csvEscape = v => `"${String(v === null || v === undefined ? '' : v).replace(/"/g, '""')}"`;
      const lines = [headers.map(csvEscape).join(',')];
      (data.staff || []).forEach(s => {
        lines.push([
          s.id, s.prefix, s.firstName, s.lastName, s.gender,
          s.position, s.department, s.missionGroup,
          s.hasResponded ? 'ตอบแล้ว' : 'ยังไม่ตอบ',
          s.size || '', s.note || '', s.updatedAt || ''
        ].map(csvEscape).join(','));
      });
      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MAETHA_Shirt_Survey_${formatNowLocal().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('ดาวน์โหลดไฟล์ CSV เรียบร้อยแล้ว', 'success');
    } catch (err) {
      showToast('ส่งออก CSV ไม่สำเร็จ: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  /* ==========================================================================
     EVENT BINDINGS
     ========================================================================== */
  function bindEvents() {
    if (IS_DEMO) {
      $('demo-banner').style.display = 'flex';
      $('btn-reset-demo').addEventListener('click', () => {
        localStorage.removeItem(DEMO_STORAGE_KEY);
        location.reload();
      });
    }

    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    $('btn-refresh').addEventListener('click', () => loadInitialData(true));

    // Survey
    $('survey-dept-filter').addEventListener('change', renderSurveyStaffList);
    $('survey-search-input').addEventListener('input', renderSurveyStaffList);
    $('btn-change-person').addEventListener('click', resetStaffSelection);
    $('survey-form').addEventListener('submit', handleSurveySubmit);
    $('btn-confirm-edit-ok').addEventListener('click', executeSurveySubmit);

    // Modals
    $('open-size-modal').addEventListener('click', () => openModal('modal-size-chart'));
    $('btn-inline-size-chart').addEventListener('click', () => openModal('modal-size-chart'));
    $('open-shirt-lightbox').addEventListener('click', () => openModal('modal-shirt-zoom'));
    $('open-shirt-lightbox').addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openModal('modal-shirt-zoom'); }
    });

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', e => {
        if (e.target === backdrop) backdrop.classList.remove('open');
      });
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
      }
    });

    // Dashboard controls (KPI Cards, Size Filter, Status Pills, Dept, Search)
    document.querySelectorAll('.kpi-card[data-kpi]').forEach(card => {
      card.addEventListener('click', () => {
        const mode = card.dataset.kpi;
        if (mode === 'all') {
          state.dashStatus = 'all';
          state.dashSize = '';
          state.dashDept = '';
          state.dashMissionGroup = '';
          state.dashSearch = '';
        } else if (mode === 'done') {
          state.dashStatus = 'done';
          state.dashSize = '';
        } else if (mode === 'pending') {
          state.dashStatus = 'pending';
          state.dashSize = '';
        } else if (mode === 'topsize') {
          if (!state.topSizeCode) {
            showToast('ยังไม่มีข้อมูลไซส์ยอดนิยม');
            return;
          }
          state.dashStatus = 'done';
          state.dashSize = state.topSizeCode;
        }
        syncDashboardFilterControls();
        renderDashStaffTable();
        scrollToDashTable();
      });
    });

    document.querySelectorAll('[data-group-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-group-mode]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.dashGroupMode = btn.dataset.groupMode;
        renderDashboard();
      });
    });

    $('dash-status-pills').querySelectorAll('.filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state.dashStatus = btn.dataset.status;
        if (state.dashStatus === 'pending') state.dashSize = '';
        syncDashboardFilterControls();
        renderDashStaffTable();
      });
    });

    $('dash-size-filter').addEventListener('change', e => {
      state.dashSize = e.target.value;
      if (state.dashSize) state.dashStatus = 'done';
      syncDashboardFilterControls();
      renderDashStaffTable();
    });

    $('dash-dept-filter').addEventListener('change', e => {
      state.dashDept = e.target.value;
      if (state.dashDept) state.dashMissionGroup = '';
      syncDashboardFilterControls();
      renderDashStaffTable();
    });
    $('dash-search').addEventListener('input', e => {
      state.dashSearch = e.target.value;
      renderDashStaffTable();
    });

    // Admin controls
    $('admin-login-form').addEventListener('submit', handleAdminLogin);
    $('btn-admin-logout').addEventListener('click', handleAdminLogout);
    $('btn-save-config').addEventListener('click', handleSaveAdminConfig);
    $('btn-export-xlsx').addEventListener('click', handleExportXlsx);
    $('btn-export-csv').addEventListener('click', handleExportCsv);
    $('btn-print-summary').addEventListener('click', () => {
      switchTab('dashboard');
      setTimeout(() => window.print(), 200);
    });

    $('admin-status-pills').querySelectorAll('.filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        $('admin-status-pills').querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.adminStatus = btn.dataset.status;
        renderAdminStaffTable();
      });
    });
    $('admin-dept-filter').addEventListener('change', e => {
      state.adminDept = e.target.value;
      renderAdminStaffTable();
    });
    $('admin-search').addEventListener('input', e => {
      state.adminSearch = e.target.value;
      renderAdminStaffTable();
    });

    $('admin-edit-form').addEventListener('submit', e => {
      e.preventDefault();
      submitAdminStaffUpdate(false);
    });
    $('btn-admin-clear-staff').addEventListener('click', () => submitAdminStaffUpdate(true));
  }

  /* ==========================================================================
     BOOTSTRAP
     ========================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    buildSizeGrid();
    bindEvents();
    loadInitialData(false);
  });
})();
