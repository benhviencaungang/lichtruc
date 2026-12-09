// ====================================================================
// his-guard.js – ĐẶT TRÊN MÁY CHỦ. Sửa file này là mọi máy tự cập nhật (tối đa 5 phút).
// GẮN VÀO TRANG HIS: KIỂM TRA "LÃNH ĐẠO VIỆN" CÓ TRỰC HAY KHÔNG
// Chỉ hoạt động khi trang có ô #cboLANHDAOVIENID
// ====================================================================
(() => {
  if (window.__lichTrucGuard) return;
  window.__lichTrucGuard = true;

  const CFG = {
    VERSION: '2.0.1',
    SUPABASE_URL: 'https://api.benhviencaungang.com',
    SUPABASE_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE',
    MA_KHOA_BGD: 'BGD',      // Mã khoa Ban Giám đốc
    GIO_GIAO_CA: 7,          // Trước 7h sáng tính là ca trực ngày hôm trước
    DUNG_GIO_RA_KHOA: true   // Lấy ngày theo ô "Ra khoa lúc" (trống thì lấy giờ hiện tại)
  };
  console.log('[Lịch trực] his-guard phiên bản', CFG.VERSION);

  const SEL_ID = 'cboLANHDAOVIENID';
  const TXT_FILTER_ID = 'txtTKLANHDAOVIEN';
  const RA_KHOA_ID = 'txtTHOIGIANKETTHUC';
  const SAVE_BTNS = ['btnSave', 'btnKyCa', 'btnSaveRv', 'btnSaveCv'];
  const BTN_SELECTOR = SAVE_BTNS.map(id => '#' + id).join(',');

  let bypass = false;      // true khi extension tự bấm lại nút Lưu
  let busy = false;
  let acceptedKey = '';    // người dùng đã bấm "Đồng ý" cho lựa chọn này
  let lastBadgeKey = '';

  // ---------- Tiện ích ----------
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const vnDate = s => s.split('-').reverse().join('/');
  const norm = s => String(s || '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const nameOfOption = txt => { const i = txt.indexOf(' - '); return (i >= 0 ? txt.slice(i + 3) : txt).trim(); };
  const codeOfOption = txt => { const i = txt.indexOf(' - '); return i >= 0 ? txt.slice(0, i).trim() : ''; };
  const $ = id => document.getElementById(id);

  function parseVN(s) {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(s || '').trim());
    return m ? new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0) : null;
  }

  // Ngày trực cần kiểm tra (trước giờ giao ca thì tính ngày hôm trước)
  function dutyDate() {
    let d = (CFG.DUNG_GIO_RA_KHOA && parseVN($(RA_KHOA_ID)?.value)) || new Date();
    if (d.getHours() < CFG.GIO_GIAO_CA) d = new Date(d.getTime() - 86400000);
    return ymd(d);
  }

  // ---------- Lấy dữ liệu trực tiếp từ Supabase ----------
  const HEADERS = { apikey: CFG.SUPABASE_KEY, Authorization: 'Bearer ' + CFG.SUPABASE_KEY };
  const cacheBGD = new Map();
  const nameCache = new Map();
  const inList = arr => encodeURIComponent('(' + arr.map(v => `"${String(v).replace(/"/g, '')}"`).join(',') + ')');
  function addDays(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function normalizeDate(val) {
    if (!val) return '';
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
    const d = new Date(val);
    return isNaN(d) ? String(val).substring(0, 10) : ymd(d);
  }
  function isDutyShift(s) {
    const pc = (s.PhanCa || '24h').toLowerCase().trim();
    const tc = (s.TenCa || '').toLowerCase().trim();
    return !(pc === 'ngày' || pc === 'ngay' || tc.includes('chào cờ') || tc.includes('chao co') ||
      tc.includes('đóng dấu') || tc.includes('dong dau') || tc.includes('hành chính') || tc.includes('hc'));
  }
  async function rest(path) {
    const res = await fetch(`${CFG.SUPABASE_URL}/rest/v1/${path}`, { headers: HEADERS });
    if (!res.ok) { let m = ''; try { m = (await res.json()).message || ''; } catch (e) {} throw new Error('Máy chủ trả lỗi ' + res.status + (m ? ': ' + m : '')); }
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
  const send = async msg => {
    try { return { ok: true, data: await getBGD(msg.date) }; }
    catch (e) { return { ok: false, error: e.message }; }
  };

  // ---------- Kiểm tra ----------
  async function check() {
    const sel = $(SEL_ID);
    const date = dutyDate();
    if (!sel || !sel.value) return { status: 'empty', date };
    const opt = sel.options[sel.selectedIndex];
    const selectedName = nameOfOption(opt ? opt.text : '');
    const key = sel.value + '|' + date;

    const r = await send({ type: 'bgdOnDuty', date });
    if (!r.ok) return { status: 'error', date, key, error: r.error };
    const onDuty = [...new Set(r.data.map(s => s.HoTen))];
    if (!onDuty.length) return { status: 'noSchedule', date, key, selectedName };
    const ok = onDuty.some(n => norm(n) === norm(selectedName));
    return { status: ok ? 'ok' : 'notOnDuty', date, key, selectedName, onDuty };
  }

  // ---------- Dòng trạng thái dưới ô Lãnh đạo viện ----------
  function badge(r) {
    const sel = $(SEL_ID);
    if (!sel) return;
    let b = $('lt-ext-badge');
    if (!b) {
      b = document.createElement('div');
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
    if (r.status === 'empty' || !map[r.status]) { b.style.display = 'none'; return; }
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

  // ---------- Hộp thoại cảnh báo (Shadow DOM để không bị CSS của HIS ảnh hưởng) ----------
  function showModal(r, onContinue) {
    $('lt-ext-modal')?.remove();
    const host = document.createElement('div');
    host.id = 'lt-ext-modal';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        .ov{position:fixed;inset:0;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif}
        .bx{background:#fff;border-radius:10px;width:480px;max-width:92vw;box-shadow:0 20px 50px rgba(0,0,0,.35);overflow:hidden}
        .hd{background:#dc2626;color:#fff;padding:12px 16px;font-weight:bold;font-size:15px}
        .bd{padding:16px;font-size:14px;color:#1e293b;line-height:1.55}
        .bd b{color:#b91c1c}.duty{color:#047857 !important}
        .ft{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;padding:0 16px 16px}
        button{border:0;border-radius:6px;padding:8px 12px;font-size:13px;cursor:pointer;font-weight:bold}
        .fix{background:#059669;color:#fff}.go{background:#f59e0b;color:#fff}.no{background:#e2e8f0;color:#334155}
        small{color:#64748b}
      </style>
      <div class="ov"><div class="bx">
        <div class="hd">⚠ Lãnh đạo viện không có lịch trực</div>
        <div class="bd">
          Lãnh đạo viện đang chọn: <b></b><br>
          <span>không có trong lịch trực Ban Giám đốc ngày <strong></strong>.</span><br><br>
          Lãnh đạo trực ngày này: <b class="duty"></b><br><br>
          Bạn có muốn <u>tiếp tục</u> với lãnh đạo đã chọn không?<br>
          <small>(Ngày trực tính theo ô "Ra khoa lúc", trước ${CFG.GIO_GIAO_CA}h sáng tính là ca trực của ngày hôm trước)</small>
        </div>
        <div class="ft"></div>
      </div></div>`;
    const [bSel, bDuty] = root.querySelectorAll('.bd b');
    bSel.textContent = r.selectedName;
    bDuty.textContent = r.onDuty.join(', ');
    root.querySelector('.bd strong').textContent = vnDate(r.date);

    const ft = root.querySelector('.ft');
    const close = () => host.remove();
    const addBtn = (cls, text, fn) => {
      const b = document.createElement('button'); b.className = cls; b.textContent = text;
      b.onclick = () => { close(); fn(); }; ft.appendChild(b);
    };
    r.onDuty.forEach(n => addBtn('fix', `Sửa thành: ${n}`, () => fixLeader(n)));
    addBtn('go', 'Đồng ý, vẫn tiếp tục', () => { acceptedKey = r.key; onContinue(); });
    addBtn('no', 'Hủy', () => $(SEL_ID)?.focus());
    document.body.appendChild(host);
    root.querySelector('.fix')?.focus();
  }

  function toast(text) {
    const t = document.createElement('div');
    t.textContent = text;
    t.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#334155;color:#fff;padding:10px 14px;border-radius:6px;font:13px Arial;box-shadow:0 6px 20px rgba(0,0,0,.3)';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }

  // ---------- Đổi sang lãnh đạo đang trực ----------
  const findOption = (sel, name) => [...sel.options].find(o => o.value && norm(nameOfOption(o.text)) === norm(name));

  async function fixLeader(name) {
    const sel = $(SEL_ID);
    if (!sel) return;
    let opt = findOption(sel, name);
    if (!opt) { // Danh sách có thể đang bị lọc bởi ô tìm kiếm → xóa bộ lọc rồi tìm lại
      const txt = $(TXT_FILTER_ID);
      if (txt) {
        txt.value = '';
        ['input', 'keyup', 'change'].forEach(ev => txt.dispatchEvent(new Event(ev, { bubbles: true })));
        await new Promise(r => setTimeout(r, 300));
        opt = findOption(sel, name);
      }
    }
    if (!opt) { toast(`Không tìm thấy "${name}" trong danh sách Lãnh đạo viện, vui lòng chọn tay.`); return; }
    sel.value = opt.value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const txt = $(TXT_FILTER_ID);
    if (txt && codeOfOption(opt.text) && txt.value) txt.value = codeOfOption(opt.text);
    acceptedKey = '';
    await refreshBadge(true);
    sel.style.outline = '2px solid #059669';
    setTimeout(() => { sel.style.outline = ''; }, 2500);
    toast(`Đã đổi Lãnh đạo viện thành ${name}. Bạn có thể bấm Lưu hoặc Ký số, lưu & In.`);
  }

  // ---------- Chặn nút Lưu / Ký số / F4 ----------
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

  window.addEventListener('click', e => {
    if (bypass || !$(SEL_ID)) return;
    const btn = e.target.closest && e.target.closest(BTN_SELECTOR);
    if (!btn || btn.disabled) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    guard(() => clickWithBypass(btn));
  }, true);

  window.addEventListener('keydown', e => {
    if (bypass || e.key !== 'F4' || !$(SEL_ID)) return;
    const btn = $('btnSave');
    if (!btn) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    guard(() => clickWithBypass(btn));
  }, true);

  // ---------- Kiểm tra ngay khi mở trang / khi đổi lựa chọn ----------
  document.addEventListener('change', e => {
    if (e.target && (e.target.id === SEL_ID || e.target.id === RA_KHOA_ID)) refreshBadge(true);
  }, true);
  setInterval(() => refreshBadge(false), 2000); // bắt cả trường hợp HIS tự điền giá trị khi tải form
})();
