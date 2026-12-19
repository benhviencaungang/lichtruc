// =====================================================================
// his-guard.js – ĐẶT TRÊN GITHUB (thư mục ext). Sửa file này là mọi máy
// tự cập nhật (tối đa ~5 phút). Nhớ tăng VERSION mỗi lần sửa.
// Chức năng trên form HIS:
//  1. Lãnh đạo viện (#cboLANHDAOVIENID): phải có trong lịch trực Ban Giám đốc.
//  2. Lãnh đạo khoa (#cboLANHDAOKHOAID): hiện toàn bộ bác sĩ của khoa, đánh dấu
//     ai trực hôm nay / hôm qua; chọn người trực hôm qua (đã hết ca 7h) → cảnh báo.
// =====================================================================
(() => {
  const CFG = {
    VERSION: '3.10.3',
    SUPABASE_URL: 'https://api.benhviencaungang.com',
    SUPABASE_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk3MTQyNTc5LCJleHAiOjE5NTQ4MjI1Nzl9.d-EBkd1Suj8XakptGCxs6EPGRYEnsxSe0zhjTGwiS5w',
    MA_KHOA_BGD: 'BGD',          // Mã khoa Ban Giám đốc
    GIO_GIAO_CA: 7,              // Trước 7h sáng tính là ca trực ngày hôm trước
    DUNG_GIO_RA_KHOA: true,      // Lấy giờ theo ô "Ra khoa lúc" (trống thì lấy giờ hiện tại)
    GIO_HET_HANH_CHINH: 17,      // Từ 17h đến 7h sáng: CHỈ được chọn BS trực, chọn người khác bị chặn hẳn
    CANH_BAO_RA_TRUC: true,      // Sau khi đăng nhập: người trực hôm qua (hôm nay ra trực) → hiện thông báo lớn
    GIAY_CHO_DONG: 5,            // Số giây phải đợi trước khi bấm được "Đã đọc và đóng"
    // Người có quy tắc riêng (ô Lãnh đạo viện / Lãnh đạo khoa / Thủ trưởng):
    //  - tại khoa của mình: chọn bình thường;
    //  - khoa khác: KHÔNG chọn trong giờ hành chính; ngoài giờ hành chính chỉ chọn được vào ngày người đó TRỰC.
    CHI_CHON_TAI_KHOA: [
      { ten: 'Lê Thị Hạnh Dung', khoa: ['nhi'], tenKhoa: 'Khoa Nhi' }
    ],
    GIO_HANH_CHINH: [[7, 11], [13, 17]],   // 7h00–11h00 và 13h00–17h00 (tính cả phút cuối: 17h00 vẫn là giờ hành chính, từ 17h01 là ngoài giờ)
    // Khoa tạm chưa áp dụng kiểm tra lịch trực (vẫn đăng nhập, dùng HIS bình thường; chỉ hiện ghi chú nhỏ)
    KHOA_TAM_DUNG: ['san', 'gay me', 'gmhs'],   // so theo tên khoa: "Khoa Phụ Sản", "Khoa Phẫu thuật - Gây mê hồi sức"...
    GHI_CHU_TAM_DUNG: 'Hiện tại chưa thực hiện ở 2 khoa Sản và Gây mê. Lý do: hiện tại đang tìm thông tin sửa duyệt máu! Anh/chị 2 khoa này tự kiểm tra, xem bác sĩ nào trực và điền vào hệ thống (phần mềm không hiển thị lịch trực), thao tác chọn thủ công vẫn bình thường.'
  };
  if (window.__ltGuardLoaded) return;
  window.__ltGuardLoaded = true;
  console.log('[Lịch trực] his-guard phiên bản', CFG.VERSION, '-', location.href);

  const RA_KHOA_ID = 'txtTHOIGIANKETTHUC';
  const BTN_SELECTOR = ['btnSave', 'btnKyCa', 'btnSaveRv', 'btnSaveCv'].map(id => '#' + id).join(',');
  const FIELDS = {
    bgd: { sel: 'cboLANHDAOVIENID', txt: 'txtTKLANHDAOVIEN', label: 'Lãnh đạo viện', who: 'Lãnh đạo', title: 'Lãnh đạo viện', bgd: true },
    ldk: { sel: 'cboLANHDAOKHOAID', txt: 'txtTKLANHDAOKHOA', label: 'Lãnh đạo khoa', who: 'BS', title: 'Bác sĩ' },
    ttr: { sel: 'cboTTRUONG_DVI', txt: '', label: 'Thủ trưởng CSYT', who: 'Lãnh đạo', title: 'Thủ trưởng CSYT', bgd: true },
    // Người tạo phiếu: danh sách toàn viện dạng "Họ tên - Khoa" → chỉ cảnh báo người đang RA TRỰC
    ntp: { sel: 'cboNGUOITAOPHIEU', txt: 'txtTKNGTAO', label: 'Người tạo phiếu', who: '', title: 'Người tạo phiếu', raTruc: true }
  };
  // Tên trong ô: các ô lãnh đạo dạng "MÃ - Họ tên"; ô người tạo phiếu dạng "Họ tên - Khoa"
  const nameBeforeDash = t => { const i = t.indexOf(' - '); return (i >= 0 ? t.slice(0, i) : t).trim().replace(/^(BS|BSCKI|BSCKII|ThS|TS|DS|ĐD|KTV)\.?\s+/i, ''); };
  const deptAfterDash = t => { const i = t.indexOf(' - '); return i >= 0 ? t.slice(i + 3).trim() : ''; };
  const optName = (f, t) => FIELDS[f].raTruc ? nameBeforeDash(t) : nameOfOption(t);
  const KEYS = Object.keys(FIELDS);
  const isBlankOpt = o => !o || !o.value || o.value === '-1';   // "Chọn" có value rỗng hoặc -1

  // ---------- Tiện ích ----------
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const vn = s => s.split('-').reverse().join('/');
  const vnShort = s => s.split('-').reverse().slice(0, 2).join('/');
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

  // ---------- Dữ liệu từ Supabase (có cache) ----------
  // Đọc qua các hàm dữ liệu tối thiểu (guard_*) — không đọc thẳng bảng (đã bật RLS)
  const HEADERS = { apikey: CFG.SUPABASE_KEY, Authorization: 'Bearer ' + CFG.SUPABASE_KEY, 'Content-Type': 'application/json' };
  const cache = new Map();
  async function cached(key, ttl, fn) {
    const c = cache.get(key);
    if (c && Date.now() - c.t < ttl) return c.v;
    const v = await fn();
    cache.set(key, { t: Date.now(), v });
    return v;
  }
  async function rpc(fn, args, off) {
    const res = await fetch(`${CFG.SUPABASE_URL}/rest/v1/rpc/${fn}?limit=1000&offset=${off || 0}`,
      { method: 'POST', headers: HEADERS, body: JSON.stringify(args || {}) });
    if (!res.ok) {
      let m = ''; try { m = (await res.json()).message || ''; } catch (e) { }
      throw new Error('Máy chủ trả lỗi ' + res.status + (m ? ': ' + m : ''));
    }
    return res.json();
  }
  async function rpcAll(fn, args) {
    const out = [];
    for (let off = 0; ; off += 1000) {
      const rows = await rpc(fn, args, off);
      out.push(...rows);
      if (rows.length < 1000) break;
    }
    return out;
  }
  // Toàn bộ nhân viên (tên + khoa), cache 30 phút
  const getNV = () => cached('nv', 1800000, async () => {
    const rows = await rpcAll('guard_nhanvien');
    return rows.map(r => ({
      MaNV: String(r.MaNV).trim(), HoTen: String(r.HoTen || '').trim(),
      KhoaList: String(r.MaKhoa || '').split(',').map(s => s.trim()).filter(Boolean)
    }));
  });
  const getKhoa = () => cached('khoa', 1800000, () => rpcAll('guard_khoa'));
  // Lịch trực (chỉ ca trực) của 1 khoa trong khoảng [from, toExcl)
  const getShifts = (maKhoa, from, toExcl) => cached(`ca_${maKhoa}_${from}_${toExcl}`, 180000, async () => {
    const [rows, nv] = await Promise.all([
      rpcAll('guard_lichtruc', { p_from: from, p_to: toExcl, p_khoa: [maKhoa] }),
      getNV()
    ]);
    const names = new Map(nv.map(n => [n.MaNV, n.HoTen]));
    return rows.map(r => ({ ...r, MaNV: String(r.MaNV).trim(), NgayTruc: normalizeDate(r.NgayTruc) }))
      .filter(isDutyShift)
      .map(s => ({ ...s, HoTen: names.get(s.MaNV) || s.MaNV }));
  });
  // Toàn viện: ai trực hôm qua mà hôm nay không trực → RA TRỰC hôm nay. Trả về Set MaNV
  const getRaTrucToanVien = today => cached('ratruc_' + today, 180000, async () => {
    const yest = addDays(today, -1);
    const rows = await rpcAll('guard_lichtruc', { p_from: yest, p_to: addDays(today, 1) });
    const y = new Set(), t = new Set();
    rows.map(r => ({ ...r, MaNV: String(r.MaNV).trim(), NgayTruc: normalizeDate(r.NgayTruc) })).filter(isDutyShift)
      .forEach(r => { if (r.NgayTruc === yest) y.add(r.MaNV); else if (r.NgayTruc === today) t.add(r.MaNV); });
    return new Set([...y].filter(id => !t.has(id)));
  });

  // Tên khoa đang đăng nhập HIS (thanh dưới cùng), tìm ở trang hiện tại rồi trang ngoài cùng
  function deptHIS(doc) {
    const lay = d => { try { return (d && d.getElementById('footer-content-deptname')?.textContent || '').trim(); } catch (e) { return ''; } };
    let t = lay(doc);
    if (!t) { try { t = lay(doc.defaultView.top.document); } catch (e) { } }
    return t;
  }
  // So từ trong tên khoa (đã bỏ dấu): 'san' khớp "Khoa Phụ Sản" nhưng không khớp "Khoa Sàng lọc"...
  const coTu = (ten, tu) => (' ' + norm(ten).replace(/[^a-z0-9]+/g, ' ') + ' ').includes(' ' + tu + ' ');
  const laKhoaTamDung = ten => !!ten && CFG.KHOA_TAM_DUNG.some(tu => coTu(ten, tu));

  // Tự nhận ra khoa từ danh sách bác sĩ trong ô Lãnh đạo khoa
  async function detectKhoa(optNames) {
    const nv = await getNV();
    const want = new Set(optNames.map(norm));
    const votes = {};
    nv.forEach(n => {
      if (!want.has(norm(n.HoTen))) return;
      n.KhoaList.forEach(k => { if (k !== CFG.MA_KHOA_BGD) votes[k] = (votes[k] || 0) + 1; });
    });
    const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : '';
  }

  // =================================================================
  // Gắn bộ kiểm tra vào 1 trang (trang chính hoặc khung iframe chứa form)
  // =================================================================
  function attach(doc) {
    const view = doc.defaultView;
    const $ = id => doc.getElementById(id);
    let bypass = false, busy = false;
    const accepted = {}, lastKey = {};
    console.log('[Lịch trực] Đã gắn kiểm tra vào form');

    function refTime() { return (CFG.DUNG_GIO_RA_KHOA && parseVN($(RA_KHOA_ID)?.value)) || new Date(); }
    function dutyDate() {
      let d = refTime();
      if (d.getHours() < CFG.GIO_GIAO_CA) d = new Date(d.getTime() - 86400000);
      return ymd(d);
    }
    const selectedName = sel => { const o = sel.options[sel.selectedIndex]; return isBlankOpt(o) ? '' : nameOfOption(o.text); };

    // ---------- Kiểm tra 1 ô (Lãnh đạo viện: lịch BGD; Lãnh đạo khoa: lịch của khoa) ----------
    const isAfterHours = () => { const h = refTime().getHours(); return h >= CFG.GIO_HET_HANH_CHINH || h < CFG.GIO_GIAO_CA; };
    async function checkField(f) {
      const F = FIELDS[f];
      const sel = $(F.sel);
      if (!sel) return null;
      const date = dutyDate(), prev = addDays(date, -1);
      const optNames = [...sel.options].filter(o => !isBlankOpt(o)).map(o => nameOfOption(o.text));
      const name = selectedName(sel);
      const after = isAfterHours();
      const key = sel.value + '|' + date + '|' + (after ? 'dem' : 'ngay');
      const W = F.who;
      try {
        let maKhoa, tenKhoa;
        // Khoa đang làm việc: theo khoa đăng nhập HIS; ô Lãnh đạo khoa thì thêm khoa nhận ra từ danh sách bác sĩ
        const khoaDN = deptHIS(doc);
        let khoaForm = '';
        if (!F.bgd) {
          const ma = await detectKhoa(optNames);
          if (ma) { const khoa = await getKhoa(); khoaForm = (khoa.find(k => String(k.MaKhoa).trim() === ma) || {}).TenKhoa || ''; }
        }
        // 0) Khoa Sản, Gây mê: TẮT HOÀN TOÀN (không kiểm tra, không chặn, không bảng trực) – chỉ hiện ghi chú nhỏ
        if (laKhoaTamDung(khoaDN) || laKhoaTamDung(khoaForm)) return { status: 'info', key, text: 'ⓘ ' + CFG.GHI_CHU_TAM_DUNG };
        // 1) Người có quy tắc riêng (vd: Lê Thị Hạnh Dung): khoa khác Khoa Nhi -> không chọn trong giờ hành chính,
        //    ngoài giờ hành chính chỉ được chọn vào ngày đang trực
        const luat = name && CFG.CHI_CHON_TAI_KHOA.find(x => norm(x.ten) === norm(name));
        if (luat) {
          const cacKhoa = [khoaDN, khoaForm].filter(Boolean);
          const dungKhoa = cacKhoa.some(t => luat.khoa.some(tu => coTu(t, tu)));
          if (cacKhoa.length && !dungKhoa) {
            const tg = refTime(), phut = tg.getHours() * 60 + tg.getMinutes();
            const hhmm = `${pad(tg.getHours())}h${pad(tg.getMinutes())}`;
            const trongHC = CFG.GIO_HANH_CHINH.some(([a, b]) => phut >= a * 60 && phut <= b * 60);
            const hcTxt = CFG.GIO_HANH_CHINH.map(([a, b]) => `${a}h00–${b}h00`).join(', ');
            const nv = await getNV();
            const ids = nv.filter(n => norm(n.HoTen) === norm(name)).map(n => n.MaNV);
            const rows = ids.length ? await rpcAll('guard_lichtruc', { p_from: date, p_to: addDays(date, 1), p_manv: ids }) : [];
            const dangTruc = rows.map(r => ({ ...r, NgayTruc: normalizeDate(r.NgayTruc) })).filter(isDutyShift).some(r => r.NgayTruc === date);
            const quyTac = `Quy tắc: ngoài ${luat.tenKhoa}, không chọn ${name} trong giờ hành chính (${hcTxt}); ngoài giờ hành chính chỉ chọn được vào ngày ${name} trực.`;
            const k2 = sel.value + '|' + date + '|' + (trongHC ? 'hc' : 'ngoai') + '|' + (dangTruc ? 'truc' : 'khong');
            if (!trongHC && dangTruc) return { status: 'ok', key: k2,
              text: `✔ ${name} trực ngày ${vn(date)}, lúc ${hhmm} ngoài giờ hành chính – được chọn. ${quyTac}` };
            const lyDo = trongHC ? `Đang trong giờ hành chính (${hhmm})` : `${name} không có lịch trực ngày ${vn(date)}`;
            return {
              status: 'deny', key: k2,
              text: `⛔ ${lyDo} – không được chọn ${name} ở ${cacKhoa[0]}. ${quyTac}`,
              modal: { hard: true, title: `⛔ Không được chọn ${name}`,
                lines: [[`${F.label} đang chọn: `, name, 'red'], [`Khoa hiện tại: `, cacKhoa[0], 'red'], [`${lyDo}.`],
                  [`Ngoài ${luat.tenKhoa}: không chọn trong giờ hành chính (${hcTxt}); ngoài giờ hành chính chỉ chọn được vào ngày ${name} trực.`]],
                fixes: [] }
            };
          }
        }

        if (F.bgd) { maKhoa = CFG.MA_KHOA_BGD; tenKhoa = 'Ban Giám đốc'; }
        else {
          maKhoa = await detectKhoa(optNames);
          if (!maKhoa) return { status: name ? 'info' : 'empty', key, text: 'ⓘ Không nhận ra khoa từ danh sách bác sĩ (tên trên HIS và phần mềm lịch trực khác nhau?)' };
          tenKhoa = khoaForm || maKhoa;
        }
        const shifts = await getShifts(maKhoa, prev, addDays(date, 1));
        const inSelect = new Set(optNames.map(norm));
        const has = (list, n) => list.some(x => norm(x) === norm(n));
        const on = dd => [...new Set(shifts.filter(s => s.NgayTruc === dd && inSelect.has(norm(s.HoTen))).map(s => s.HoTen))];
        const today = on(date), yest = on(prev).filter(n => !has(today, n));
        const panel = { f, tenKhoa, date, prev, today, yest, optNames, after };

        if (!name) return { status: 'empty', panel };
        if (has(today, name)) return { status: 'ok', key, panel, text: `✔ ${W} ${name} đang trực ngày ${vn(date)}` };
        if (!today.length) return { status: 'info', key, panel, text: `ⓘ Chưa có lịch trực ${tenKhoa} ngày ${vn(date)}` };

        const nowTxt = today.join(', ');
        const wasYest = has(yest, name);
        const why = wasYest ? `trực ngày ${vn(prev)}, đã hết ca lúc ${CFG.GIO_GIAO_CA}h` : `không có lịch trực ngày ${vn(date)}`;

        // Từ 18h đến 7h sáng: chỉ người trực được chọn → CHẶN HẲN
        if (after) return {
          status: 'deny', key, panel,
          text: `⛔ Sau ${CFG.GIO_HET_HANH_CHINH}h chỉ được chọn ${W} trực (${nowTxt}). ${W} ${name} ${why} – KHÔNG CHO PHÉP.`,
          modal: {
            hard: true,
            title: `⛔ ${F.title} không trực – không cho phép`,
            lines: [[`${F.label} đang chọn: `, name, 'red'], [`${why}.`],
              [`Từ ${CFG.GIO_HET_HANH_CHINH}h đến ${CFG.GIO_GIAO_CA}h sáng chỉ được chọn ${W} trực: `, nowTxt, 'green']],
            fixes: today
          }
        };
        if (wasYest) return {
          status: 'block', key, panel,
          text: `⚠ ${W} ${name} trực ngày ${vn(prev)}, ĐÃ HẾT CA lúc ${CFG.GIO_GIAO_CA}h. ${W} đang trực: ${nowTxt}`,
          modal: {
            title: `⚠ ${F.title} đã hết ca trực`,
            lines: [[`${F.label} đang chọn: `, name, 'red'],
              [`trực ngày ${vn(prev)} và đã hết ca lúc ${CFG.GIO_GIAO_CA}h sáng ngày ${vn(date)}.`],
              [`${F.title} đang trực: `, nowTxt, 'green']],
            fixes: today
          }
        };
        return {
          status: 'warn', key, panel,
          text: `ⓘ ${W} ${name} không trực ngày ${vn(date)} – chỉ được chọn đến ${CFG.GIO_HET_HANH_CHINH}h. ${W} đang trực: ${nowTxt}`
        };
      } catch (e) { return { status: 'error', key, text: `ⓘ Không tải được lịch trực (${e.message})` }; }
    }
    // ---------- Người tạo phiếu: cảnh báo người đang RA TRỰC (dò toàn viện) ----------
    async function checkNguoiTaoPhieu() {
      const f = 'ntp', sel = $(FIELDS[f].sel);
      if (!sel) return null;
      const now = new Date();
      const today = ymd(now), yest = addDays(today, -1);
      const o = sel.options[sel.selectedIndex];
      const name = isBlankOpt(o) ? '' : optName(f, o.text);
      const dept = isBlankOpt(o) ? '' : deptAfterDash(o.text);
      const key = sel.value + '|' + today;
      if (laKhoaTamDung(deptHIS(doc))) return { status: 'info', key, text: 'ⓘ ' + CFG.GHI_CHU_TAM_DUNG };
      if (now.getHours() < CFG.GIO_GIAO_CA) return { status: 'empty', key };   // trước 7h chưa có ai ra trực
      try {
        const [ra, nv, khoa] = await Promise.all([getRaTrucToanVien(today), getNV(), getKhoa()]);
        // Một dòng "Họ tên - Khoa" có đang ra trực không (trùng tên → ưu tiên đúng khoa)
        const isRa = text => {
          const n = optName(f, text), d = deptAfterDash(text);
          let cands = nv.filter(x => norm(x.HoTen) === norm(n));
          if (cands.length > 1 && d) {
            const k = khoa.find(x => norm(x.TenKhoa) === norm(d));
            const same = k ? cands.filter(x => x.KhoaList.includes(String(k.MaKhoa).trim())) : [];
            if (same.length) cands = same;
          }
          return cands.some(x => ra.has(x.MaNV));
        };
        const list = [];
        [...sel.options].forEach(op => {
          if (isBlankOpt(op)) return;
          const r = isRa(op.text);
          // Tô đỏ ngay trong danh sách xổ xuống
          op.style.color = r ? '#b91c1c' : '';
          op.style.backgroundColor = r ? '#fee2e2' : '';
          op.style.fontWeight = r ? 'bold' : '';
          if (r) list.push({ name: optName(f, op.text), dept: deptAfterDash(op.text) });
        });
        const panel = { f, raMode: true, today, list };
        if (!name) return { status: 'empty', panel };
        if (!isRa(o.text)) return { status: 'ok', key, panel, text: `✔ ${name} không ra trực hôm nay` };
        return {
          status: 'block', key, panel,
          text: `⚠ ${name}${dept ? ' (' + dept + ')' : ''} hôm nay RA TRỰC – không nên chọn làm người tạo phiếu`,
          modal: {
            title: '⚠ Người tạo phiếu đang RA TRỰC',
            lines: [['Người tạo phiếu đang chọn: ', name + (dept ? ' – ' + dept : ''), 'red'],
              [`đã trực ngày ${vn(yest)}, hôm nay ${vn(today)} là ngày RA TRỰC.`],
              ['Chọn người ra trực làm người tạo phiếu có thể bị BHXH ', 'XUẤT TOÁN', 'red'],
              ['Vui lòng chọn người khác.']],
            fixes: []
          }
        };
      } catch (e) { return { status: 'error', key, text: `ⓘ Không tải được lịch trực (${e.message})` }; }
    }

    const CHECKS = Object.fromEntries(KEYS.map(k => [k, () => FIELDS[k].raTruc ? checkNguoiTaoPhieu() : checkField(k)]));

    // ---------- Dòng trạng thái + bảng bác sĩ ----------
    const COLORS = { deny: ['#fff', '#b91c1c'], ok: ['#065f46', '#d1fae5'], block: ['#991b1b', '#fee2e2'], warn: ['#92400e', '#fef3c7'], info: ['#475569', '#f1f5f9'], error: ['#475569', '#f1f5f9'] };
    function ensureBox(f, id) {
      const sel = $(FIELDS[f].sel);
      let el = $(id);
      if (!el && sel) {
        el = doc.createElement('div');
        el.id = id;
        el.style.cssText = 'clear:both;font-size:11px;line-height:1.35;margin-top:2px;padding:2px 6px;border-radius:3px;font-weight:600;font-family:Arial,sans-serif;';
        sel.parentElement.appendChild(el);
      }
      return el;
    }
    function render(f, r) {
      if (!r) return;
      const b = ensureBox(f, 'lt-badge-' + f);
      if (b) {
        if (!r.text || !COLORS[r.status]) b.style.display = 'none';
        else { const [c, bg] = COLORS[r.status]; b.style.display = 'block'; b.style.color = c; b.style.background = bg; b.textContent = r.text; }
      }
      if (r.panel) (r.panel.raMode ? renderRaPanel : renderPanel)(r.panel);
      else { const pn = $('lt-panel-' + f); if (pn) pn.style.display = 'none'; }
    }
    function renderRaPanel(p) {
      const box = ensureBox(p.f, 'lt-panel-' + p.f);
      if (!box) return;
      box.style.cssText += ';background:#fff7ed;border:1px solid #fdba74;font-weight:normal;color:#1e293b;margin-top:3px;max-height:90px;overflow:auto;';
      box.textContent = '';
      const head = doc.createElement('div');
      head.style.cssText = 'font-weight:bold;margin-bottom:2px;color:#9a3412;';
      head.textContent = p.list.length
        ? `⚠ Ra trực hôm nay ${vnShort(p.today)} – không nên chọn làm người tạo phiếu (${p.list.length} người, tô đỏ trong danh sách):`
        : `✔ Hôm nay ${vnShort(p.today)} không có ai trong danh sách đang ra trực`;
      box.appendChild(head);
      p.list.forEach(x => {
        const chip = doc.createElement('span');
        chip.textContent = x.name + (x.dept ? ' – ' + x.dept : '');
        chip.style.cssText = 'display:inline-block;margin:2px 3px 0 0;padding:1px 6px;border-radius:10px;background:#fee2e2;color:#991b1b;border:1px solid #fca5a5;';
        box.appendChild(chip);
      });
    }
    function renderPanel(p) {
      const W = FIELDS[p.f].who;
      const box = ensureBox(p.f, 'lt-panel-' + p.f);
      if (!box) return;
      box.style.cssText += ';background:#f8fafc;border:1px solid #cbd5e1;font-weight:normal;color:#1e293b;margin-top:3px;';
      box.textContent = '';
      const head = doc.createElement('div');
      head.style.cssText = 'font-weight:bold;margin-bottom:2px;';
      head.textContent = `${FIELDS[p.f].bgd ? 'Ban Giám đốc' : 'Bác sĩ ' + p.tenKhoa} — trực ${vnShort(p.date)}: ${p.today.join(', ') || 'chưa có lịch'}` +
        (p.after ? `  (sau ${CFG.GIO_HET_HANH_CHINH}h chỉ được chọn ${W} trực)` : '');
      if (p.after) head.style.color = '#b91c1c';
      box.appendChild(head);
      const has = (list, n) => list.some(x => norm(x) === norm(n));
      p.optNames.forEach(n => {
        const chip = doc.createElement('span');
        let tag, css;
        if (has(p.today, n)) { tag = ' ★ trực hôm nay'; css = 'background:#059669;color:#fff;border:1px solid #059669;font-weight:bold;'; }
        else if (has(p.yest, n)) { tag = ` · trực ${vnShort(p.prev)}, hết ca ${CFG.GIO_GIAO_CA}h`; css = 'background:#ffedd5;color:#9a3412;border:1px solid #fdba74;'; }
        else { tag = ' · không trực'; css = 'background:#fff;color:#64748b;border:1px solid #cbd5e1;'; }
        if (p.after && !has(p.today, n)) css += 'opacity:.55;text-decoration:line-through;';
        chip.textContent = n + tag;
        chip.title = p.after && !has(p.today, n) ? 'Sau giờ hành chính không được chọn' : 'Bấm để chọn ' + n;
        chip.style.cssText = 'display:inline-block;margin:2px 3px 0 0;padding:1px 6px;border-radius:10px;cursor:pointer;' + css;
        chip.onclick = () => fixField(p.f, n, false);
        box.appendChild(chip);
      });
    }
    async function refresh(f, force) {
      const sel = $(FIELDS[f].sel);
      if (!sel) return null;
      const k = sel.value + '|' + dutyDate() + '|' + sel.options.length;
      if (!force && k === lastKey[f]) return null;
      lastKey[f] = k;
      const r = await CHECKS[f]();
      render(f, r);
      return r;
    }

    function toast(text) {
      const t = doc.createElement('div');
      t.textContent = text;
      t.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#334155;color:#fff;padding:10px 14px;border-radius:6px;font:13px Arial;box-shadow:0 6px 20px rgba(0,0,0,.3)';
      doc.body.appendChild(t);
      setTimeout(() => t.remove(), 4000);
    }

    // ---------- Hộp cảnh báo: trả về 'continue' | 'fix' | 'cancel' ----------
    function askModal(f, m) {
      return new Promise(resolve => {
        $('lt-ext-modal')?.remove();
        const host = doc.createElement('div');
        host.id = 'lt-ext-modal';
        host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = `
          <style>
            .ov{position:fixed;inset:0;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif}
            .bx{background:#fff;border-radius:10px;width:500px;max-width:92vw;box-shadow:0 20px 50px rgba(0,0,0,.35);overflow:hidden}
            .hd{background:#dc2626;color:#fff;padding:12px 16px;font-weight:bold;font-size:15px}
            .bd{padding:16px;font-size:14px;color:#1e293b;line-height:1.6}
            .red{color:#b91c1c;font-weight:bold}.green{color:#047857;font-weight:bold}
            .ft{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;padding:0 16px 16px}
            button{border:0;border-radius:6px;padding:8px 12px;font-size:13px;cursor:pointer;font-weight:bold}
            .fix{background:#059669;color:#fff}.go{background:#f59e0b;color:#fff}.no{background:#e2e8f0;color:#334155}
            small{color:#64748b}
          </style>
          <div class="ov"><div class="bx"><div class="hd"></div><div class="bd"></div><div class="ft"></div></div></div>`;
        root.querySelector('.hd').textContent = m.title;
        const bd = root.querySelector('.bd');
        m.lines.forEach(([a, b, cls]) => {
          const p = doc.createElement('div');
          p.appendChild(doc.createTextNode(a));
          if (b) { const s = doc.createElement('span'); s.className = cls || ''; s.textContent = b; p.appendChild(s); }
          bd.appendChild(p);
        });
        const q = doc.createElement('div');
        q.innerHTML = (m.hard ? '<br><b style="color:#b91c1c">Không được phép lưu với người này. Vui lòng chọn bác sĩ trực.</b>'
          : '<br>Bạn có muốn <u>tiếp tục</u> với người đã chọn không?') +
          `<br><small>(Tính theo giờ ở ô "Ra khoa lúc"; trước ${CFG.GIO_GIAO_CA}h sáng tính là ca trực ngày hôm trước)</small>`;
        bd.appendChild(q);
        const ft = root.querySelector('.ft');
        const add = (cls, text, val, fn) => {
          const b = doc.createElement('button'); b.className = cls; b.textContent = text;
          b.onclick = async () => { host.remove(); if (fn) await fn(); resolve(val); };
          ft.appendChild(b);
        };
        (m.fixes || []).forEach(n => add('fix', `Sửa thành: ${n}`, 'fix', () => fixField(f, n, true)));
        if (!m.hard) add('go', 'Đồng ý, vẫn tiếp tục', 'continue');
        add('no', m.hard ? 'Đóng' : 'Hủy', 'cancel', () => $(FIELDS[f].sel)?.focus());
        doc.body.appendChild(host);
        if (m.hard) root.querySelector('.hd').style.background = '#7f1d1d';
        root.querySelector('.fix')?.focus();
      });
    }

    // ---------- Đổi lựa chọn trong ô ----------
    const findOption = (sel, name, f) => [...sel.options].find(o => !isBlankOpt(o) && norm(optName(f, o.text)) === norm(name));
    const fire = (el, type) => el.dispatchEvent(new view.Event(type, { bubbles: true }));
    async function fixField(f, name, showToast) {
      const sel = $(FIELDS[f].sel);
      if (!sel) return;
      let opt = findOption(sel, name, f);
      if (!opt) { // danh sách đang bị lọc bởi ô tìm kiếm → xóa lọc rồi tìm lại
        const txt = FIELDS[f].txt && $(FIELDS[f].txt);
        if (txt) {
          txt.value = '';
          ['input', 'keyup', 'change'].forEach(t => fire(txt, t));
          await new Promise(r => setTimeout(r, 300));
          opt = findOption(sel, name, f);
        }
      }
      if (!opt) { toast(`Không tìm thấy "${name}" trong danh sách ${FIELDS[f].label}, vui lòng chọn tay.`); return; }
      sel.value = opt.value;
      fixing = true;
      try { fire(sel, 'change'); } finally { fixing = false; }
      const txt = FIELDS[f].txt && $(FIELDS[f].txt);
      if (txt && txt.value && codeOfOption(opt.text)) txt.value = codeOfOption(opt.text);
      accepted[f] = '';
      await refresh(f, true);
      sel.style.outline = '2px solid #059669';
      setTimeout(() => { sel.style.outline = ''; }, 2500);
      if (showToast) toast(`Đã đổi ${FIELDS[f].label} thành ${name}. Bạn có thể bấm Lưu hoặc Ký số, lưu & In.`);
    }
    let fixing = false;

    // ---------- Chặn Lưu / Ký số / F4 ----------
    async function guard(proceed) {
      if (busy) return;
      busy = true;
      try {
        for (const f of KEYS) {
          const r = await CHECKS[f]();
          render(f, r);
          if (!r) continue;
          if (r.status === 'error') toast(r.text + ' – vẫn cho lưu.');
          if (r.status === 'deny') { await askModal(f, r.modal); return; }   // chặn hẳn
          if (r.status === 'block' && r.key !== accepted[f]) {
            const a = await askModal(f, r.modal);
            if (a !== 'continue') return;   // đã sửa hoặc hủy → người dùng bấm Lưu lại
            accepted[f] = r.key;
          }
        }
        proceed();
      } finally { busy = false; }
    }
    const clickWithBypass = btn => { bypass = true; try { btn.click(); } finally { bypass = false; } };

    view.addEventListener('click', e => {
      if (bypass || !KEYS.some(k => $(FIELDS[k].sel))) return;
      const btn = e.target && e.target.closest && e.target.closest(BTN_SELECTOR);
      if (!btn || btn.disabled) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      guard(() => clickWithBypass(btn));
    }, true);

    view.addEventListener('keydown', e => {
      if (bypass || e.key !== 'F4') return;
      const btn = $('btnSave');
      if (!btn) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      guard(() => clickWithBypass(btn));
    }, true);

    // Đổi lựa chọn → kiểm tra lại; chọn người không hợp lệ → cảnh báo NGAY
    doc.addEventListener('change', async e => {
      const id = e.target && e.target.id;
      if (id === RA_KHOA_ID) { KEYS.forEach(k => refresh(k, true)); return; }
      const f = KEYS.find(k => FIELDS[k].sel === id);
      if (!f) return;
      const r = await refresh(f, true);
      if (!fixing && r && r.modal && (r.status === 'deny' || (r.status === 'block' && r.key !== accepted[f]))) {
        const a = await askModal(f, r.modal);
        if (a === 'continue' && r.status === 'block') accepted[f] = r.key;
      }
    }, true);

    const timer = setInterval(() => {
      if (!doc.defaultView) { clearInterval(timer); return; }
      KEYS.forEach(k => refresh(k, false));
    }, 2000);
    KEYS.forEach(k => refresh(k, true));
  }

  // =================================================================
  // CẢNH BÁO RA TRỰC KHI ĐĂNG NHẬP
  // Đọc người dùng ở thanh dưới HIS (#footer-content-fullname, #footer-content-deptname)
  // Người trực hôm qua, hôm nay đã qua 7h → hôm nay RA TRỰC → hiện thông báo lớn.
  // =================================================================
  const LS = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } },
    del: k => { try { localStorage.removeItem(k); } catch (e) { } }
  };
  // Đang ở trang đăng nhập → đánh dấu "vừa đăng nhập" để trang sau kiểm tra ngay
  if (/\/login\//i.test(location.pathname)) LS.set('lt-login-pending', String(Date.now()));

  let raTrucDone = false;
  async function checkRaTruc(doc) {
    if (raTrucDone || !CFG.CANH_BAO_RA_TRUC) return;
    const fullName = (doc.getElementById('footer-content-fullname')?.textContent || '').trim();
    if (!fullName) return;                       // footer chưa điền tên → lần quét sau
    raTrucDone = true;
    const deptName = (doc.getElementById('footer-content-deptname')?.textContent || '').trim();
    if (laKhoaTamDung(deptName)) { console.log('[Lịch trực] Khoa', deptName, 'tạm chưa áp dụng kiểm tra lịch trực'); return; }
    const userName = (doc.getElementById('footer-content-username')?.textContent || '').trim() || fullName;

    const now = new Date();
    if (now.getHours() < CFG.GIO_GIAO_CA) return;  // trước 7h: vẫn đang trong ca trực
    const today = ymd(now), yest = addDays(today, -1);
    const readKey = `lt-ratruc-${norm(userName)}-${today}`;
    const pending = Number(LS.get('lt-login-pending') || 0);
    const justLoggedIn = pending && Date.now() - pending < 30 * 60000;
    if (!justLoggedIn && LS.get(readKey)) return;  // hôm nay đã đọc, không phải lần đăng nhập mới

    try {
      const [nv, khoa] = await Promise.all([getNV(), getKhoa()]);
      let cands = nv.filter(n => norm(n.HoTen) === norm(fullName));
      if (!cands.length) { console.log('[Lịch trực] Không tìm thấy', fullName, 'trong bảng NhanVien'); return; }
      // Trùng tên → ưu tiên người thuộc đúng khoa đang đăng nhập
      const k = khoa.find(x => norm(x.TenKhoa) === norm(deptName)) ||
        khoa.find(x => deptName && (norm(x.TenKhoa).includes(norm(deptName)) || norm(deptName).includes(norm(x.TenKhoa))));
      if (k && cands.length > 1) {
        const same = cands.filter(n => n.KhoaList.includes(String(k.MaKhoa).trim()));
        if (same.length) cands = same;
      }
      const ids = cands.map(n => n.MaNV);
      const rows = await rpcAll('guard_lichtruc', { p_from: yest, p_to: addDays(today, 1), p_manv: ids });
      const shifts = rows.map(r => ({ ...r, NgayTruc: normalizeDate(r.NgayTruc) })).filter(isDutyShift);
      const yShift = shifts.find(x => x.NgayTruc === yest);
      const onToday = shifts.some(x => x.NgayTruc === today);
      LS.del('lt-login-pending');
      if (!yShift || onToday) return;              // không ra trực hôm nay
      const isBS = /^(bs|bác sĩ|bac si)/i.test(String(yShift.ChucDanh || '').trim());
      showRaTruc(doc, { name: fullName, dept: deptName, yest, today, who: isBS ? 'Bác sĩ' : 'Nhân viên', readKey });
    } catch (e) {
      console.warn('[Lịch trực] Không kiểm tra được ra trực:', e.message);
    }
  }

  function showRaTruc(doc, p) {
    // Hiện ở trang ngoài cùng (nếu cùng tên miền) cho to rõ
    let target = doc;
    try { if (doc.defaultView.top.document.body) target = doc.defaultView.top.document; } catch (e) { }
    target.getElementById('lt-ratruc')?.remove();
    const host = target.createElement('div');
    host.id = 'lt-ratruc';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        .ov{position:fixed;inset:0;background:rgba(15,23,42,.75);display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif}
        .bx{background:#fff;border-radius:14px;width:680px;max-width:94vw;box-shadow:0 25px 70px rgba(0,0,0,.5);overflow:hidden;border:4px solid #dc2626}
        .hd{background:#dc2626;color:#fff;padding:20px 24px;font-size:28px;font-weight:bold;text-align:center;letter-spacing:.5px}
        .hd small{display:block;font-size:16px;font-weight:normal;margin-top:6px;opacity:.95}
        .bd{padding:22px 28px;font-size:18px;line-height:1.6;color:#1e293b}
        .who{font-size:22px;font-weight:bold;color:#0f172a}
        .warn{margin-top:14px;padding:14px 16px;background:#fef2f2;border:2px solid #fca5a5;border-radius:10px;color:#991b1b;font-weight:bold}
        .ft{padding:0 28px 24px;text-align:center}
        button{border:0;border-radius:10px;padding:14px 34px;font-size:18px;font-weight:bold;cursor:pointer;background:#dc2626;color:#fff}
        button:disabled{background:#94a3b8;cursor:not-allowed}
      </style>
      <div class="ov"><div class="bx">
        <div class="hd">⚠ HÔM NAY ${p.who.toUpperCase()} RA TRỰC<small></small></div>
        <div class="bd">
          <div class="who"></div>
          <div class="info"></div>
          <div class="warn">Nếu sử dụng tài khoản này để ra Y LỆNH / CHỈ ĐỊNH trong ngày ra trực,
            hồ sơ có thể bị cơ quan BHXH XUẤT TOÁN. Đề nghị cân nhắc trước khi sử dụng.</div>
        </div>
        <div class="ft"><button disabled></button></div>
      </div></div>`;
    root.querySelector('.hd small').textContent = 'Ngày ' + vn(p.today);
    root.querySelector('.who').textContent = `${p.who} ${p.name}${p.dept ? ' – ' + p.dept : ''}`;
    root.querySelector('.info').textContent =
      `Đã trực ngày ${vn(p.yest)} (hết ca lúc ${CFG.GIO_GIAO_CA}h sáng ${vn(p.today)}). Hôm nay ${vn(p.today)} là ngày RA TRỰC.`;
    const btn = root.querySelector('button');
    let left = CFG.GIAY_CHO_DONG;
    const tick = () => {
      if (left > 0) { btn.textContent = `Đã đọc và đóng (${left})`; left--; setTimeout(tick, 1000); }
      else { btn.disabled = false; btn.textContent = 'Đã đọc và đóng'; btn.focus(); }
    };
    tick();
    btn.onclick = () => { LS.set(p.readKey, String(Date.now())); host.remove(); };
    target.body.appendChild(host);
  }


  // =================================================================
  // KIỂM TRA LOẠI BỆNH ÁN THEO KHOA (#cboLOAIBENHANID)
  // Khoa đang đăng nhập HIS -> loại bệnh án phải chọn. Chọn khác: báo đỏ cạnh ô và hỏi lại khi bấm Lưu.
  // Khoa không có trong bảng dưới, hoặc danh sách không có loại tương ứng -> không kiểm tra.
  // Khoa Sản / Gây mê: tạm dừng như các kiểm tra khác.
  // =================================================================
  const LOAI_BA_THEO_KHOA = [
    // [điều kiện theo tên khoa (đã bỏ dấu), chữ phải có trong loại bệnh án, tên hiển thị]
    [t => coTu(t, 'nhi'), ['nhi khoa'], 'Bệnh án nhi khoa'],
    [t => coTu(t, 'truyen nhiem') || coTu(t, 'nhiem'), ['truyen nhiem'], 'Bệnh án truyền nhiễm'],
    [t => coTu(t, 'ngoai'), ['ngoai khoa'], 'Bệnh án ngoại khoa'],
    [t => coTu(t, 'noi'), ['noi khoa'], 'Bệnh án nội khoa'],
    [t => coTu(t, 'yhct') || coTu(t, 'y hoc co truyen') || coTu(t, 'dong y'), ['y hoc co truyen', 'yhct'], 'Bệnh án y học cổ truyền'],
    [t => coTu(t, 'phuc hoi chuc nang') || coTu(t, 'phcn'), ['phuc hoi chuc nang'], 'Bệnh án phục hồi chức năng'],
    [t => coTu(t, 'mat') && !coTu(t, 'ham'), [' mat'], 'Bệnh án mắt'],
    [t => coTu(t, 'tai mui hong') || coTu(t, 'tmh'), ['tai mui hong'], 'Bệnh án tai mũi họng'],
    [t => coTu(t, 'rang ham mat') || coTu(t, 'rhm'), ['rang ham mat'], 'Bệnh án răng hàm mặt'],
    [t => coTu(t, 'da lieu'), ['da lieu'], 'Bệnh án da liễu'],
  ];
  function kiemLoaiBA(doc) {
    const sel = doc.getElementById('cboLOAIBENHANID');
    if (!sel) return null;
    const khoa = deptHIS(doc);
    if (!khoa || laKhoaTamDung(khoa)) return null;
    const hop = LOAI_BA_THEO_KHOA.filter(r => r[0](khoa));
    if (!hop.length) return null;
    const tu = [].concat(...hop.map(r => r[1]));
    const coChu = o => { const t = ' ' + norm(o ? o.text : '').replace(/[^a-z0-9]+/g, ' ') + ' '; return tu.some(k => t.includes(k)); };
    if (![...sel.options].some(coChu)) return null;          // danh sách không có loại của khoa -> bỏ qua
    const dang = sel.selectedOptions[0];
    if (!dang || !sel.value) return { sai: true, khoa, can: hop.map(r => r[2]).join(' / '), dang: '(chưa chọn)' };
    return { sai: !coChu(dang), khoa, can: hop.map(r => r[2]).join(' / '), dang: dang.text.trim() };
  }
  function hienLoaiBA(doc) {
    const sel = doc.getElementById('cboLOAIBENHANID'); if (!sel) return;
    const kq = kiemLoaiBA(doc);
    let box = doc.getElementById('lt-loaiba');
    if (!kq || !kq.sai) { if (box) box.remove(); sel.style.outline = ''; }
    else {
      if (!box) {
        box = doc.createElement('div'); box.id = 'lt-loaiba';
        box.style.cssText = 'margin-top:3px;padding:3px 6px;border-radius:4px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font:12px/1.4 Arial,sans-serif';
        sel.insertAdjacentElement('afterend', box);
      }
      const txt = '⛔ ' + kq.khoa + ' phải chọn "' + kq.can + '" (đang chọn: ' + kq.dang + ')';
      if (box.textContent !== txt) box.textContent = txt;
      sel.style.outline = '2px solid #dc2626';
    }
    if (!doc.__ltLoaiBA) {
      doc.__ltLoaiBA = true;
      sel.addEventListener('change', () => hienLoaiBA(doc));
      // Bấm Lưu khi chọn sai loại -> hỏi lại; bấm "Hủy" thì không lưu
      doc.addEventListener('click', ev => {
        const b = ev.target && ev.target.closest && ev.target.closest('button,input[type=button],input[type=submit],a');
        if (!b) return;
        const chu = norm(b.value || b.textContent || b.title || '').trim();
        if (!/^luu\b/.test(chu) && !/\bluu\b/.test(chu)) return;
        const k = kiemLoaiBA(doc);
        if (!k || !k.sai) return;
        const ok = (doc.defaultView || window).confirm('KIỂM TRA LOẠI BỆNH ÁN\n\n' + k.khoa + ' phải chọn: ' + k.can +
          '\nĐang chọn: ' + k.dang + '\n\nBấm "Hủy" để quay lại chọn đúng loại bệnh án.\nBấm "OK" nếu vẫn muốn lưu.');
        if (!ok) { ev.preventDefault(); ev.stopImmediatePropagation(); ev.stopPropagation(); try { doc.getElementById('cboLOAIBENHANID').focus(); } catch (e) { } }
      }, true);
    }
  }

  // =================================================================
  // Tìm form ở trang hiện tại và trong mọi khung iframe cùng tên miền
  // =================================================================
  function scan(doc, depth) {
    if (!doc || depth > 6) return;
    try {
      const root = doc.documentElement;
      if (doc.getElementById('footer-content-fullname')) checkRaTruc(doc);
      if (doc.getElementById('cboLOAIBENHANID')) hienLoaiBA(doc);
      if (root && KEYS.some(k => doc.getElementById(FIELDS[k].sel)) && !root.hasAttribute('data-lt-guard')) {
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
