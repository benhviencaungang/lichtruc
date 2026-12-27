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
    VERSION: '3.11.1',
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
  //  1) Được ký lúc này không?  Người TRỰC ký được tới 7h sáng hôm sau; người RA TRỰC (sau 7h) -> KHÔNG được ký;
  //     người không trực (làm ngày) chỉ ký được 7h00–17h00. Không được ký -> báo ngay + chặn nút Ký số.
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
        const quyTac = `Quy tắc ký: người trực ký được đến ${CFG.GIO_GIAO_CA}h sáng hôm sau; người không trực chỉ ký được ${hc} hằng ngày.`;
        // 1) Người đang ký có được ký vào lúc này không?
        if (trucNgay(homNay)) {
          // đang trong ca trực (tới 7h sáng hôm sau) -> được ký
        } else if (trucNgay(homQua)) {
          const ld = await ldNgay(homNay);
          kq = { cam: true, key: 'ratruc|' + ten + '|' + homNay, tieuDe: `⛔ ${ten} đã RA TRỰC – không được ký`,
            dong: [`${ten} trực ngày ${vn(homQua)}, đã hết ca lúc ${CFG.GIO_GIAO_CA}h sáng ${vn(homNay)}.`,
              ...(ld.length ? [`Lãnh đạo trực hôm nay: ${ld.join(', ')}.`] : []), ...thongTin, quyTac] };
          veBao(kq); return baoNgay();
        } else if (gio < CFG.GIO_GIAO_CA * 60 || gio > CFG.GIO_HET_HANH_CHINH * 60) {
          kq = { cam: true, key: 'ngoaigio|' + ten + '|' + homNay + '|' + (gio > 720 ? 'toi' : 'sang'), tieuDe: `⛔ Ngoài ${hc} – ${ten} không được ký`,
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
      await hoiTruocKhiKy(kq);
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
        if (r.cam) {   // không được ký: chỉ có nút đóng
          root.querySelector('.hd').textContent = '⛔ KHÔNG ĐƯỢC KÝ';
          root.querySelector('.ky').remove();
          root.querySelector('.huy').textContent = 'Đã hiểu, đóng';
        }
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
    const canHoi = () => kq && !kq.ok && !kq.loi && (kq.cam || dongY !== kq.key);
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
        if (await hoiTruocKhiKy(kq) && !kq.cam) { dongY = kq.key; bamLai(b); }
      })();
    }, true);

    const hen = setInterval(() => { if (!doc.defaultView) { clearInterval(hen); return; } kiemTra(); }, 1500);
    kiemTra();
  }

  // =================================================================
  // Tìm form ở trang hiện tại và trong mọi khung iframe cùng tên miền
  // =================================================================
  function scan(doc, depth) {
    if (!doc || depth > 6) return;
    try {
      const root = doc.documentElement;
      if (doc.getElementById('footer-content-fullname')) checkRaTruc(doc);
      if (doc.getElementById('cboLOAIBENHANID')) ganNhacLoaiBA(doc);
      if (root && doc.getElementById('btnKySo') && laTrangKyCap(doc) && doc.body) ganKyCap(doc);   // gắn ở khung có nút Ký số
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
