<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Lịch trực - BVĐKKV Cầu Ngang</title>
<!-- lichtruc-popup.html – ĐẶT TRÊN MÁY CHỦ. Sửa file này là popup trên mọi máy tự cập nhật. -->
<style>
* { box-sizing: border-box; }
body { width: 560px; min-height: 590px; margin: 0; font: 13px Arial, sans-serif; color: #1e293b; background: #f8fafc; }
.hidden { display: none !important; }
button { cursor: pointer; border: 0; border-radius: 6px; font-weight: bold; }
.ghost { background: #e2e8f0; color: #334155; padding: 5px 9px; }
.ghost:hover { background: #cbd5e1; }

#view-login { padding: 24px 36px; }
.brand { text-align: center; font-weight: bold; font-size: 18px; color: #0f766e; margin-bottom: 16px; }
.brand span { font-size: 13px; color: #64748b; font-weight: normal; }
#login-form label { display: block; margin: 8px 0 4px; font-weight: bold; }
#login-form input { width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 14px; }
#btn-login { width: 100%; margin-top: 14px; padding: 9px; background: #0d9488; color: #fff; font-size: 14px; }
.error { color: #dc2626; margin-top: 8px; text-align: center; }

.topbar { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; background: #37424a; color: #fff; border-bottom: 3px solid #14b8a6; }
.topbar small { color: #94a3b8; }
.controls { display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: #fff; border-bottom: 1px solid #e2e8f0; }
.controls #month-label { min-width: 110px; text-align: center; }
.controls select { margin-left: auto; padding: 5px; border: 1px solid #99f6e4; border-radius: 6px; background: #f0fdfa; max-width: 230px; }

.today { margin: 8px 12px; padding: 8px 10px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; line-height: 1.5; }
.today .t { font-weight: bold; color: #047857; }
.status { margin: 0 12px; color: #64748b; font-size: 12px; }

table { width: calc(100% - 24px); margin: 6px 12px 8px; border-collapse: collapse; background: #fff; }
th, td { border: 1px solid #e2e8f0; padding: 4px 6px; vertical-align: top; text-align: left; }
th { background: #f1f5f9; position: sticky; top: 0; }
.c-date { width: 70px; white-space: nowrap; }
tr.we td.c-date { color: #b45309; }
tr.now td { background: #fef9c3; }
.bgd { color: #0f766e; font-weight: bold; }
.role { color: #64748b; font-size: 11px; }
.footer { text-align: center; color: #94a3b8; font-size: 10px; padding: 4px 0 8px; }

</style>
</head>
<body>

  <!-- ĐĂNG NHẬP -->
  <div id="view-login" class="hidden">
    <div class="brand">LỊCH TRỰC<br><span>BVĐKKV Cầu Ngang</span></div>
    <form id="login-form">
      <label>Tài khoản</label>
      <input id="username" autocomplete="off" required>
      <label>Mật khẩu</label>
      <input id="password" type="password" required>
      <div id="login-error" class="error hidden"></div>
      <button type="submit" id="btn-login">Đăng nhập</button>
    </form>
  </div>

  <!-- LỊCH TRỰC -->
  <div id="view-main" class="hidden">
    <div class="topbar">
      <div><b id="user-name"></b><br><small id="user-role"></small></div>
      <div>
        <button id="btn-refresh" class="ghost" title="Tải lại">⟳</button>
        <button id="btn-logout" class="ghost">Đăng xuất</button>
      </div>
    </div>

    <div class="controls">
      <button id="prev" class="ghost">◀</button>
      <b id="month-label"></b>
      <button id="next" class="ghost">▶</button>
      <select id="sel-khoa"></select>
    </div>

    <div id="today" class="today"></div>
    <div id="status" class="status"></div>

    <table>
      <thead><tr><th class="c-date">Ngày</th><th>Ban Giám đốc</th><th id="th-khoa">Khoa</th></tr></thead>
      <tbody id="tbody"></tbody>
    </table>
    <div class="footer">Phần mềm nội bộ do Phòng CNTT phát triển · © 2026 Designed by Quốc Huy</div>
  </div>

  
<script>
const GIO_GIAO_CA = 7;
const BGD = 'BGD';
const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let user = null, khoaAll = [], cur = new Date();
cur = new Date(cur.getFullYear(), cur.getMonth(), 1);

// ===== Lấy dữ liệu trực tiếp từ Supabase =====
const SUPABASE_URL = 'https://api.benhviencaungang.com';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE';
const HEADERS = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY };
const inList = arr => encodeURIComponent('(' + arr.map(v => `"${String(v).replace(/"/g, '')}"`).join(',') + ')');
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
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: HEADERS });
  if (!res.ok) { let m = ''; try { m = (await res.json()).message || ''; } catch (e) {} throw new Error('Máy chủ trả lỗi ' + res.status + (m ? ': ' + m : '')); }
  return res.json();
}
async function restAll(path) {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const rows = await rest(`${path}&limit=1000&offset=${off}`);
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}
const nameCache = new Map();
const api = {
  async login({ username, password }) {
    const rows = await rest(`NhanVien?select=MaNV,HoTen,Username,Role,MaKhoa&Username=ilike.${encodeURIComponent(String(username).trim())}` +
      `&Password=eq.${encodeURIComponent(String(password).trim())}&limit=1`);
    if (!rows.length) throw new Error('Sai tài khoản hoặc mật khẩu!');
    const u = rows[0];
    u.KhoaList = u.MaKhoa ? String(u.MaKhoa).split(',').map(s => s.trim()).filter(Boolean) : [];
    return u;
  },
  async khoaList() {
    const rows = await rest('KhoaPhong?select=MaKhoa,TenKhoa&order=TenKhoa.asc');
    return rows.map(k => ({ MaKhoa: String(k.MaKhoa).trim(), TenKhoa: k.TenKhoa }));
  },
  async schedule({ maKhoa, year, month }) {
    const from = `${year}-${pad(month)}-01`;
    const to = month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`;
    const khoa = [...new Set([BGD, maKhoa].filter(Boolean))];
    const rows = await restAll(`ChiTietLichTruc?select=*&MaKhoa=in.${inList(khoa)}` +
      `&NgayTruc=gte.${from}&NgayTruc=lt.${to}&order=NgayTruc.asc`);
    const list = rows.map(r => ({ ...r, MaNV: String(r.MaNV).trim(), MaKhoa: String(r.MaKhoa).trim(),
      ChucDanh: String(r.ChucDanh || '').trim(), NgayTruc: normalizeDate(r.NgayTruc) })).filter(isDutyShift);
    const need = [...new Set(list.map(s => s.MaNV))].filter(id => !nameCache.has(id));
    for (let i = 0; i < need.length; i += 100) {
      const nv = await rest(`NhanVien?select=MaNV,HoTen&MaNV=in.${inList(need.slice(i, i + 100))}`);
      nv.forEach(n => nameCache.set(String(n.MaNV).trim(), String(n.HoTen || '').trim()));
    }
    list.forEach(s => { s.HoTen = nameCache.get(s.MaNV) || s.MaNV; });
    return list;
  },
  async clearCache() { nameCache.clear(); return true; }
};
const send = async msg => {
  try { return { ok: true, data: await api[msg.type](msg) }; }
  catch (e) { return { ok: false, error: e.message }; }
};
const store = { // lưu đăng nhập trên trình duyệt
  get: async k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set: async (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del: async k => { try { localStorage.removeItem(k); } catch (e) {} }
};

function dutyToday() {
  let d = new Date();
  if (d.getHours() < GIO_GIAO_CA) d = new Date(d.getTime() - 86400000);
  return ymd(d);
}

// ---------- Đăng nhập ----------
$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('btn-login'), err = $('login-error');
  err.classList.add('hidden'); btn.textContent = 'Đang kiểm tra...'; btn.disabled = true;
  const r = await send({ type: 'login', username: $('username').value, password: $('password').value });
  btn.textContent = 'Đăng nhập'; btn.disabled = false;
  if (!r.ok) { err.textContent = r.error; err.classList.remove('hidden'); return; }
  user = r.data;
  await store.set('ltUser', user);
  showMain();
});

$('btn-logout').onclick = async () => { await store.del('ltUser'); user = null; showLogin(); };
$('btn-refresh').onclick = async () => { await send({ type: 'clearCache' }); render(); };
$('prev').onclick = () => { cur.setMonth(cur.getMonth() - 1); render(); };
$('next').onclick = () => { cur.setMonth(cur.getMonth() + 1); render(); };
$('sel-khoa').onchange = async () => { await store.set('ltKhoa', $('sel-khoa').value); render(); };

function showLogin() { $('view-main').classList.add('hidden'); $('view-login').classList.remove('hidden'); }

async function showMain() {
  $('view-login').classList.add('hidden');
  $('view-main').classList.remove('hidden');
  $('user-name').textContent = user.HoTen || user.Username;
  $('user-role').textContent = user.Role || '';

  const r = await send({ type: 'khoaList' });
  khoaAll = r.ok ? r.data : [];
  // Admin KHTH xem được mọi khoa, còn lại chỉ khoa của tài khoản
  let ds = user.Role === 'Admin_KHTH' ? khoaAll : khoaAll.filter(k => user.KhoaList.includes(k.MaKhoa));
  if (!ds.length) ds = user.KhoaList.map(k => ({ MaKhoa: k, TenKhoa: k }));
  ds = ds.filter(k => k.MaKhoa !== BGD);
  $('sel-khoa').innerHTML = ds.map(k => `<option value="${esc(k.MaKhoa)}">${esc(k.TenKhoa)}</option>`).join('');
  $('sel-khoa').classList.toggle('hidden', ds.length <= 1);
  const saved = await store.get('ltKhoa');
  if (saved && ds.some(k => k.MaKhoa === saved)) $('sel-khoa').value = saved;
  render();
}

// ---------- Hiển thị lịch ----------
const fmtPerson = s => `${esc(s.HoTen)}${s.ChucDanh ? ` <span class="role">(${esc(s.ChucDanh)})</span>` : ''}` +
  ((s.PhanCa || '').toLowerCase().startsWith('đ') || (s.PhanCa || '').toLowerCase() === 'dem' ? ' <span class="role">[Đêm]</span>' : '');

async function render() {
  const maKhoa = $('sel-khoa').value || user.KhoaList[0] || '';
  const tenKhoa = khoaAll.find(k => k.MaKhoa === maKhoa)?.TenKhoa || maKhoa || 'Khoa';
  const y = cur.getFullYear(), m = cur.getMonth() + 1;
  $('month-label').textContent = `Tháng ${pad(m)}/${y}`;
  $('th-khoa').textContent = tenKhoa;
  $('status').textContent = 'Đang tải lịch trực...';
  $('tbody').innerHTML = '';

  const r = await send({ type: 'schedule', maKhoa, year: y, month: m });
  if (!r.ok) { $('status').textContent = 'Lỗi: ' + r.error; return; }
  $('status').textContent = '';

  const byDay = {};
  r.data.forEach(s => {
    const d = byDay[s.NgayTruc] ||= { bgd: [], khoa: [] };
    const list = s.MaKhoa === BGD ? d.bgd : d.khoa;
    if (!list.some(x => x.MaNV === s.MaNV && x.PhanCa === s.PhanCa)) list.push(s);
  });

  const today = dutyToday();
  const last = new Date(y, m, 0).getDate();
  let html = '';
  for (let day = 1; day <= last; day++) {
    const date = `${y}-${pad(m)}-${pad(day)}`;
    const dow = new Date(y, m - 1, day).getDay();
    const d = byDay[date] || { bgd: [], khoa: [] };
    html += `<tr class="${dow === 0 || dow === 6 ? 'we' : ''} ${date === today ? 'now' : ''}" ${date === today ? 'id="row-today"' : ''}>
      <td class="c-date">${THU[dow]} ${pad(day)}/${pad(m)}</td>
      <td class="bgd">${d.bgd.map(fmtPerson).join('<br>') || '—'}</td>
      <td>${d.khoa.map(fmtPerson).join('<br>') || '—'}</td></tr>`;
  }
  $('tbody').innerHTML = html;

  // Khung "Hôm nay"
  const t = byDay[today];
  const [ty, tm, td] = today.split('-');
  if (+ty === y && +tm === m) {
    $('today').classList.remove('hidden');
    $('today').innerHTML = `<span class="t">Đang trực (ngày ${td}/${tm}/${ty}):</span><br>
      Ban Giám đốc: <b>${t && t.bgd.length ? t.bgd.map(s => esc(s.HoTen)).join(', ') : 'chưa có lịch'}</b><br>
      ${esc(tenKhoa)}: ${t && t.khoa.length ? t.khoa.map(fmtPerson).join(', ') : 'chưa có lịch'}`;
    document.getElementById('row-today')?.scrollIntoView({ block: 'center' });
  } else {
    $('today').classList.add('hidden');
  }
}

// ---------- Khởi động ----------
(async () => {
  user = await store.get('ltUser');
  if (user) showMain(); else showLogin();
})();

</script>
</body>
</html>
