// =====================================================================
// his-guard.js – ĐẶT TRÊN GITHUB (thư mục ext). Sửa file này là mọi máy
// tự cập nhật (tối đa ~5 phút). Nhớ tăng VERSION mỗi lần sửa.
// Chức năng: trên form HIS có ô "Lãnh đạo viện" (#cboLANHDAOVIENID),
// kiểm tra người được chọn có trong lịch trực Ban Giám đốc không.
// =====================================================================
(() => {
  const CFG = {
    VERSION: '3.0.0',
    SUPABASE_URL: 'https://api.benhviencaungang.com',
    SUPABASE_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE',
    MA_KHOA_BGD: 'BGD',      // Mã khoa Ban Giám đốc
    GIO_GIAO_CA: 7,          // Trước 7h sáng tính là ca trực ngày hôm trước
    DUNG_GIO_RA_KHOA: true   // Lấy ngày theo ô "Ra khoa lúc" (trống thì lấy giờ hiện tại)
  };
  if (window.__ltGuardLoaded) return;
  window.__ltGuardLoaded = true;
  console.log('[Lịch trực] his-guard phiên bản', CFG.VERSION, '-', location.href);

  const SEL_ID = 'cboLANHDAOVIENID';
  const TXT_FILTER_ID = 'txtTKLANHDAOVIEN';
  const RA_KHOA_ID = 'txtTHOIGIANKETTHUC';
  const BTN_SELECTOR = ['btnSave', 'btnKyCa', 'btnSaveRv', 'btnSaveCv'].map(id => '#' + id).join(',');

  // ---------- Tiện ích ----------
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const vnDate = s => s.split('-').reverse().join('/');
  const norm = s => String(s || '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const nameOfOption = t => { const i = t.indexOf(' - '); return (i >= 0 ? t.slice(i + 3) : t).trim(); };
  const codeOfOption = t => { const i = t.indexOf(' - '); return i >= 0 ? t.slice(0, i).trim() : ''; };
  function parseVN(s) {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(s || '').trim());
    return m ? new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0) : null;
  }
  function addDays(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function normalizeDate(v) {
    if (!v) return '';
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    const d = new Date(v);
    return isNaN(d) ? String(v).substring(0, 10) : ymd(d);
  }
  function isDutyShift(s) {
    const pc = (s.PhanCa || '24h').toLowerCase().trim();
    const tc = (s.TenCa || '').toLowerCase().trim();
    return !(pc === 'ngày' || pc === 'ngay' || tc.includes('chào cờ') || tc.includes('chao co') ||
      tc.includes('đóng dấu') || tc.includes('dong dau') || tc.includes('hành chính') || tc.includes('hc'));
  }

  // ---------- Dữ liệu từ Supabase ----------
  const HEADERS = { apikey: CFG.SUPABASE_KEY, Authorization: 'Bearer ' + CFG.SUPABASE_KEY };
  const cacheBGD = new Map();
  const nameCache = new Map();
  const inList = arr => encodeURIComponent('(' + arr.map(v => `"${String(v).replace(/"/g, '')}"`).join(',') + ')');
  async function rest(path) {
    const res = await fetch(`${CFG.SUPABASE_URL}/rest/v1/${path}`, { headers: HEADERS });
    if (!res.ok) {
      let m = ''; try { m = (await res.json()).message || ''; } catch (e) { }
      throw new Error('Máy chủ trả lỗi ' + res.status + (m ? ': ' + m : ''));
    }
    return res.json();
  }
  async function getBGD(date) {
    const c = cacheBGD.get(date);
    if (c && Date.now() - c.t < 180000) return c.v;
    const rows = await rest(`ChiTietLichTruc?select=*&MaKhoa=eq.${encodeURIComponent(CFG.MA_KHOA_BGD)}` +
      `&NgayTruc=gte.${date}&NgayTruc=lt.${addDays(date, 1)}`);
    const list = rows.map(r => ({ ...r, MaNV: String(r.MaNV).trim(), NgayTruc: normalizeDate(r.NgayTruc) }))
      .filter(r => r.NgayTruc === date && isDutyShift(r));
    const need = [...new Set(list.map(s => s.MaNV))].filter(id => !nameCache.has(id));
    if (need.length) {
      const nv = await rest(`NhanVien?select=MaNV,HoTen&MaNV=in.${inList(need)}`);
      nv.forEach(n => nameCache.set(String(n.MaNV).trim(), String(n.HoTen || '').trim()));
    }
    list.forEach(s => { s.HoTen = nameCache.get(s.MaNV) || s.MaNV; });
    cacheBGD.set(date, { t: Date.now(), v: list });
    return list;
  }

  // =================================================================
  // Gắn bộ kiểm tra vào 1 trang (trang chính hoặc khung iframe chứa form)
  // =================================================================
  function attach(doc) {
    const view = doc.defaultView;
    const $ = id => doc.getElementById(id);
    let bypass = false, busy = false, acceptedKey = '', lastBadgeKey = '';
    console.log('[Lịch trực] Đã gắn kiểm tra Lãnh đạo viện vào form');

    function dutyDate() {
      let d = (CFG.DUNG_GIO_RA_KHOA && parseVN($(RA_KHOA_ID)?.value)) || new Date();
      if (d.getHours() < CFG.GIO_GIAO_CA) d = new Date(d.getTime() - 86400000);
      return ymd(d);
    }

    async function check() {
      const sel = $(SEL_ID);
      const date = dutyDate();
      if (!sel || !sel.value) return { status: 'empty', date };
      const opt = sel.options[sel.selectedIndex];
      const selectedName = nameOfOption(opt ? opt.text : '');
      const key = sel.value + '|' + date;
      try {
        const data = await getBGD(date);
        const onDuty = [...new Set(data.map(s => s.HoTen))];
        if (!onDuty.length) return { status: 'noSchedule', date, key, selectedName };
        const ok = onDuty.some(n => norm(n) === norm(selectedName));
        return { status: ok ? 'ok' : 'notOnDuty', date, key, selectedName, onDuty };
      } catch (e) {
        return { status: 'error', date, key, error: e.message };
      }
    }

    function badge(r) {
      const sel = $(SEL_ID);
      if (!sel) return;
      let b = $('lt-ext-badge');
      if (!b) {
        b = doc.createElement('div');
        b.id = 'lt-ext-badge';
        b.style.cssText = 'clear:both;font-size:11px;line-height:1.35;margin-top:2px;padding:2px 6px;border-radius:3px;font-weight:600;';
        sel.parentElement.appendChild(b);
      }
      const d = vnDate(r.date);
      const map = {
        ok: ['#065f46', '#d1fae5', `✔ ${r.selectedName} có lịch trực ngày ${d}`],
        notOnDuty: ['#991b1b', '#fee2e2', `⚠ ${r.selectedName} KHÔNG trực ngày ${d}. Lãnh đạo trực: ${(r.onDuty || []).join(', ')}`],
        noSchedule: ['#475569', '#f1f5f9', `ⓘ Chưa có lịch trực Ban Giám đốc ngày ${d}`],
        error: ['#475569', '#f1f5f9', `ⓘ Không tải được lịch trực (${r.error || ''})`]
      };
      if (!map[r.status]) { b.style.display = 'none'; return; }
      const [c, bg, text] = map[r.status];
      b.style.display = 'block'; b.style.color = c; b.style.background = bg; b.textContent = text;
    }

    async function refreshBadge(force) {
      const sel = $(SEL_ID);
      if (!sel) return;
      const k = sel.value + '|' + dutyDate();
      if (!force && k === lastBadgeKey) return;
      lastBadgeKey = k;
      badge(await check());
    }

    function toast(text) {
      const t = doc.createElement('div');
      t.textContent = text;
      t.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#334155;color:#fff;padding:10px 14px;border-radius:6px;font:13px Arial;box-shadow:0 6px 20px rgba(0,0,0,.3)';
      doc.body.appendChild(t);
      setTimeout(() => t.remove(), 4000);
    }

    function showModal(r, onContinue) {
      $('lt-ext-modal')?.remove();
      const host = doc.createElement('div');
      host.id = 'lt-ext-modal';
      host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
      const root = host.attachShadow({ mode: 'open' });
      root.innerHTML = `
        <style>
          .ov{position:fixed;inset:0;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif}
          .bx{background:#fff;border-radius:10px;width:480px;max-width:92vw;box-shadow:0 20px 50px rgba(0,0,0,.35);overflow:hidden}
          .hd{background:#dc2626;color:#fff;padding:12px 16px;font-weight:bold;font-size:15px}
          .bd{padding:16px;font-size:14px;color:#1e293b;line-height:1.55}
          .bd b{color:#b91c1c}.bd b.duty{color:#047857}
          .ft{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;padding:0 16px 16px}
          button{border:0;border-radius:6px;padding:8px 12px;font-size:13px;cursor:pointer;font-weight:bold}
          .fix{background:#059669;color:#fff}.go{background:#f59e0b;color:#fff}.no{background:#e2e8f0;color:#334155}
          small{color:#64748b}
        </style>
        <div class="ov"><div class="bx">
          <div class="hd">⚠ Lãnh đạo viện không có lịch trực</div>
          <div class="bd">
            Lãnh đạo viện đang chọn: <b class="sel"></b><br>
            không có trong lịch trực Ban Giám đốc ngày <strong></strong>.<br><br>
            Lãnh đạo trực ngày này: <b class="duty"></b><br><br>
            Bạn có muốn <u>tiếp tục</u> với lãnh đạo đã chọn không?<br>
            <small>(Ngày trực tính theo ô "Ra khoa lúc"; trước ${CFG.GIO_GIAO_CA}h sáng tính là ca trực ngày hôm trước)</small>
          </div>
          <div class="ft"></div>
        </div></div>`;
      root.querySelector('.sel').textContent = r.selectedName;
      root.querySelector('.duty').textContent = r.onDuty.join(', ');
      root.querySelector('strong').textContent = vnDate(r.date);
      const ft = root.querySelector('.ft');
      const addBtn = (cls, text, fn) => {
        const b = doc.createElement('button'); b.className = cls; b.textContent = text;
        b.onclick = () => { host.remove(); fn(); }; ft.appendChild(b);
      };
      r.onDuty.forEach(n => addBtn('fix', `Sửa thành: ${n}`, () => fixLeader(n)));
      addBtn('go', 'Đồng ý, vẫn tiếp tục', () => { acceptedKey = r.key; onContinue(); });
      addBtn('no', 'Hủy', () => $(SEL_ID)?.focus());
      doc.body.appendChild(host);
      root.querySelector('.fix')?.focus();
    }

    const findOption = (sel, name) => [...sel.options].find(o => o.value && norm(nameOfOption(o.text)) === norm(name));
    const fire = (el, type) => el.dispatchEvent(new view.Event(type, { bubbles: true }));

    async function fixLeader(name) {
      const sel = $(SEL_ID);
      if (!sel) return;
      let opt = findOption(sel, name);
      if (!opt) { // danh sách có thể đang bị lọc bởi ô tìm kiếm → xóa lọc rồi tìm lại
        const txt = $(TXT_FILTER_ID);
        if (txt) {
          txt.value = '';
          ['input', 'keyup', 'change'].forEach(t => fire(txt, t));
          await new Promise(r => setTimeout(r, 300));
          opt = findOption(sel, name);
        }
      }
      if (!opt) { toast(`Không tìm thấy "${name}" trong danh sách Lãnh đạo viện, vui lòng chọn tay.`); return; }
      sel.value = opt.value;
      fire(sel, 'change');
      const txt = $(TXT_FILTER_ID);
      if (txt && txt.value && codeOfOption(opt.text)) txt.value = codeOfOption(opt.text);
      acceptedKey = '';
      await refreshBadge(true);
      sel.style.outline = '2px solid #059669';
      setTimeout(() => { sel.style.outline = ''; }, 2500);
      toast(`Đã đổi Lãnh đạo viện thành ${name}. Bạn có thể bấm Lưu hoặc Ký số, lưu & In.`);
    }

    async function guard(proceed) {
      if (busy) return;
      busy = true;
      try {
        const r = await check();
        badge(r);
        if (r.status === 'notOnDuty' && r.key !== acceptedKey) { showModal(r, proceed); return; }
        if (r.status === 'error') toast('Không kiểm tra được lịch trực Ban Giám đốc, vẫn cho lưu.');
        proceed();
      } finally { busy = false; }
    }
    const clickWithBypass = btn => { bypass = true; try { btn.click(); } finally { bypass = false; } };

    view.addEventListener('click', e => {
      if (bypass || !$(SEL_ID)) return;
      const btn = e.target && e.target.closest && e.target.closest(BTN_SELECTOR);
      if (!btn || btn.disabled) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      guard(() => clickWithBypass(btn));
    }, true);

    view.addEventListener('keydown', e => {
      if (bypass || e.key !== 'F4' || !$(SEL_ID)) return;
      const btn = $('btnSave');
      if (!btn) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      guard(() => clickWithBypass(btn));
    }, true);

    doc.addEventListener('change', e => {
      if (e.target && (e.target.id === SEL_ID || e.target.id === RA_KHOA_ID)) refreshBadge(true);
    }, true);

    const timer = setInterval(() => {
      if (!doc.defaultView) { clearInterval(timer); return; } // khung đã đóng
      refreshBadge(false);
    }, 2000);
    refreshBadge(true);
  }

  // =================================================================
  // Tìm form ở trang hiện tại và trong mọi khung iframe cùng tên miền
  // =================================================================
  function scan(doc, depth) {
    if (!doc || depth > 6) return;
    try {
      const root = doc.documentElement;
      if (root && doc.getElementById(SEL_ID) && !root.hasAttribute('data-lt-guard')) {
        root.setAttribute('data-lt-guard', CFG.VERSION);
        attach(doc);
      }
      doc.querySelectorAll('iframe,frame').forEach(f => {
        let d = null;
        try { d = f.contentDocument; } catch (e) { }
        if (d) scan(d, depth + 1);
      });
    } catch (e) { }
  }
  scan(document, 0);
  setInterval(() => scan(document, 0), 1500);
})();
