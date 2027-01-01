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
    VERSION: '3.12.6',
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
    //  - khoa khác, thứ 2 – thứ 6: KHÔNG chọn trong giờ hành chính; ngoài giờ hành chính chỉ chọn được vào ngày người đó TRỰC;
    //  - khoa khác, thứ 7, chủ nhật và ngày lễ trong NGAY_NGHI_LE: chọn và lưu bình thường.
    CHI_CHON_TAI_KHOA: [
      { ten: 'Lê Thị Hạnh Dung', khoa: ['nhi'], tenKhoa: 'Khoa Nhi' }
    ],
    NGAY_NGHI_LE: [],   // ngày nghỉ lễ rơi vào thứ 2–6 được tính như cuối tuần, dạng 'YYYY-MM-DD', vd ['2027-02-05','2027-02-08']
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
        // 1) Người có quy tắc riêng (vd: Lê Thị Hạnh Dung): khoa khác Khoa Nhi -> thứ 7, chủ nhật, ngày lễ chọn bình thường;
        //    thứ 2–6 không chọn trong giờ hành chính, ngoài giờ hành chính chỉ được chọn vào ngày đang trực
        const luat = name && CFG.CHI_CHON_TAI_KHOA.find(x => norm(x.ten) === norm(name));
        if (luat) {
          const cacKhoa = [khoaDN, khoaForm].filter(Boolean);
          const dungKhoa = cacKhoa.some(t => luat.khoa.some(tu => coTu(t, tu)));
          if (cacKhoa.length && !dungKhoa) {
            const tg = refTime(), phut = tg.getHours() * 60 + tg.getMinutes();
            // Thứ 7, chủ nhật, ngày nghỉ lễ (theo ngày của giờ ra khoa, trống thì hôm nay): chọn bình thường
            const thu = tg.getDay(), ngayTG = ymd(tg);
            if (thu === 0 || thu === 6 || (CFG.NGAY_NGHI_LE || []).includes(ngayTG)) {
              const tenNgay = (CFG.NGAY_NGHI_LE || []).includes(ngayTG) ? 'Ngày nghỉ lễ' : (thu === 0 ? 'Chủ nhật' : 'Thứ 7');
              return { status: 'ok', key: sel.value + '|' + ngayTG + '|nghi',
                text: `✔ ${tenNgay} ${vn(ngayTG)} – được chọn ${name}. Quy tắc: ngoài ${luat.tenKhoa}, thứ 7, chủ nhật và ngày lễ chọn bình thường.` };
            }
            const hhmm = `${pad(tg.getHours())}h${pad(tg.getMinutes())}`;
            const trongHC = CFG.GIO_HANH_CHINH.some(([a, b]) => phut >= a * 60 && phut <= b * 60);
            const hcTxt = CFG.GIO_HANH_CHINH.map(([a, b]) => `${a}h00–${b}h00`).join(', ');
            const nv = await getNV();
            const ids = nv.filter(n => norm(n.HoTen) === norm(name)).map(n => n.MaNV);
            const rows = ids.length ? await rpcAll('guard_lichtruc', { p_from: date, p_to: addDays(date, 1), p_manv: ids }) : [];
            const dangTruc = rows.map(r => ({ ...r, NgayTruc: normalizeDate(r.NgayTruc) })).filter(isDutyShift).some(r => r.NgayTruc === date);
            const quyTac = `Quy tắc: ngoài ${luat.tenKhoa}, thứ 2 – thứ 6 không chọn ${name} trong giờ hành chính (${hcTxt}); ngoài giờ hành chính chỉ chọn được vào ngày ${name} trực. Thứ 7, chủ nhật chọn bình thường.`;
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
  // NHẮC KIỂM TRA LOẠI BỆNH ÁN (#cboLOAIBENHANID)
  // Không dò theo khoa nữa. Khi người dùng nhấn vào ô "Loại bệnh án" -> hiện thông báo lớn
  // "Vui lòng kiểm tra loại bệnh án trước khi xử trí ra viện". Chỉ nhắc, không bắt buộc, không chặn.
  // Thông báo nổi phía trên ô (không đẩy bố cục, không che thao tác), tự ẩn sau khi rời ô.
  // Khoa Sản / Gây mê: tạm dừng như các kiểm tra khác.
  // =================================================================
  const NHAC_LOAI_BA = '⚠ VUI LÒNG KIỂM TRA LOẠI BỆNH ÁN TRƯỚC KHI XỬ TRÍ RA VIỆN';
  function hienNhacLoaiBA(doc, sel) {
    const khoa = deptHIS(doc);
    if (khoa && laKhoaTamDung(khoa)) return;
    let box = doc.getElementById('lt-loaiba');
    if (!box) {
      box = doc.createElement('div'); box.id = 'lt-loaiba';
      box.textContent = NHAC_LOAI_BA;
      box.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;max-width:90vw;box-sizing:border-box;' +
        'padding:10px 16px;border-radius:8px;background:#fff7ed;border:3px solid #f97316;color:#c2410c;' +
        'font:700 18px/1.35 Arial,sans-serif;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.25);transition:opacity .3s';
      (doc.body || doc.documentElement).appendChild(box);
    }
    clearTimeout(box.__ltAn);
    box.style.opacity = '1'; box.style.display = 'block';
    const r = sel.getBoundingClientRect();
    const h = box.offsetHeight, w = box.offsetWidth;
    const vw = doc.documentElement.clientWidth || 800;
    let top = r.top - h - 8;                     // ưu tiên phía trên ô (danh sách xổ xuống không che)
    if (top < 4) top = r.bottom + 8;
    let left = Math.max(4, Math.min(r.left, vw - w - 4));
    box.style.top = top + 'px'; box.style.left = left + 'px';
    sel.style.outline = '3px solid #f97316';
  }
  function anNhacLoaiBA(doc, sel, ms) {
    const box = doc.getElementById('lt-loaiba'); if (!box) return;
    clearTimeout(box.__ltAn);
    box.__ltAn = setTimeout(() => { box.style.opacity = '0'; setTimeout(() => { if (box.style.opacity === '0') box.style.display = 'none'; }, 300); sel.style.outline = ''; }, ms);
  }
  function ganNhacLoaiBA(doc) {
    const sel = doc.getElementById('cboLOAIBENHANID'); if (!sel || sel.__ltLoaiBA) return;
    sel.__ltLoaiBA = true;
    const hien = () => hienNhacLoaiBA(doc, sel);
    sel.addEventListener('mousedown', hien);
    sel.addEventListener('focus', hien);
    sel.addEventListener('change', () => { hien(); anNhacLoaiBA(doc, sel, 4000); });
    sel.addEventListener('blur', () => anNhacLoaiBA(doc, sel, 1500));
  }
  // =================================================================
  // KIỂM TRA KHI KÝ CẤP (trang ...NTU01H104_KyCap) – người ký = người đăng nhập (#footer-content-fullname)
  //  1) Ký lúc này có đúng quy tắc không?  Người TRỰC ký tới 7h sáng hôm sau; người không trực (làm ngày) ký 7h00–17h00.
  //     RA TRỰC (sau 7h) hoặc ngoài giờ -> cảnh báo ĐỎ ngay khi vào trang và khi bấm Ký số, xác nhận xong vẫn ký được.
  //  2) Phiếu thuộc ngày trực nào?  Theo "Ra viện lúc" (trước 7h tính ngày hôm trước). Khác ngày trực hôm nay
  //     -> bấm Ký số thì hỏi lại "Phiếu của ngày ..., người trực ...: có muốn ký không?" (đợi vài giây mới cho ký).
  //  Kèm ngày lập phiếu (cột NGAYTAO của dòng đang chọn) để người ký xem.
  // =================================================================
  const RE_NGAY_CHU = /(\d{1,2})\s*[:h]\s*(\d{2})\s*(?:phút\s*)?,?\s*ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/i;
  const RE_NGAY_SO = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/;
  function docNgayGio(t) {
    t = String(t || '');
    let m = RE_NGAY_CHU.exec(t);
    if (m) return new Date(+m[5], +m[4] - 1, +m[3], +m[1], +m[2]);
    m = RE_NGAY_SO.exec(t);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0);
    return null;
  }
  const ngayTrucCua = d => ymd(d.getHours() < CFG.GIO_GIAO_CA ? new Date(d.getTime() - 86400000) : d);
  // Ô chứa nhãn (vd "Ra viện lúc") và ngày giờ sau nó: lấy phần tử nhỏ nhất có cả nhãn lẫn ngày
  function timNgayTheoNhan(doc, cacNhan) {
    const ung = [];
    doc.querySelectorAll('td,th,label,span,div,p,li').forEach(el => {
      if (el.closest('#lt-kycap')) return;
      const t = (el.textContent || '').replace(/\s+/g, ' ');
      if (t.length > 160 || !cacNhan.some(n => norm(t).includes(norm(n)))) return;
      const d = docNgayGio(t); if (d) ung.push({ el, t, d });
    });
    ung.sort((a, b) => a.t.length - b.t.length);
    return ung[0] || null;
  }
  // Ngày tạo của phiếu đang chọn trong lưới danh sách phiếu (cột NGAYTAO, vd <td aria-describedby="gridPhieu_NGAYTAO" class="markedRow">)
  function ngayTaoPhieuChon(doc) {
    const o = doc.querySelector('td.markedRow[aria-describedby$="_NGAYTAO"]') ||
      doc.querySelector('tr[aria-selected="true"] td[aria-describedby$="_NGAYTAO"]') ||
      doc.querySelector('tr.ui-state-highlight td[aria-describedby$="_NGAYTAO"]');
    if (!o) return null;
    const t = (o.getAttribute('title') || o.textContent || '').trim(), d = docNgayGio(t);
    return d ? { el: o, t, d } : null;
  }
  // Mọi trang cùng tên miền (trang ngoài cùng + các khung iframe) – "Ra viện lúc" và lưới phiếu có thể ở 2 khung khác nhau
  function cacTrang(doc) {
    let goc = doc; try { if (doc.defaultView.top.document) goc = doc.defaultView.top.document; } catch (e) { }
    const out = [], di = (d, n) => {
      if (!d || n > 6 || out.includes(d)) return; out.push(d);
      d.querySelectorAll('iframe,frame').forEach(f => { try { di(f.contentDocument, n + 1); } catch (e) { } });
    };
    di(goc, 0); if (!out.includes(doc)) out.push(doc);
    return out;
  }
  const timTrenMoiTrang = (doc, fn) => { for (const d of [doc, ...cacTrang(doc).filter(x => x !== doc)]) { try { const r = fn(d); if (r) return r; } catch (e) { } } return null; };
  function tenDangNhap(doc) {
    const lay = d => { try { return (d && d.getElementById('footer-content-fullname')?.textContent || '').trim(); } catch (e) { return ''; } };
    let t = lay(doc); if (t) return t;
    try { t = lay(doc.defaultView.top.document); } catch (e) { }
    return t;
  }
  const laTrangKyCap = doc => {
    const co = u => /KyCap/i.test(String(u || ''));
    try { if (co(doc.location.href) || co(doc.defaultView.top.location.href)) return true; } catch (e) { }
    return false;
  };

  function ganKyCap(doc) {
    if (doc.documentElement.hasAttribute('data-lt-kycap')) return;
    doc.documentElement.setAttribute('data-lt-kycap', CFG.VERSION);
    const view = doc.defaultView;
    let kq = null, dauVet = '', dongY = '', daBao = '', vuaHuy = 0, choBao = false, bypass = false, dangKT = false;
    console.log('[Lịch trực] Đã gắn kiểm tra Ký cấp');

    function oBao() {
      let b = doc.getElementById('lt-kycap');
      if (!b) {
        b = doc.createElement('div'); b.id = 'lt-kycap';
        b.style.cssText = 'position:fixed;right:12px;bottom:46px;z-index:2147483640;max-width:460px;padding:10px 14px;border-radius:10px;' +
          'font:13px/1.45 Arial,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.22);border:2px solid;cursor:default';
        (doc.body || doc.documentElement).appendChild(b);
      }
      return b;
    }
    function veBao(r) {
      const b = oBao();
      if (!r) { b.style.display = 'none'; return; }
      b.style.display = 'block';
      const mau = r.ok ? ['#f0fdf4', '#16a34a', '#14532d'] : r.loi ? ['#f8fafc', '#94a3b8', '#334155'] : r.cam ? ['#fef2f2', '#dc2626', '#7f1d1d'] : ['#fff7ed', '#f97316', '#7c2d12'];
      b.style.background = mau[0]; b.style.borderColor = mau[1]; b.style.color = mau[2];
      b.innerHTML = '';
      const tieuDe = doc.createElement('div'); tieuDe.style.cssText = 'font-weight:bold;font-size:14px;margin-bottom:4px';
      tieuDe.textContent = r.tieuDe; b.appendChild(tieuDe);
      r.dong.forEach(t => { const d = doc.createElement('div'); d.textContent = t; b.appendChild(d); });
    }

    const docPhieu = () => {
      const rv = timTrenMoiTrang(doc, d => timNgayTheoNhan(d, ['Ra viện lúc', 'Ra viện:']));
      const lp = timTrenMoiTrang(doc, d => ngayTaoPhieuChon(d) || timNgayTheoNhan(d, ['Ngày lập phiếu', 'Ngày lập', 'Lập phiếu']));
      const ten = tenDangNhap(doc);
      return { rv, lp, ten, vet: [rv && rv.t, lp && lp.t, ten].join('|') };
    };
    let dangChay = null;
    function kiemTra() { if (!dangChay) dangChay = kiemTra1().finally(() => { dangChay = null; }); return dangChay; }
    async function kiemTra1() {
      if (dangKT) return; dangKT = true;
      try {
        const { rv, lp, ten, vet } = docPhieu();
        const phutNay = Math.floor(Date.now() / 60000);
        if (vet + '|' + phutNay === dauVet) return; dauVet = vet + '|' + phutNay;   // giờ đổi thì kiểm tra lại (mốc 7h, 17h)
        const khoa = deptHIS(doc);
        if (khoa && laKhoaTamDung(khoa)) { kq = null; veBao(null); return; }
        const bay = new Date(), gio = bay.getHours() * 60 + bay.getMinutes();
        const homNay = ngayTrucCua(bay), homQua = addDays(homNay, -1);
        // Ngày trực của phiếu: theo giờ ra viện; chưa đọc được giờ ra viện thì theo ngày lập phiếu
        const ngayPhieu = rv ? ngayTrucCua(rv.d) : lp ? ngayTrucCua(lp.d) : '';
        const thongTin = [];
        if (rv) thongTin.push(`Phiếu: ra viện lúc ${pad(rv.d.getHours())}:${pad(rv.d.getMinutes())} ${vn(ymd(rv.d))} → thuộc ngày trực ${vn(ngayPhieu)}` +
          (ngayPhieu === homNay ? ' (hôm nay).' : ngayPhieu === homQua ? ' (HÔM QUA).' : '.'));
        if (lp) thongTin.push(`Ngày lập phiếu: ${pad(lp.d.getHours())}:${pad(lp.d.getMinutes())} ${vn(ymd(lp.d))}` +
          (!rv ? ` → thuộc ngày trực ${vn(ngayPhieu)}` + (ngayPhieu === homNay ? ' (hôm nay).' : ngayPhieu === homQua ? ' (HÔM QUA).' : '.') : '.'));
        if (!ten) { kq = { loi: true, tieuDe: 'ⓘ Chưa đọc được tên người đăng nhập', dong: thongTin }; veBao(kq); return; }
        const nv = await getNV();
        const ids = nv.filter(n => norm(n.HoTen) === norm(ten)).map(n => n.MaNV);
        if (!ids.length) { kq = { loi: true, tieuDe: `ⓘ Không tìm thấy "${ten}" trong phần mềm lịch trực`, dong: thongTin }; veBao(kq); return; }
        const tu = [homQua, ngayPhieu].filter(Boolean).sort()[0];
        const rows = await rpcAll('guard_lichtruc', { p_from: tu, p_to: addDays(homNay, 1), p_manv: ids });
        const ca = rows.map(r => ({ ...r, NgayTruc: normalizeDate(r.NgayTruc) })).filter(isDutyShift);
        const trucNgay = d => ca.some(r => r.NgayTruc === d);
        const ldNgay = async d => { try { return [...new Set((await getShifts(CFG.MA_KHOA_BGD, d, addDays(d, 1))).filter(x => x.NgayTruc === d).map(x => x.HoTen))]; } catch (e) { return []; } };
        const hc = `${CFG.GIO_GIAO_CA}h00–${CFG.GIO_HET_HANH_CHINH}h00`;
        const quyTac = `Quy tắc: người trực ký đến ${CFG.GIO_GIAO_CA}h sáng hôm sau; người không trực ký trong ${hc}. Ký ngoài quy tắc có thể bị BHXH xuất toán – chỉ ký khi chắc chắn.`;
        // 1) Người đang ký có được ký vào lúc này không?
        if (trucNgay(homNay)) {
          // đang trong ca trực (tới 7h sáng hôm sau) -> được ký
        } else if (trucNgay(homQua)) {
          const ld = await ldNgay(homNay);
          kq = { cam: true, key: 'ratruc|' + ten + '|' + homNay, tieuDe: `⛔ ${ten} đã RA TRỰC – xem kỹ trước khi ký`,
            dong: [`${ten} trực ngày ${vn(homQua)}, đã hết ca lúc ${CFG.GIO_GIAO_CA}h sáng ${vn(homNay)}.`,
              ...(ld.length ? [`Lãnh đạo trực hôm nay: ${ld.join(', ')}.`] : []), ...thongTin, quyTac] };
          veBao(kq); return baoNgay();
        } else if (gio < CFG.GIO_GIAO_CA * 60 || gio > CFG.GIO_HET_HANH_CHINH * 60) {
          kq = { cam: true, key: 'ngoaigio|' + ten + '|' + homNay + '|' + (gio > 720 ? 'toi' : 'sang'), tieuDe: `⛔ Ngoài ${hc} – ${ten} không trực hôm nay`,
            dong: [`${ten} không trực hôm nay, bây giờ là ${pad(bay.getHours())}h${pad(bay.getMinutes())}.`, ...thongTin, quyTac] };
          veBao(kq); return baoNgay();
        }
        const vaiTro = trucNgay(homNay) ? `đang trực ngày ${vn(homNay)}` : 'làm ngày hôm nay';
        // 2) Phiếu thuộc ngày trực khác hôm nay -> hỏi lại khi bấm Ký số
        if (ngayPhieu && ngayPhieu !== homNay) {
          const ld = await ldNgay(ngayPhieu);
          kq = { ok: false, key: 'phieu|' + vet, tieuDe: `⚠ Phiếu của ngày trực ${vn(ngayPhieu)} – kiểm tra trước khi ký`,
            dong: [...thongTin, `Người trực ngày ${vn(ngayPhieu)}: ${ld.length ? ld.join(', ') : 'chưa có trong lịch'}${trucNgay(ngayPhieu) ? ' (có bạn)' : ''}.`,
              `Bạn (${ten}, ${vaiTro}) có thể đang ký phiếu của ngày khác. Có chắc muốn ký không?`] };
        } else {
          kq = { ok: true, key: vet, tieuDe: `✔ ${ten} ${vaiTro} – ký bình thường`,
            dong: [...thongTin, ...(trucNgay(homNay) ? [`Được ký đến ${CFG.GIO_GIAO_CA}h sáng ${vn(addDays(homNay, 1))}.`] : [`Được ký đến ${CFG.GIO_HET_HANH_CHINH}h00 hôm nay.`])] };
        }
        veBao(kq);
      } catch (e) {
        kq = { loi: true, tieuDe: 'ⓘ Không kiểm tra được lịch trực', dong: [e.message + ' – vẫn ký được.'] }; veBao(kq);
      } finally { dangKT = false; }
    }
    // Không được ký (ra trực / ngoài giờ): báo ngay một lần, đợi bảng "HÔM NAY RA TRỰC" lúc đăng nhập đóng trước
    async function baoNgay() {
      if (!kq || !kq.cam || daBao === kq.key) return;
      daBao = kq.key;
      const coRaTruc = () => { try { return !!(doc.getElementById('lt-ratruc') || doc.defaultView.top.document.getElementById('lt-ratruc')); } catch (e) { return !!doc.getElementById('lt-ratruc'); } };
      choBao = true;
      try { while (coRaTruc()) await new Promise(r => setTimeout(r, 500)); } finally { choBao = false; }
      if (await hoiTruocKhiKy(kq)) dongY = kq.key;
    }

    let moHop = false;
    function hoiTruocKhiKy(r) {
      moHop = true;
      return new Promise(res => {
        let target = doc;
        try { if (doc.defaultView.top.document.body) target = doc.defaultView.top.document; } catch (e) { }
        const host = target.createElement('div');
        host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = `<style>
          .ov{position:fixed;inset:0;background:rgba(15,23,42,.7);display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif}
          .bx{background:#fff;border-radius:14px;width:640px;max-width:94vw;overflow:hidden;border:4px solid #dc2626;box-shadow:0 25px 70px rgba(0,0,0,.5)}
          .hd{background:#dc2626;color:#fff;padding:16px 22px;font-size:22px;font-weight:bold;text-align:center}
          .bd{padding:18px 24px;font-size:16px;line-height:1.6;color:#1e293b}.bd div{margin-bottom:6px}
          .ft{display:flex;gap:10px;justify-content:center;padding:0 24px 22px}
          button{border:0;border-radius:10px;padding:12px 22px;font-size:16px;font-weight:bold;cursor:pointer}
          .huy{background:#e2e8f0;color:#0f172a}.ky{background:#dc2626;color:#fff}.ky:disabled{background:#94a3b8;cursor:not-allowed}
        </style><div class="ov"><div class="bx"><div class="hd">⚠ XEM KỸ TRƯỚC KHI KÝ</div><div class="bd"></div>
        <div class="ft"><button class="huy">Hủy, kiểm tra lại</button><button class="ky" disabled></button></div></div></div>`;
        if (r.cam) root.querySelector('.hd').textContent = '⛔ CẢNH BÁO TRƯỚC KHI KÝ';   // ra trực / ngoài giờ: cảnh báo đỏ, vẫn ký được sau khi xác nhận
        const t0 = target.createElement('div'); t0.style.cssText = 'font-weight:bold;font-size:18px;margin-bottom:8px';
        t0.textContent = r.tieuDe;
        const bd = root.querySelector('.bd'); bd.appendChild(t0);
        r.dong.forEach(t => { const d = target.createElement('div'); d.textContent = t; bd.appendChild(d); });
        const ky = root.querySelector('.ky'); let left = CFG.GIAY_CHO_DONG;
        const tick = () => { if (left > 0) { ky.textContent = `Đã xem kỹ, vẫn ký (${left})`; left--; setTimeout(tick, 1000); } else { ky.disabled = false; ky.textContent = 'Đã xem kỹ, vẫn ký'; } };
        if (ky) tick();
        const xong = v => { host.remove(); moHop = false; res(v); };
        root.querySelector('.huy').onclick = () => xong(false);
        if (ky) ky.onclick = () => xong(true);
        target.body.appendChild(host);
        root.querySelector('.huy').focus();
      });
    }

    // Bấm nút Ký số (#btnKySo) hoặc nút khác có chữ "Ký" (không phải "Hủy ký") khi đang có cảnh báo -> hỏi trước
    const laNutKy = el => {
      const b = el && el.closest && el.closest('button,input[type=button],input[type=submit],a,[role=button]');
      if (!b || b.closest('#lt-kycap')) return null;
      if (b.id === 'btnKySo') return b;   // nút "Ký số" của trang Ký cấp
      const t = norm(b.value || b.textContent || b.title || '');
      return /(^|[^a-z])ky([^a-z]|$)/.test(t) && !/huy/.test(t) ? b : null;
    };
    const canHoi = () => kq && !kq.ok && !kq.loi && dongY !== kq.key;
    const bamLai = b => { bypass = true; try { b.click(); } finally { bypass = false; } };
    view.addEventListener('click', e => {
      if (bypass) return;
      const b = laNutKy(e.target); if (!b) return;
      if (moHop || choBao) { e.preventDefault(); e.stopImmediatePropagation(); return; }   // đang hiện / sắp hiện cảnh báo
      // Phải quyết định ngay trong lúc bấm: kết quả cũ (phiếu khác) hoặc đang kiểm tra -> giữ lại rồi kiểm tra xong mới cho đi
      const p = docPhieu(), cu = !!(dangChay || p.vet !== dauVet);
      if (!cu && !canHoi()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      (async () => {
        const luc = Date.now();
        if (cu) { await (dangChay || Promise.resolve()); await kiemTra(); }
        if (vuaHuy > luc) return;   // vừa bấm "Hủy, kiểm tra lại" ở cảnh báo hiện ngay -> không ký
        if (!canHoi()) return bamLai(b);
        if (await hoiTruocKhiKy(kq)) { dongY = kq.key; bamLai(b); }
      })();
    }, true);

    const hen = setInterval(() => { if (!doc.defaultView) { clearInterval(hen); return; } kiemTra(); }, 1500);
    kiemTra();
  }

  // =================================================================
  // IN PHIẾU THÔNG TIN BỆNH NHÂN (A5) – chỉ ở màn hình Khám bệnh ngoại trú NGT02K001_KB_MHC
  // Chỉ đọc các ô trên màn hình, không bấm nút nào của HIS.
  // =================================================================
  const laTrangKhamNgoaiTru = doc => {
    const co = u => /NGT02K001_KB_MHC/i.test(String(u || ''));
    try { if (co(doc.location.href)) return true; } catch (e) { }
    try { if (co(doc.defaultView.top.location.href)) return true; } catch (e) { }
    return false;
  };
  const escHTML = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function layThongTinBN(doc) {
    const v = id => { const e = doc.getElementById(id); return e ? String(e.value || e.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
    return {
      maBN: v('txtMABENHNHAN'),
      ten: v('txtTENBENHNHANDISPLAY') || v('txtTENBENHNHAN') || v('hidHOTENBNGOI'),
      gioiTinh: v('txtGIOITINH') || v('hidGIOITINH'),
      ngaySinh: v('txtNGAYSINH') || v('hidNAMSINH'),
      diaChi: v('txtDIACHI'),
      sdt: v('txtSDTBENHNHAN'),
      doiTuong: v('txtDOITUONG'),
      thoiHan: v('txtBHYTDEN'),
      tuyen: v('txtTUYEN'),
      soThe: v('txtSOTHEBHYT'),
      thoiGianTu: v('txtDENKHAMLUC')
    };
  }
  // Thư viện tạo mã QR (qrcode-generator, Kazuhiko Arase, giấy phép MIT) – nhúng sẵn để in không cần mạng ngoài
  const taoQR=function(){var t=function(){var t=function(t,r){var e=t,n=g[r],o=null,i=0,a=null,u=[],f={},c=function(t,r){o=function(t){for(var r=new Array(t),e=0;e<t;e+=1){r[e]=new Array(t);for(var n=0;n<t;n+=1)r[e][n]=null}return r}(i=4*e+17),l(0,0),l(i-7,0),l(0,i-7),s(),h(),d(t,r),e>=7&&v(t),null==a&&(a=p(e,n,u)),w(a,r)},l=function(t,r){for(var e=-1;e<=7;e+=1)if(!(t+e<=-1||i<=t+e))for(var n=-1;n<=7;n+=1)r+n<=-1||i<=r+n||(o[t+e][r+n]=0<=e&&e<=6&&(0==n||6==n)||0<=n&&n<=6&&(0==e||6==e)||2<=e&&e<=4&&2<=n&&n<=4)},h=function(){for(var t=8;t<i-8;t+=1)null==o[t][6]&&(o[t][6]=t%2==0);for(var r=8;r<i-8;r+=1)null==o[6][r]&&(o[6][r]=r%2==0)},s=function(){for(var t=B.getPatternPosition(e),r=0;r<t.length;r+=1)for(var n=0;n<t.length;n+=1){var i=t[r],a=t[n];if(null==o[i][a])for(var u=-2;u<=2;u+=1)for(var f=-2;f<=2;f+=1)o[i+u][a+f]=-2==u||2==u||-2==f||2==f||0==u&&0==f}},v=function(t){for(var r=B.getBCHTypeNumber(e),n=0;n<18;n+=1){var a=!t&&1==(r>>n&1);o[Math.floor(n/3)][n%3+i-8-3]=a}for(n=0;n<18;n+=1){a=!t&&1==(r>>n&1);o[n%3+i-8-3][Math.floor(n/3)]=a}},d=function(t,r){for(var e=n<<3|r,a=B.getBCHTypeInfo(e),u=0;u<15;u+=1){var f=!t&&1==(a>>u&1);u<6?o[u][8]=f:u<8?o[u+1][8]=f:o[i-15+u][8]=f}for(u=0;u<15;u+=1){f=!t&&1==(a>>u&1);u<8?o[8][i-u-1]=f:u<9?o[8][15-u-1+1]=f:o[8][15-u-1]=f}o[i-8][8]=!t},w=function(t,r){for(var e=-1,n=i-1,a=7,u=0,f=B.getMaskFunction(r),c=i-1;c>0;c-=2)for(6==c&&(c-=1);;){for(var g=0;g<2;g+=1)if(null==o[n][c-g]){var l=!1;u<t.length&&(l=1==(t[u]>>>a&1)),f(n,c-g)&&(l=!l),o[n][c-g]=l,-1==(a-=1)&&(u+=1,a=7)}if((n+=e)<0||i<=n){n-=e,e=-e;break}}},p=function(t,r,e){for(var n=A.getRSBlocks(t,r),o=b(),i=0;i<e.length;i+=1){var a=e[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var u=0;for(i=0;i<n.length;i+=1)u+=n[i].dataCount;if(o.getLengthInBits()>8*u)throw"code length overflow. ("+o.getLengthInBits()+">"+8*u+")";for(o.getLengthInBits()+4<=8*u&&o.put(0,4);o.getLengthInBits()%8!=0;)o.putBit(!1);for(;!(o.getLengthInBits()>=8*u||(o.put(236,8),o.getLengthInBits()>=8*u));)o.put(17,8);return function(t,r){for(var e=0,n=0,o=0,i=new Array(r.length),a=new Array(r.length),u=0;u<r.length;u+=1){var f=r[u].dataCount,c=r[u].totalCount-f;n=Math.max(n,f),o=Math.max(o,c),i[u]=new Array(f);for(var g=0;g<i[u].length;g+=1)i[u][g]=255&t.getBuffer()[g+e];e+=f;var l=B.getErrorCorrectPolynomial(c),h=k(i[u],l.getLength()-1).mod(l);for(a[u]=new Array(l.getLength()-1),g=0;g<a[u].length;g+=1){var s=g+h.getLength()-a[u].length;a[u][g]=s>=0?h.getAt(s):0}}var v=0;for(g=0;g<r.length;g+=1)v+=r[g].totalCount;var d=new Array(v),w=0;for(g=0;g<n;g+=1)for(u=0;u<r.length;u+=1)g<i[u].length&&(d[w]=i[u][g],w+=1);for(g=0;g<o;g+=1)for(u=0;u<r.length;u+=1)g<a[u].length&&(d[w]=a[u][g],w+=1);return d}(o,n)};f.addData=function(t,r){var e=null;switch(r=r||"Byte"){case"Numeric":e=M(t);break;case"Alphanumeric":e=x(t);break;case"Byte":e=m(t);break;case"Kanji":e=L(t);break;default:throw"mode:"+r}u.push(e),a=null},f.isDark=function(t,r){if(t<0||i<=t||r<0||i<=r)throw t+","+r;return o[t][r]},f.getModuleCount=function(){return i},f.make=function(){if(e<1){for(var t=1;t<40;t++){for(var r=A.getRSBlocks(t,n),o=b(),i=0;i<u.length;i++){var a=u[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var g=0;for(i=0;i<r.length;i++)g+=r[i].dataCount;if(o.getLengthInBits()<=8*g)break}e=t}c(!1,function(){for(var t=0,r=0,e=0;e<8;e+=1){c(!0,e);var n=B.getLostPoint(f);(0==e||t>n)&&(t=n,r=e)}return r}())},f.createTableTag=function(t,r){t=t||2;var e="";e+='<table style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: "+(r=void 0===r?4*t:r)+"px;",e+='">',e+="<tbody>";for(var n=0;n<f.getModuleCount();n+=1){e+="<tr>";for(var o=0;o<f.getModuleCount();o+=1)e+='<td style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: 0px;",e+=" width: "+t+"px;",e+=" height: "+t+"px;",e+=" background-color: ",e+=f.isDark(n,o)?"#000000":"#ffffff",e+=";",e+='"/>';e+="</tr>"}return e+="</tbody>",e+="</table>"},f.createSvgTag=function(t,r,e,n){var o={};"object"==typeof arguments[0]&&(t=(o=arguments[0]).cellSize,r=o.margin,e=o.alt,n=o.title),t=t||2,r=void 0===r?4*t:r,(e="string"==typeof e?{text:e}:e||{}).text=e.text||null,e.id=e.text?e.id||"qrcode-description":null,(n="string"==typeof n?{text:n}:n||{}).text=n.text||null,n.id=n.text?n.id||"qrcode-title":null;var i,a,u,c,g=f.getModuleCount()*t+2*r,l="";for(c="l"+t+",0 0,"+t+" -"+t+",0 0,-"+t+"z ",l+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',l+=o.scalable?"":' width="'+g+'px" height="'+g+'px"',l+=' viewBox="0 0 '+g+" "+g+'" ',l+=' preserveAspectRatio="xMinYMin meet"',l+=n.text||e.text?' role="img" aria-labelledby="'+y([n.id,e.id].join(" ").trim())+'"':"",l+=">",l+=n.text?'<title id="'+y(n.id)+'">'+y(n.text)+"</title>":"",l+=e.text?'<description id="'+y(e.id)+'">'+y(e.text)+"</description>":"",l+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',l+='<path d="',a=0;a<f.getModuleCount();a+=1)for(u=a*t+r,i=0;i<f.getModuleCount();i+=1)f.isDark(a,i)&&(l+="M"+(i*t+r)+","+u+c);return l+='" stroke="transparent" fill="black"/>',l+="</svg>"},f.createDataURL=function(t,r){t=t||2,r=void 0===r?4*t:r;var e=f.getModuleCount()*t+2*r,n=r,o=e-r;return I(e,e,function(r,e){if(n<=r&&r<o&&n<=e&&e<o){var i=Math.floor((r-n)/t),a=Math.floor((e-n)/t);return f.isDark(a,i)?0:1}return 1})},f.createImgTag=function(t,r,e){t=t||2,r=void 0===r?4*t:r;var n=f.getModuleCount()*t+2*r,o="";return o+="<img",o+=' src="',o+=f.createDataURL(t,r),o+='"',o+=' width="',o+=n,o+='"',o+=' height="',o+=n,o+='"',e&&(o+=' alt="',o+=y(e),o+='"'),o+="/>"};var y=function(t){for(var r="",e=0;e<t.length;e+=1){var n=t.charAt(e);switch(n){case"<":r+="&lt;";break;case">":r+="&gt;";break;case"&":r+="&amp;";break;case'"':r+="&quot;";break;default:r+=n}}return r};return f.createASCII=function(t,r){if((t=t||1)<2)return function(t){t=void 0===t?2:t;var r,e,n,o,i,a=1*f.getModuleCount()+2*t,u=t,c=a-t,g={"██":"█","█ ":"▀"," █":"▄","  ":" "},l={"██":"▀","█ ":"▀"," █":" ","  ":" "},h="";for(r=0;r<a;r+=2){for(n=Math.floor((r-u)/1),o=Math.floor((r+1-u)/1),e=0;e<a;e+=1)i="█",u<=e&&e<c&&u<=r&&r<c&&f.isDark(n,Math.floor((e-u)/1))&&(i=" "),u<=e&&e<c&&u<=r+1&&r+1<c&&f.isDark(o,Math.floor((e-u)/1))?i+=" ":i+="█",h+=t<1&&r+1>=c?l[i]:g[i];h+="\n"}return a%2&&t>0?h.substring(0,h.length-a-1)+Array(a+1).join("▀"):h.substring(0,h.length-1)}(r);t-=1,r=void 0===r?2*t:r;var e,n,o,i,a=f.getModuleCount()*t+2*r,u=r,c=a-r,g=Array(t+1).join("██"),l=Array(t+1).join("  "),h="",s="";for(e=0;e<a;e+=1){for(o=Math.floor((e-u)/t),s="",n=0;n<a;n+=1)i=1,u<=n&&n<c&&u<=e&&e<c&&f.isDark(o,Math.floor((n-u)/t))&&(i=0),s+=i?g:l;for(o=0;o<t;o+=1)h+=s+"\n"}return h.substring(0,h.length-1)},f.renderTo2dContext=function(t,r){r=r||2;for(var e=f.getModuleCount(),n=0;n<e;n++)for(var o=0;o<e;o++)t.fillStyle=f.isDark(n,o)?"black":"white",t.fillRect(n*r,o*r,r,r)},f};t.stringToBytes=(t.stringToBytesFuncs={default:function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);r.push(255&n)}return r}}).default,t.createStringToBytes=function(t,r){var e=function(){for(var e=S(t),n=function(){var t=e.read();if(-1==t)throw"eof";return t},o=0,i={};;){var a=e.read();if(-1==a)break;var u=n(),f=n()<<8|n();i[String.fromCharCode(a<<8|u)]=f,o+=1}if(o!=r)throw o+" != "+r;return i}(),n="?".charCodeAt(0);return function(t){for(var r=[],o=0;o<t.length;o+=1){var i=t.charCodeAt(o);if(i<128)r.push(i);else{var a=e[t.charAt(o)];"number"==typeof a?(255&a)==a?r.push(a):(r.push(a>>>8),r.push(255&a)):r.push(n)}}return r}};var r,e,n,o,i,a=1,u=2,f=4,c=8,g={L:1,M:0,Q:3,H:2},l=0,h=1,s=2,v=3,d=4,w=5,p=6,y=7,B=(r=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],e=1335,n=7973,i=function(t){for(var r=0;0!=t;)r+=1,t>>>=1;return r},(o={}).getBCHTypeInfo=function(t){for(var r=t<<10;i(r)-i(e)>=0;)r^=e<<i(r)-i(e);return 21522^(t<<10|r)},o.getBCHTypeNumber=function(t){for(var r=t<<12;i(r)-i(n)>=0;)r^=n<<i(r)-i(n);return t<<12|r},o.getPatternPosition=function(t){return r[t-1]},o.getMaskFunction=function(t){switch(t){case l:return function(t,r){return(t+r)%2==0};case h:return function(t,r){return t%2==0};case s:return function(t,r){return r%3==0};case v:return function(t,r){return(t+r)%3==0};case d:return function(t,r){return(Math.floor(t/2)+Math.floor(r/3))%2==0};case w:return function(t,r){return t*r%2+t*r%3==0};case p:return function(t,r){return(t*r%2+t*r%3)%2==0};case y:return function(t,r){return(t*r%3+(t+r)%2)%2==0};default:throw"bad maskPattern:"+t}},o.getErrorCorrectPolynomial=function(t){for(var r=k([1],0),e=0;e<t;e+=1)r=r.multiply(k([1,C.gexp(e)],0));return r},o.getLengthInBits=function(t,r){if(1<=r&&r<10)switch(t){case a:return 10;case u:return 9;case f:case c:return 8;default:throw"mode:"+t}else if(r<27)switch(t){case a:return 12;case u:return 11;case f:return 16;case c:return 10;default:throw"mode:"+t}else{if(!(r<41))throw"type:"+r;switch(t){case a:return 14;case u:return 13;case f:return 16;case c:return 12;default:throw"mode:"+t}}},o.getLostPoint=function(t){for(var r=t.getModuleCount(),e=0,n=0;n<r;n+=1)for(var o=0;o<r;o+=1){for(var i=0,a=t.isDark(n,o),u=-1;u<=1;u+=1)if(!(n+u<0||r<=n+u))for(var f=-1;f<=1;f+=1)o+f<0||r<=o+f||0==u&&0==f||a==t.isDark(n+u,o+f)&&(i+=1);i>5&&(e+=3+i-5)}for(n=0;n<r-1;n+=1)for(o=0;o<r-1;o+=1){var c=0;t.isDark(n,o)&&(c+=1),t.isDark(n+1,o)&&(c+=1),t.isDark(n,o+1)&&(c+=1),t.isDark(n+1,o+1)&&(c+=1),0!=c&&4!=c||(e+=3)}for(n=0;n<r;n+=1)for(o=0;o<r-6;o+=1)t.isDark(n,o)&&!t.isDark(n,o+1)&&t.isDark(n,o+2)&&t.isDark(n,o+3)&&t.isDark(n,o+4)&&!t.isDark(n,o+5)&&t.isDark(n,o+6)&&(e+=40);for(o=0;o<r;o+=1)for(n=0;n<r-6;n+=1)t.isDark(n,o)&&!t.isDark(n+1,o)&&t.isDark(n+2,o)&&t.isDark(n+3,o)&&t.isDark(n+4,o)&&!t.isDark(n+5,o)&&t.isDark(n+6,o)&&(e+=40);var g=0;for(o=0;o<r;o+=1)for(n=0;n<r;n+=1)t.isDark(n,o)&&(g+=1);return e+=Math.abs(100*g/r/r-50)/5*10},o),C=function(){for(var t=new Array(256),r=new Array(256),e=0;e<8;e+=1)t[e]=1<<e;for(e=8;e<256;e+=1)t[e]=t[e-4]^t[e-5]^t[e-6]^t[e-8];for(e=0;e<255;e+=1)r[t[e]]=e;var n={glog:function(t){if(t<1)throw"glog("+t+")";return r[t]},gexp:function(r){for(;r<0;)r+=255;for(;r>=256;)r-=255;return t[r]}};return n}();function k(t,r){if(void 0===t.length)throw t.length+"/"+r;var e=function(){for(var e=0;e<t.length&&0==t[e];)e+=1;for(var n=new Array(t.length-e+r),o=0;o<t.length-e;o+=1)n[o]=t[o+e];return n}(),n={getAt:function(t){return e[t]},getLength:function(){return e.length},multiply:function(t){for(var r=new Array(n.getLength()+t.getLength()-1),e=0;e<n.getLength();e+=1)for(var o=0;o<t.getLength();o+=1)r[e+o]^=C.gexp(C.glog(n.getAt(e))+C.glog(t.getAt(o)));return k(r,0)},mod:function(t){if(n.getLength()-t.getLength()<0)return n;for(var r=C.glog(n.getAt(0))-C.glog(t.getAt(0)),e=new Array(n.getLength()),o=0;o<n.getLength();o+=1)e[o]=n.getAt(o);for(o=0;o<t.getLength();o+=1)e[o]^=C.gexp(C.glog(t.getAt(o))+r);return k(e,0).mod(t)}};return n}var A=function(){var t=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],r=function(t,r){var e={};return e.totalCount=t,e.dataCount=r,e},e={};return e.getRSBlocks=function(e,n){var o=function(r,e){switch(e){case g.L:return t[4*(r-1)+0];case g.M:return t[4*(r-1)+1];case g.Q:return t[4*(r-1)+2];case g.H:return t[4*(r-1)+3];default:return}}(e,n);if(void 0===o)throw"bad rs block @ typeNumber:"+e+"/errorCorrectionLevel:"+n;for(var i=o.length/3,a=[],u=0;u<i;u+=1)for(var f=o[3*u+0],c=o[3*u+1],l=o[3*u+2],h=0;h<f;h+=1)a.push(r(c,l));return a},e}(),b=function(){var t=[],r=0,e={getBuffer:function(){return t},getAt:function(r){var e=Math.floor(r/8);return 1==(t[e]>>>7-r%8&1)},put:function(t,r){for(var n=0;n<r;n+=1)e.putBit(1==(t>>>r-n-1&1))},getLengthInBits:function(){return r},putBit:function(e){var n=Math.floor(r/8);t.length<=n&&t.push(0),e&&(t[n]|=128>>>r%8),r+=1}};return e},M=function(t){var r=a,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+2<r.length;)t.put(o(r.substring(n,n+3)),10),n+=3;n<r.length&&(r.length-n==1?t.put(o(r.substring(n,n+1)),4):r.length-n==2&&t.put(o(r.substring(n,n+2)),7))}},o=function(t){for(var r=0,e=0;e<t.length;e+=1)r=10*r+i(t.charAt(e));return r},i=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);throw"illegal char :"+t};return n},x=function(t){var r=u,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+1<r.length;)t.put(45*o(r.charAt(n))+o(r.charAt(n+1)),11),n+=2;n<r.length&&t.put(o(r.charAt(n)),6)}},o=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);if("A"<=t&&t<="Z")return t.charCodeAt(0)-"A".charCodeAt(0)+10;switch(t){case" ":return 36;case"$":return 37;case"%":return 38;case"*":return 39;case"+":return 40;case"-":return 41;case".":return 42;case"/":return 43;case":":return 44;default:throw"illegal char :"+t}};return n},m=function(r){var e=f,n=t.stringToBytes(r),o={getMode:function(){return e},getLength:function(t){return n.length},write:function(t){for(var r=0;r<n.length;r+=1)t.put(n[r],8)}};return o},L=function(r){var e=c,n=t.stringToBytesFuncs.SJIS;if(!n)throw"sjis not supported.";!function(){var t=n("友");if(2!=t.length||38726!=(t[0]<<8|t[1]))throw"sjis not supported."}();var o=n(r),i={getMode:function(){return e},getLength:function(t){return~~(o.length/2)},write:function(t){for(var r=o,e=0;e+1<r.length;){var n=(255&r[e])<<8|255&r[e+1];if(33088<=n&&n<=40956)n-=33088;else{if(!(57408<=n&&n<=60351))throw"illegal char at "+(e+1)+"/"+n;n-=49472}n=192*(n>>>8&255)+(255&n),t.put(n,13),e+=2}if(e<r.length)throw"illegal char at "+(e+1)}};return i},D=function(){var t=[],r={writeByte:function(r){t.push(255&r)},writeShort:function(t){r.writeByte(t),r.writeByte(t>>>8)},writeBytes:function(t,e,n){e=e||0,n=n||t.length;for(var o=0;o<n;o+=1)r.writeByte(t[o+e])},writeString:function(t){for(var e=0;e<t.length;e+=1)r.writeByte(t.charCodeAt(e))},toByteArray:function(){return t},toString:function(){var r="";r+="[";for(var e=0;e<t.length;e+=1)e>0&&(r+=","),r+=t[e];return r+="]"}};return r},S=function(t){var r=t,e=0,n=0,o=0,i={read:function(){for(;o<8;){if(e>=r.length){if(0==o)return-1;throw"unexpected end of file./"+o}var t=r.charAt(e);if(e+=1,"="==t)return o=0,-1;t.match(/^\s$/)||(n=n<<6|a(t.charCodeAt(0)),o+=6)}var i=n>>>o-8&255;return o-=8,i}},a=function(t){if(65<=t&&t<=90)return t-65;if(97<=t&&t<=122)return t-97+26;if(48<=t&&t<=57)return t-48+52;if(43==t)return 62;if(47==t)return 63;throw"c:"+t};return i},I=function(t,r,e){for(var n=function(t,r){var e=t,n=r,o=new Array(t*r),i={setPixel:function(t,r,n){o[r*e+t]=n},write:function(t){t.writeString("GIF87a"),t.writeShort(e),t.writeShort(n),t.writeByte(128),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(255),t.writeByte(255),t.writeByte(255),t.writeString(","),t.writeShort(0),t.writeShort(0),t.writeShort(e),t.writeShort(n),t.writeByte(0);var r=a(2);t.writeByte(2);for(var o=0;r.length-o>255;)t.writeByte(255),t.writeBytes(r,o,255),o+=255;t.writeByte(r.length-o),t.writeBytes(r,o,r.length-o),t.writeByte(0),t.writeString(";")}},a=function(t){for(var r=1<<t,e=1+(1<<t),n=t+1,i=u(),a=0;a<r;a+=1)i.add(String.fromCharCode(a));i.add(String.fromCharCode(r)),i.add(String.fromCharCode(e));var f,c,g,l=D(),h=(f=l,c=0,g=0,{write:function(t,r){if(t>>>r!=0)throw"length over";for(;c+r>=8;)f.writeByte(255&(t<<c|g)),r-=8-c,t>>>=8-c,g=0,c=0;g|=t<<c,c+=r},flush:function(){c>0&&f.writeByte(g)}});h.write(r,n);var s=0,v=String.fromCharCode(o[s]);for(s+=1;s<o.length;){var d=String.fromCharCode(o[s]);s+=1,i.contains(v+d)?v+=d:(h.write(i.indexOf(v),n),i.size()<4095&&(i.size()==1<<n&&(n+=1),i.add(v+d)),v=d)}return h.write(i.indexOf(v),n),h.write(e,n),h.flush(),l.toByteArray()},u=function(){var t={},r=0,e={add:function(n){if(e.contains(n))throw"dup key:"+n;t[n]=r,r+=1},size:function(){return r},indexOf:function(r){return t[r]},contains:function(r){return void 0!==t[r]}};return e};return i}(t,r),o=0;o<r;o+=1)for(var i=0;i<t;i+=1)n.setPixel(i,o,e(i,o));var a=D();n.write(a);for(var u=function(){var t=0,r=0,e=0,n="",o={},i=function(t){n+=String.fromCharCode(a(63&t))},a=function(t){if(t<0);else{if(t<26)return 65+t;if(t<52)return t-26+97;if(t<62)return t-52+48;if(62==t)return 43;if(63==t)return 47}throw"n:"+t};return o.writeByte=function(n){for(t=t<<8|255&n,r+=8,e+=1;r>=6;)i(t>>>r-6),r-=6},o.flush=function(){if(r>0&&(i(t<<6-r),t=0,r=0),e%3!=0)for(var o=3-e%3,a=0;a<o;a+=1)n+="="},o.toString=function(){return n},o}(),f=a.toByteArray(),c=0;c<f.length;c+=1)u.writeByte(f[c]);return u.flush(),"data:image/gif;base64,"+u};return t}();return t.stringToBytesFuncs["UTF-8"]=function(t){return function(t){for(var r=[],e=0;e<t.length;e++){var n=t.charCodeAt(e);n<128?r.push(n):n<2048?r.push(192|n>>6,128|63&n):n<55296||n>=57344?r.push(224|n>>12,128|n>>6&63,128|63&n):(e++,n=65536+((1023&n)<<10|1023&t.charCodeAt(e)),r.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|63&n))}return r}(t)},t}();
  const LOGO_BV = 'https://benhviencaungang.github.io/lichtruc/logo.ico';
  const CLS_XN = ['Sinh hoá', 'Huyết đồ', 'Điện giải đồ', 'Đông máu', 'Test nhanh', 'Nước tiểu', 'HbA1c'];   // mục con của Xét nghiệm
  const CLS_IN = ['Xét nghiệm', 'Siêu âm', 'CT Scanner', 'X-quang', 'Điện tim (ECG)', 'Nội soi', 'Đo mật độ xương'];   // + "CLS khác" có ô ghi
  // (Từ 3.12.5 QR chứa Mã BN viết hoa. Phần dưới giữ lại để phiếu in bằng 3.12.4 – QR tên mã hóa chữ số – vẫn quét ra tên có dấu.)
  // Máy quét mã giả lập bàn phím, không gõ được chữ có dấu (TRẦN QUỐC HUY -> "TRN C HUY").
  // Nên QR chứa  QRLT + các byte UTF-8 của tên (mỗi byte 3 chữ số) – toàn chữ số nên máy quét gõ đúng,
  // Unikey/VNI cũng không biến đổi. Extension bắt chuỗi này ở mọi ô nhập trên HIS và đổi lại thành tên CÓ DẤU.
  const maHoaQR = t => 'QRLT' + Array.from(new TextEncoder().encode(String(t || '').replace(/\s+/g, ' ').trim())).map(x => String(x).padStart(3, '0')).join('');
  const RE_QR = /QRLT((?:\d{3})+)/i;
  function giaiMaQR(chuoi) {
    const m = RE_QR.exec(chuoi); if (!m) return null;
    try {
      const byte = new Uint8Array(m[1].match(/\d{3}/g).map(Number));
      if (m[1].match(/\d{3}/g).some(x => +x > 255)) return null;
      return { tu: m.index, dai: m[0].length, ten: new TextDecoder('utf-8', { fatal: true }).decode(byte) };
    } catch (e) { return null; }
  }
  function doiMaQR(o) {
    if (!o || typeof o.value !== 'string' || !/QRLT\d/i.test(o.value)) return false;
    const g = giaiMaQR(o.value); if (!g) return false;
    o.value = o.value.slice(0, g.tu) + g.ten + o.value.slice(g.tu + g.dai);
    const W = o.ownerDocument.defaultView;
    ['input', 'change'].forEach(t => { try { o.dispatchEvent(new W.Event(t, { bubbles: true })); } catch (e) { } });
    return true;
  }
  function ganQuetQR(doc) {
    if (doc.__ltQuetQR) return; doc.__ltQuetQR = true;
    let hen = null;
    // Máy quét thường gõ xong rồi bấm Enter: đổi ngay trước khi HIS xử lý Enter (bắt ở pha capture)
    doc.addEventListener('keydown', e => { if (e.key === 'Enter' || e.keyCode === 13) { clearTimeout(hen); doiMaQR(e.target); } }, true);
    // Máy quét không gửi Enter: đổi sau khi ngừng gõ 120 ms
    doc.addEventListener('input', e => {
      const o = e.target; if (!o || typeof o.value !== 'string' || !/QRLT\d/i.test(o.value)) return;
      clearTimeout(hen); hen = setTimeout(() => doiMaQR(o), 120);
    }, true);
  }
  function svgQR(text) {
    try { taoQR.stringToBytes = taoQR.stringToBytesFuncs['UTF-8']; const q = taoQR(0, 'M'); q.addData(String(text)); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
    catch (e) { return ''; }
  }
  function htmlPhieuBN(b, chon) {
    const d = new Date();
    const gioIn = `${pad(d.getHours())}:${pad(d.getMinutes())} ngày ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    const dong = (nhan, gt, lon) => `<tr><th>${nhan}</th><td${lon ? ' class="lon"' : ''}>${escHTML(gt) || '&nbsp;'}</td></tr>`;
    const o = (ten, co) => `<span class="o"><i>${co ? '✓' : ''}</i>${escHTML(ten)}</span>`;
    const ds = chon.ds || [];
    const khac = (chon.khac || '').trim();
    return '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Phiếu thông tin bệnh nhân</title><style>' +
      '@page{size:A5 portrait;margin:9mm 10mm 10mm}*{box-sizing:border-box}' +
      'body{margin:0;font:12pt/1.35 "Times New Roman",Times,serif;color:#000}' +
      '.dau{display:flex;align-items:center;gap:3mm}.dau img{width:17mm;height:17mm;object-fit:contain}' +
      '.bv{flex:1;font-size:11pt;line-height:1.35}.bv b{display:block;font-size:12pt}' +
      '.qr{text-align:center;font-size:10pt;font-weight:bold;width:24mm}.qr svg{display:block;width:21mm;height:21mm;margin:0 auto 1mm}' +
      'h1{text-align:center;font-size:15pt;margin:3.5mm 0 2mm;text-transform:uppercase}' +
      'table{width:100%;border-collapse:collapse}th{width:31%;text-align:left;font-weight:normal;vertical-align:top;padding:1.3mm 2mm 1.3mm 0;white-space:nowrap}' +
      'td{padding:1.3mm 0;border-bottom:1px dotted #777;vertical-align:top;font-weight:bold}td.lon{font-size:14.5pt;text-transform:uppercase}' +
      '.cls{margin-top:3mm;border:1px solid #000;border-radius:2mm;padding:2mm 3mm}.cls h2{margin:0 0 2mm;font-size:12.5pt;text-transform:uppercase}' +
      '.luoi{display:grid;grid-template-columns:repeat(3,1fr);gap:2mm 3mm}' +
      '.o{display:flex;align-items:center;gap:2mm;white-space:nowrap}.o i{font-style:normal;display:inline-flex;align-items:center;justify-content:center;width:4.6mm;height:4.6mm;border:1.3px solid #000;font-weight:bold;font-size:11pt;line-height:1}' +
      '.xn{grid-column:1/-1;display:flex;align-items:flex-start;gap:3mm;padding-bottom:1.5mm;border-bottom:1px dashed #999}.xn .con{flex:1;display:grid;grid-template-columns:repeat(4,auto);gap:1.6mm 4mm;justify-content:start}' +
      '.khac{display:flex;align-items:flex-end;gap:2mm;margin-top:2.2mm}.khac b{flex:1;font-weight:bold;border-bottom:1px dotted #777;min-height:5.5mm}' +
      '.cuoi{margin-top:2mm;text-align:right;font-size:10pt;font-style:italic}' +
      '</style></head><body>' +
      `<div class="dau"><img src="${LOGO_BV}" alt=""><div class="bv"><b>BỆNH VIỆN ĐA KHOA KHU VỰC CẦU NGANG</b>${escHTML(b.khoa || 'Khoa Khám bệnh')}</div>` +
      `<div class="qr">${b.maBN ? svgQR(b.maBN.toUpperCase()) : ''}${escHTML(b.maBN.toUpperCase())}</div></div>` +
      '<h1>Phiếu thông tin bệnh nhân</h1><table>' +
      dong('Mã BN:', b.maBN.toUpperCase()) +
      dong('Họ và tên:', b.ten, true) +
      dong('Giới tính:', b.gioiTinh) +
      dong('Ngày sinh:', b.ngaySinh) +
      dong('Địa chỉ:', b.diaChi) +
      (b.sdt ? dong('Số điện thoại:', b.sdt) : '') +
      dong('Đối tượng:', b.doiTuong) +
      dong('Số thẻ BHYT:', b.soThe) +
      dong('Thời hạn BHYT:', b.thoiHan) +
      dong('Tuyến:', b.tuyen) +
      dong('Thời gian từ:', b.thoiGianTu) +
      '</table><div class="cls"><h2>Cận lâm sàng</h2><div class="luoi">' +
      CLS_IN.map(t => t === 'Xét nghiệm'
        ? `<div class="xn">${o(t + ':', ds.includes(t))}<div class="con">${CLS_XN.map(c => o(c, (chon.con || []).includes(c))).join('')}</div></div>`
        : o(t, ds.includes(t))).join('') +
      `</div><div class="khac">${o('CLS khác:', !!(chon.coKhac || khac))}<b>${escHTML(khac)}</b></div></div>` +
      `<div class="cuoi">In lúc ${gioIn}</div></body></html>`;
  }
  function moChonCLS(doc, xong) {
    const cu = doc.getElementById('lt-chon-cls'); if (cu) cu.remove();
    const nen = doc.createElement('div'); nen.id = 'lt-chon-cls';
    nen.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center';
    const hop = doc.createElement('div');
    hop.style.cssText = 'background:#fff;border-radius:10px;padding:16px 18px;width:400px;max-width:94vw;font:14px/1.5 Arial,sans-serif;color:#222;box-shadow:0 10px 30px rgba(0,0,0,.3)';
    const nhan = 'display:flex;align-items:center;gap:7px;padding:5px 6px;border:1px solid #d6e4df;border-radius:6px;cursor:pointer;margin:0;font-weight:normal';
    hop.innerHTML = '<div style="font-weight:bold;font-size:15px;color:#0b6b50;margin-bottom:4px">🖨 In phiếu thông tin bệnh nhân</div>' +
      '<div style="color:#666;font-size:12.5px;margin-bottom:10px">Tích cận lâm sàng cần làm (tích nhiều hoặc không tích đều in được):</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' +
      CLS_IN.map((t, i) => t === 'Xét nghiệm'
        ? `<div style="${nhan};grid-column:1/-1;cursor:default;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:7px;margin:0;font-weight:bold;cursor:pointer"><input type="checkbox" data-cls="${i}" data-xn="1" style="margin:0;width:16px;height:16px">${escHTML(t)}</label>` +
          '<div style="flex-basis:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:4px 8px;padding:4px 0 0 23px">' + CLS_XN.map((c, j) => `<label style="display:flex;align-items:center;gap:6px;margin:0;font-weight:normal;cursor:pointer"><input type="checkbox" data-con="${j}" style="margin:0;width:16px;height:16px">${escHTML(c)}</label>`).join('') + '</div></div>'
        : `<label style="${nhan}"><input type="checkbox" data-cls="${i}" style="margin:0;width:16px;height:16px">${escHTML(t)}</label>`).join('') +
      `<label style="${nhan};grid-column:1/-1"><input type="checkbox" data-khac="1" style="margin:0;width:16px;height:16px">CLS khác:` +
      '<input type="text" data-ghi="1" placeholder="ghi tên (nếu có)" style="flex:1;min-width:0;border:0;border-bottom:1px solid #aaa;outline:0;font:inherit;padding:1px 2px"></label></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">' +
      '<button type="button" data-huy="1" style="padding:6px 14px;border:1px solid #bbb;border-radius:6px;background:#f4f4f4;cursor:pointer;font:inherit">Hủy</button>' +
      '<button type="button" data-in="1" style="padding:6px 16px;border:0;border-radius:6px;background:#0e8a66;color:#fff;font:bold 14px Arial,sans-serif;cursor:pointer">In phiếu (A5)</button></div>';
    nen.appendChild(hop); (doc.body || doc.documentElement).appendChild(nen);
    const ghi = hop.querySelector('[data-ghi]'), chkKhac = hop.querySelector('[data-khac]');
    ghi.addEventListener('input', () => { if (ghi.value.trim()) chkKhac.checked = true; });
    // Tích Sinh hoá / Huyết đồ -> tự tích Xét nghiệm; bỏ Xét nghiệm -> bỏ luôn mục con
    const chkXN = hop.querySelector('[data-xn]'), cacCon = Array.from(hop.querySelectorAll('[data-con]'));
    cacCon.forEach(c => c.addEventListener('change', () => { if (c.checked) chkXN.checked = true; }));
    chkXN.addEventListener('change', () => { if (!chkXN.checked) cacCon.forEach(c => { c.checked = false; }); });
    const dong = () => { nen.remove(); doc.removeEventListener('keydown', phim, true); };
    const inNgay = () => {
      const ds = Array.from(hop.querySelectorAll('[data-cls]')).filter(c => c.checked).map(c => CLS_IN[+c.dataset.cls]);
      const con = cacCon.filter(c => c.checked).map(c => CLS_XN[+c.dataset.con]);
      const chon = { ds, con, coKhac: chkKhac.checked, khac: chkKhac.checked ? ghi.value : '' };
      dong(); xong(chon);
    };
    function phim(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dong(); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); inNgay(); }
    }
    doc.addEventListener('keydown', phim, true);
    hop.querySelector('[data-huy]').onclick = dong;
    hop.querySelector('[data-in]').onclick = inNgay;
    nen.addEventListener('click', e => { if (e.target === nen) dong(); });
    setTimeout(() => { try { hop.querySelector('[data-in]').focus(); } catch (e) { } }, 30);
  }
  function inPhieuBN(doc, nut) {
    const b = layThongTinBN(doc);
    b.khoa = deptHIS(doc).replace(/\s+/g, ' ');   // khoa của người đăng nhập (thanh dưới HIS), trống -> Khoa Khám bệnh
    if (!b.maBN && !b.ten) {
      const cu = nut.textContent; nut.textContent = '⚠ Chưa chọn bệnh nhân'; nut.disabled = true;
      setTimeout(() => { nut.textContent = cu; nut.disabled = false; }, 2500);
      return;
    }
    moChonCLS(doc, chon => {
      const cu = doc.getElementById('lt-in-bn-khung'); if (cu) cu.remove();
      const f = doc.createElement('iframe'); f.id = 'lt-in-bn-khung';
      f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      (doc.body || doc.documentElement).appendChild(f);
      const w = f.contentWindow; w.document.open(); w.document.write(htmlPhieuBN(b, chon)); w.document.close();
      let daIn = false;
      const goIn = () => { if (daIn) return; daIn = true; setTimeout(() => { try { w.focus(); w.print(); } catch (e) { console.warn('[Lịch trực] Không in được phiếu', e); } }, 150); };
      const anh = w.document.querySelector('img');
      if (!anh || anh.complete) goIn(); else { anh.onload = goIn; anh.onerror = () => { anh.remove(); goIn(); }; setTimeout(goIn, 3000); }
    });
  }
  function ganInPhieuBN(doc) {
    if (doc.getElementById('lt-in-bn')) return;
    const khung = doc.getElementById('divContentHC'); if (!khung) return;
    const hang = doc.createElement('div'); hang.className = 'col-xs-12 low-padding'; hang.style.cssText = 'margin:2px 0 6px';
    const nut = doc.createElement('button'); nut.type = 'button'; nut.id = 'lt-in-bn';
    nut.textContent = '🖨 In phiếu thông tin bệnh nhân';
    nut.title = 'In phiếu khổ A5: thông tin hành chính, mã QR Mã BN và cận lâm sàng cần làm';
    nut.style.cssText = 'width:100%;padding:5px 8px;border:1px solid #0b6b50;border-radius:5px;background:#0e8a66;color:#fff;font:bold 13px Arial,sans-serif;cursor:pointer';
    nut.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); inPhieuBN(doc, nut); });
    hang.appendChild(nut);
    const sau = Array.from(khung.children).find(c => c.tagName === 'DIV');
    khung.insertBefore(hang, sau || null);
  }

  // =================================================================
  // Tìm form ở trang hiện tại và trong mọi khung iframe cùng tên miền
  // =================================================================
  function scan(doc, depth) {
    if (!doc || depth > 6) return;
    try {
      const root = doc.documentElement;
      if (root) ganQuetQR(doc);   // đổi mã QR tên bệnh nhân (chữ số) thành tên có dấu khi quét
      if (doc.getElementById('footer-content-fullname')) checkRaTruc(doc);
      if (doc.getElementById('cboLOAIBENHANID')) ganNhacLoaiBA(doc);
      if (root && doc.getElementById('btnKySo') && laTrangKyCap(doc) && doc.body) ganKyCap(doc);
      if (root && doc.getElementById('divContentHC') && doc.getElementById('txtMABENHNHAN') && laTrangKhamNgoaiTru(doc)) ganInPhieuBN(doc);   // chỉ màn hình khám ngoại trú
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
