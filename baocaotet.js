// ============================================================================
//  baocaotet.js - Báo cáo Lễ, Tết (baocaotet.html)
//  Đăng nhập: tài khoản Lịch trực (auth-shared.js). Lưu: bảng Supabase "BaoCaoTet".
//  Khoa gửi trước 06:35, gửi lại được đến 07:00. 07:00 tự động chốt; Admin KHTH chốt sớm hoặc mở chốt lại được.
//  Giờ và quyền do máy chủ kiểm soát (trigger bct_ghi_vet trong baocaotet.sql), trang này chỉ hiển thị.
// ============================================================================
'use strict';

// Các khoa phải báo cáo: mã trong Lịch trực -> tên trên phiếu (trùng danh sách trong baocaotet.sql)
const KHOA_BC = { NOI: 'Nội', NGOAI: 'Ngoại', SAN: 'Sản', NHI: 'Nhi', HSCC: 'Cấp Cứu', YHCT: 'YHCT', GMHS: 'Gây Mê' };
const TOAN_VIEN = '__ALL';
const DONG = [{ stt: 1, ten: 'Tai nạn giao thông*' }, { stt: 5, ten: 'Các đối tượng người bệnh còn lại' }];
const COT = ['TS (1)', 'TS', 'BHYT', 'Nội trú', 'Ngoại', 'Nội', 'TS', 'TL về', 'Tại CS', 'Trước CS', 'TS (7.1)', 'Nặng (7.2)'];
const COT_BNCU = 0, COT_CHUYEN_NOI = 5, COT_HIENCO = 10, COT_NANG = 11;
const CHI_SO = [
    { id: 'phauThuat', ten: 'Số ca phẫu thuật (loại 3 trở lên)', stt: 6, trai: true, nguon: 'GMHS' },
    { id: 'ptCapCuu', ten: 'Trong đó, Phẫu thuật cấp cứu do tai nạn', con: true, trai: true, nguon: 'NGOAI' },
    { id: 'ptKhac', ten: 'Trong đó, các phẫu thuật khác', con: true, trai: true, tuTinh: true },
    { id: 'tongSinh', ten: 'TS trẻ sinh tại CSKCB', stt: 9, trai: true, nguon: 'SAN' },
    { id: 'sinhMo', ten: 'Trong đó, số trẻ sinh mổ đẻ', con: true, nguon: 'SAN' },
    { id: 'mauDuTru', ten: 'Tổng số máu dự trữ (ml)', stt: 11 },
    { id: 'xeCuuThuong', ten: 'Số lượt xe cứu thương', stt: 12 },
    { id: 'duongDayNong', ten: 'Đường dây nóng', stt: 13 }
];
// Lãnh đạo trực chuyên môn ngoài Ban Giám đốc: tên -> chức vụ (điện thoại, email lấy từ Quản lý Nhân sự hoặc danh bạ trên máy chủ)
const LANH_DAO_KHAC = { 'Nguyễn Thanh Hùng': 'Trưởng Phòng KHTH', 'Sơn Thị Chanh Trị': 'Lãnh đạo trực chuyên môn' };
const LANH_DAO_MAC_DINH = 'Nguyễn Thanh Hùng';   // chọn người khác thì trang nhớ người đó cho các lần sau
const DS_NGUOI_LAP = ['Trần Quốc Huy', 'Giang Hoàng Tỷ', 'Phạm Trần Đức Huy', 'Nguyễn Đăng Khoa'];
const MA_BGD = ['BGD', 'BANGIAMDOC'], MA_KHTH = ['KHTH', 'CNTT'];

const $ = id => document.getElementById(id);
let nguoiDung = null, laAdmin = false, dsKhoa = [];
let nhanVien = [];   // nhân viên các khoa được phép + Ban Giám đốc (chỉ Admin): để chọn lãnh đạo
const HAN_GUI = '06:35', HAN_SUA = '07:00';   // đổi HAN_SUA thì đổi cả trong baocaotet.sql
let banGui = null;      // báo cáo đã gửi của khoa + ngày đang mở ở màn Lập báo cáo
let moChot = null;       // dòng 'đang mở chốt' của ngày vừa tải (sau 07:00 Admin KHTH mở lại)
let chotNhap = null, moNhap = null;    // thông tin chốt của ngày đang mở ở màn Lập báo cáo
let anMenu = null;      // menu đang ẩn với nhân viên? null: máy chủ chưa có bảng cài đặt
let danhBa = { dn: '', ld: '', nguoi: {} };
let coDuyet = true;     // false: máy chủ chưa chạy bản SQL có duyệt / chốt
let bnCuTuDong = false, kyTong = '';
let man = 'nhap', khoaNhap = '', nhap = null, dangXem = null, homNay = '', luotTai = 0;

// ---------- Ngày ----------
const p2 = n => String(n).padStart(2, '0');
const ngayMay = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const tachNgay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const congNgay = (s, n) => { const d = tachNgay(s); d.setDate(d.getDate() + n); return ngayMay(d); };
const ngayVN = s => s.split('-').reverse().join('/');
const hanLuc = (ngay, gio) => new Date(`${ngay}T${gio}:00+07:00`).getTime();
const gioVN = ts => { const d = new Date(new Date(ts).getTime() + 7 * 3600000).toISOString(); return `${d.slice(11, 16)} ngày ${d.slice(8, 10)}/${d.slice(5, 7)}`; };
const guiTre = b => new Date(b.NgayTao).getTime() >= hanLuc(b.NgayBaoCao, HAN_GUI);
const conLai = ms => { const p = Math.ceil(ms / 60000), g = Math.floor(p / 60); return g >= 24 ? `${Math.floor(g / 24)} ngày ${g % 24} giờ` : g ? `${g} giờ ${p % 60} phút` : `${p} phút`; };
const so = v => Math.max(0, parseInt(v, 10) || 0);
const oBang = (stt, c) => document.querySelector(`#than-bang input[data-dong="${stt}"][data-cot="${c}"]`);

// ---------- Khởi tạo ----------
function baoTin(msg) { $('thong-bao').textContent = msg; ['nhap', 'xem'].forEach(x => $('nav-' + x).classList.add('hidden')); lucide.createIcons(); $('thong-bao').classList.remove('hidden'); $('man-chinh').classList.add('hidden'); }

function loiDeHieu(e) {
    const m = (e && (e.message || String(e))) || '';
    if (e && (e.code === 'PGRST205' || e.code === '42P01')) return 'Chưa tạo bảng lưu dữ liệu. CNTT cần chạy file baocaotet.sql trên Supabase.';
    if (e && e.code === '42501') return 'Tài khoản không có quyền thực hiện việc này.';
    if (/fetch|network/i.test(m)) return 'Mất kết nối mạng, vui lòng thử lại.';
    if (e && (e.code === 'PGRST202' || e.code === 'PGRST204')) return 'Máy chủ chưa có phần duyệt / chốt. CNTT cần chạy lại file baocaotet.sql.';
    return m || 'Lỗi không xác định.';
}

function dungBang() {
    const vien = 'border border-slate-300 print:border-black';
    $('hang-cot').innerHTML = COT.map(t => `<th class="${vien}">${t}</th>`).join('');
    $('than-bang').innerHTML = DONG.map(d => `<tr><td class="${vien} font-bold text-slate-400 print:text-black">${d.stt}</td><td class="${vien} text-left px-3 font-bold text-[11px]">${d.ten}</td>` +
        COT.map((_, c) => `<td class="${vien} p-0"><input type="number" min="0" inputmode="numeric" aria-label="${d.ten} - ${COT[c]}" data-dong="${d.stt}" data-cot="${c}" value="0" class="input-focus w-full text-center font-bold text-[12px] py-2 outline-none"></td>`).join('') + '</tr>').join('');
    $('chan-bang').innerHTML = `<tr><td class="${vien}">-</td><td class="${vien} text-left px-3 text-[11px]">TỔNG CỘNG</td>${COT.map((_, c) => `<td class="${vien}" data-tong="${c}">0</td>`).join('')}</tr>`;
    const dongCS = s => `<tr class="border-b border-slate-200 print:border-black"><td class="w-10 text-center font-bold text-slate-400 border-r print:text-black">${s.stt || ''}</td><td class="text-left px-3 ${s.con ? 'indent-item text-[11px]' : 'font-bold text-[11px]'}">${s.ten}${s.nguon ? `<span class="no-print block text-[10px] font-normal text-slate-500">Toàn viện lấy số của khoa ${KHOA_BC[s.nguon]}</span>` : ''}</td><td class="w-28 p-0 border-l"><input type="number" min="0" inputmode="numeric" aria-label="${s.ten}" id="cs-${s.id}" value="0" class="input-focus w-full text-right font-black text-medical-700 outline-none p-2 text-[12px] print:text-black"></td></tr>`;
    $('chi-so-trai').innerHTML = CHI_SO.filter(s => s.trai).map(dongCS).join('');
    $('chi-so-phai').innerHTML = CHI_SO.filter(s => !s.trai).map(dongCS).join('');
    document.querySelectorAll('#phieu input[type=number]').forEach(o => {
        o.addEventListener('focus', () => o.select());
        o.addEventListener('wheel', () => o.blur(), { passive: true });   // lăn chuột không làm đổi số
        o.addEventListener('input', () => tinhToan(o));
    });
}

async function khoiTao() {
    try {
        // Chưa đăng nhập: authGuard đưa về index.html; ghi nhớ để đăng nhập xong quay lại đây (index.html đọc 'veTrang')
        try { sessionStorage.setItem('veTrang', 'baocaotet.html'); } catch (e) { }
        nguoiDung = await authGuard();
        if (!nguoiDung) return;
        if (!nguoiDung.must_change) try { sessionStorage.removeItem('veTrang'); } catch (e) { }
        if (nguoiDung.NgayNghi) return authLogout();
        if (nguoiDung.must_change) { location.href = 'index.html'; return; }   // phải đổi mật khẩu trước
    } catch (e) { return baoTin('Không kiểm tra được đăng nhập: ' + loiDeHieu(e)); }

    laAdmin = nguoiDung.Role === 'Admin_KHTH';
    const cuaToi = (nguoiDung.KhoaList || []).map(k => String(k).trim());
    dsKhoa = Object.keys(KHOA_BC).filter(k => laAdmin || cuaToi.includes(k));
    $('ten-nguoi-dung').textContent = nguoiDung.HoTen || '';
    if (!dsKhoa.length) return baoTin('Tài khoản của bạn không thuộc khoa phải lập báo cáo này (Nội, Ngoại, Sản, Nhi, Cấp Cứu, YHCT, Gây Mê).');

    const { data: ch, error: loiCH } = await _supabase.from('BaoCaoTet_CauHinh').select('GiaTri').eq('Khoa', 'AnMenu');
    anMenu = loiCH ? null : !!(ch.length && ch[0].GiaTri === '1');
    if (anMenu && !laAdmin) return baoTin('Đợt báo cáo Lễ, Tết đã kết thúc. Cần gửi hoặc xem lại báo cáo: liên hệ CNTT (KHTH).');

    dungBang();
    khoaNhap = dsKhoa.includes(nguoiDung.ActiveKhoa) ? nguoiDung.ActiveKhoa : dsKhoa[0];
    dsKhoa.forEach(k => { $('chon-khoa').add(new Option(KHOA_BC[k], k)); $('x-khoa').add(new Option(KHOA_BC[k], k)); });
    if (laAdmin) {
        $('nav-tong').classList.remove('hidden');
    }
    await taiNhanVien();
    $('nut-dien').href = 'javascript:' + encodeURIComponent('(' + dienPhanMem + ')();void 0');
    $('nut-dien').onclick = e => { e.preventDefault(); alert('Đừng bấm ở đây. Hãy KÉO nút này lên thanh dấu trang (Ctrl + Shift + B để hiện), rồi bấm nó khi đang ở trang phần mềm báo cáo.'); };
    if (laAdmin) {
        await taiDanhBa();
        ['t-ld', 'k-ld-ten'].forEach(id => { napLanhDao($(id), [['Ban Giám đốc', MA_BGD]], ''); Object.keys(LANH_DAO_KHAC).forEach(t => datLanhDao($(id), t)); $(id).value = ''; });
        new Set([...DS_NGUOI_LAP, ...nhanVien.filter(n => n.khoa.some(k => MA_KHTH.includes(k))).map(n => n.ten)]).forEach(t => $('ds-nguoi-lap').append(new Option('', t)));
        $('k-dn').value = danhBa.dn; $('k-bc-ten').value = nguoiDung.HoTen || ''; dienKip(2);
        hienMenu();
    }
    $('x-khoa').selectedIndex = 0;
    homNay = ngayMay();
    ['x-tu', 'x-den', 't-ngay', 't-tu', 't-den'].forEach(id => { $(id).value = homNay; });
    if (laAdmin) $('t-lap').value = nguoiDung.HoTen || '';
    $('chon-khoa').value = khoaNhap;
    nhap = phieuTrong(ngayCanLap(), khoaNhap);
    $('thong-bao').classList.add('hidden');
    $('man-chinh').classList.remove('hidden');
    chuyenMan(laAdmin ? 'tong' : 'nhap');
    lucide.createIcons();
    setInterval(sangNgayMoi, 60000);
    setInterval(() => { if (man === 'nhap') capNhatTrangThai(); }, 10000);
    setInterval(tuLamMoi, 60000);
}

// ---------- Danh sách chọn lãnh đạo ----------
async function taiNhanVien() {
    const ma = [...dsKhoa, ...(laAdmin ? [...MA_BGD, ...MA_KHTH] : [])];
    const { data, error } = await _supabase.from('NhanVien').select(laAdmin ? '*' : 'MaNV, HoTen, MaKhoa, NgayNghi').or(ma.map(k => `MaKhoa.ilike.%${k}%`).join(',')).limit(1000);
    if (error) { alert('Không tải được danh sách nhân viên: ' + loiDeHieu(error)); return; }
    const goiTen = t => t.trim().split(/\s+/).pop();
    nhanVien = (data || []).filter(n => n.HoTen && !(n.NgayNghi && String(n.NgayNghi).slice(0, 10) <= ngayMay()))
        .map(n => ({ ma: String(n.MaNV).trim(), sdt: String(n.SDT || '').trim(), email: String(n.Email || '').trim(), ten: n.HoTen.trim(), khoa: String(n.MaKhoa || '').split(',').map(k => k.trim()) }))
        .sort((a, b) => goiTen(a.ten).localeCompare(goiTen(b.ten), 'vi') || a.ten.localeCompare(b.ten, 'vi'));
}

// nhom: [[tên nhóm, [mã khoa...]]]; tên đang lưu mà không còn trong danh sách vẫn được giữ
function napLanhDao(o, nhom, dangChon) {
    o.replaceChildren(new Option('-- Chọn lãnh đạo --', ''));
    nhom.forEach(([ten, ma]) => {
        const g = document.createElement('optgroup'); g.label = ten;
        [...new Set(nhanVien.filter(n => n.khoa.some(k => ma.includes(k))).map(n => n.ten))].forEach(t => g.append(new Option(t, t)));
        if (g.children.length) o.append(g);
    });
    datLanhDao(o, dangChon);
}
function datLanhDao(o, ten) {
    ten = ten || '';
    if (![...o.options].some(x => x.value === ten)) o.add(new Option(ten, ten));
    o.value = ten;
}

// Ngày cần lập báo cáo: trước 07:00 là hôm nay, từ 07:00 hôm nay đã tự chốt nên là ngày mai
const ngayCanLap = () => Date.now() < hanLuc(ngayMay(), HAN_SUA) ? ngayMay() : congNgay(ngayMay(), 1);

// Để trang mở qua đêm: sang ngày mới thì tự chuyển phiếu, trừ khi đang nhập dở
function sangNgayMoi() {
    const moi = ngayMay();
    if (moi === homNay) return;
    homNay = moi;
    if (man === 'nhap') nhap = docPhieu();
    if (nhap.NgayBaoCao >= ngayCanLap() || (daNhap(nhap) && !chotNhap)) return;
    moNgay(ngayCanLap());
}
function moNgay(ngay) {
    nhap = phieuTrong(ngay, khoaNhap); banGui = null; chotNhap = moNhap = null;
    if (man === 'nhap') { ghiPhieu(nhap, false); taiBNCu(); }
}

// Mỗi phút xem có gì mới (khoa vừa gửi, CNTT vừa duyệt / chốt) mà không đụng tới số đang nhập
async function tuLamMoi() {
    if (document.hidden) return;
    if (man === 'nhap') return taiBNCu(true);
    if (man !== 'tong' || !dangXem && !kyTong) return;
    const ngay = $('t-ngay').value;
    if (dangXem && (dangXem.tu !== ngay || dangXem.den !== ngay)) return;
    const [{ data }, chot] = await Promise.all([_supabase.from('BaoCaoTet').select('*').eq('NgayBaoCao', ngay), taiChot(ngay)]);
    if (data && man === 'tong' && $('t-ngay').value === ngay && kyCua(data, chot) !== kyTong) chayTong('xem', false);
}
const kyCua = (ds, chot) => JSON.stringify([ds.map(r => [r.Id, r.NgaySua, r.NgayDuyet]).sort(), !!chot]);

async function taiChot(ngay) {
    const { data, error } = await _supabase.from('BaoCaoTet_Chot').select('NgayBaoCao, NgayChot, TenNguoiChot, DaMo').eq('NgayBaoCao', ngay);
    moChot = null;
    if (error) { if (['PGRST205', '42P01', '42703'].includes(error.code)) coDuyet = false; return null; }
    coDuyet = true;
    if (data[0] && !data[0].DaMo) return data[0];
    if (data[0]) { moChot = data[0]; return null; }
    return tuChot(ngay);
}
// Không ai chốt tay: đúng 07:00 là chốt (máy chủ cũng tính y như vậy, hàm bct_da_chot)
const tuChot = ngay => Date.now() >= hanLuc(ngay, HAN_SUA) ? { tuDong: true, NgayChot: new Date(hanLuc(ngay, HAN_SUA)).toISOString() } : null;

// ---------- Phiếu <-> màn hình ----------
function phieuTrong(ngay, khoa) {
    return {
        NgayBaoCao: ngay, MaKhoa: khoa, NguoiLap: nguoiDung.HoTen || '', SoDienThoai: nguoiDung.SDT ? String(nguoiDung.SDT) : '', LanhDao: '',
        SoLieu: Object.fromEntries(DONG.map(d => [d.stt, Array(12).fill(0)])),
        ChiSo: { ...Object.fromEntries(CHI_SO.map(s => [s.id, 0])), dienBien: '' }
    };
}
// BN cũ có thể do máy điền nên không tính là "đã nhập"
const daNhap = p => DONG.some(d => p.SoLieu[d.stt].some((v, c) => c !== COT_BNCU && v > 0)) || CHI_SO.some(s => p.ChiSo[s.id] > 0) || !!p.ChiSo.dienBien;

function docPhieu() {
    const goc = man === 'nhap' ? { NgayBaoCao: $('ngay').value, MaKhoa: khoaNhap } : {};
    return Object.assign(goc, {
        NguoiLap: $('nguoi-lap').value.trim(), SoDienThoai: $('sdt').value.trim(), LanhDao: $('lanh-dao').value.trim(),
        SoLieu: Object.fromEntries(DONG.map(d => [d.stt, COT.map((_, c) => so(oBang(d.stt, c).value))])),
        ChiSo: { ...Object.fromEntries(CHI_SO.map(s => [s.id, so($('cs-' + s.id).value)])), dienBien: $('dien-bien').value.trim() }
    });
}

function khoaO(o, khoa) { o.readOnly = khoa; o.classList.toggle('input-readonly-custom', khoa); }

function ghiPhieu(p, chiXem) {
    DONG.forEach(d => COT.forEach((_, c) => { const o = oBang(d.stt, c); o.value = so((p.SoLieu[d.stt] || [])[c]); khoaO(o, chiXem); }));
    CHI_SO.forEach(s => { const o = $('cs-' + s.id); o.value = so(p.ChiSo[s.id]); khoaO(o, chiXem || !!s.tuTinh); });
    $('dien-bien').value = p.ChiSo.dienBien || ''; $('dien-bien').readOnly = chiXem;
    $('nguoi-lap').value = p.NguoiLap || ''; $('sdt').value = p.SoDienThoai || '';
    const k = man === 'nhap' ? khoaNhap : man === 'xem' && dangXem ? dangXem.khoa : '';
    // Khoa: chọn trong nhân viên khoa. Admin KHTH: thêm Ban Giám đốc lên đầu
    napLanhDao($('lanh-dao'), [...(laAdmin ? [['Ban Giám đốc', MA_BGD]] : []), ...(k ? [['Khoa ' + KHOA_BC[k], [k]]] : [])], p.LanhDao);
    if (man === 'nhap') $('ngay').value = p.NgayBaoCao;
    tinhTong(); capNhatChuKy();
}

function tinhTong() {
    COT.forEach((_, c) => { document.querySelector(`[data-tong="${c}"]`).textContent = DONG.reduce((t, d) => t + so(oBang(d.stt, c).value), 0); });
}

function tinhToan(o) {
    tinhTong();
    if (o.dataset.cot === String(COT_CHUYEN_NOI)) $('cs-xeCuuThuong').value = DONG.reduce((t, d) => t + so(oBang(d.stt, COT_CHUYEN_NOI).value), 0);
    if (o.id === 'cs-phauThuat' || o.id === 'cs-ptCapCuu') $('cs-ptKhac').value = Math.max(0, so($('cs-phauThuat').value) - so($('cs-ptCapCuu').value));
}

const chucDanh = ten => ten === 'Dương Trung Hiếu' ? 'GIÁM ĐỐC' : ['Lê Thị Hạnh Dung', 'Trần Văn Bửu'].includes(ten) ? 'PHÓ GIÁM ĐỐC' : LANH_DAO_KHAC[ten] || 'Lãnh đạo trực đơn vị';
function capNhatChuKy() {
    $('in-dien-bien').textContent = $('dien-bien').value.trim() || 'Không có.';
    $('in-nguoi-lap').textContent = $('nguoi-lap').value;
    $('in-lanh-dao').textContent = $('lanh-dao').value;
    $('in-chuc-danh').textContent = chucDanh($('lanh-dao').value.trim());
}

function ghiTieuDe(tenKhoa, tu, den) {
    const d = tachNgay(den);
    $('ten-khoa').textContent = tenKhoa;
    $('dong-ngay').textContent = `Cầu Ngang, ngày ${p2(d.getDate())} tháng ${p2(d.getMonth() + 1)} năm ${d.getFullYear()}`;
    $('dong-ky').textContent = `TÌNH HÌNH KHÁM CHỮA BỆNH, TAI NẠN, NGỘ ĐỘC\nTừ ${tenKhoa === 'TOÀN VIỆN' ? '07' : '06'} giờ ngày ${ngayVN(congNgay(tu, -1))} đến ${tenKhoa === 'TOÀN VIỆN' ? '07' : '06'} giờ ngày ${ngayVN(den)}`;
}

// ---------- Chuyển màn ----------
function chuyenMan(m) {
    if (m !== 'nhap' && man === 'nhap' && $('ngay').value) nhap = docPhieu();
    man = m;
    const nhapLieu = m === 'nhap';
    ['nhap', 'xem', 'tong'].forEach(x => { $('nav-' + x).classList.toggle('dang-chon', x === m); });
    $('loc-xem').classList.toggle('hidden', m !== 'xem');
    $('loc-tong').classList.toggle('hidden', m !== 'tong');
    $('khung-ten').classList.toggle('hidden', m === 'tong');
    $('khung-nut').classList.toggle('hidden', m === 'tong');
    $('so-bc').textContent = '';
    $('khung-quy-dinh').classList.toggle('hidden', !nhapLieu);
    $('khung-ngay').classList.toggle('hidden', !nhapLieu);
    $('khung-sdt').classList.remove('hidden');
    ['nguoi-lap', 'sdt'].forEach(id => { $(id).readOnly = false; }); $('lanh-dao').disabled = false;
    $('btn-gui').classList.toggle('hidden', !nhapLieu);
    $('btn-sua').classList.add('hidden'); $('btn-xoa').classList.add('hidden');
    const nhieuKhoa = nhapLieu && dsKhoa.length > 1;
    $('chon-khoa').classList.toggle('hidden', !nhieuKhoa);
    $('ten-khoa').className = nhieuKhoa ? 'hidden show-on-print' : '';
    if (nhapLieu) { $('phieu').classList.remove('hidden'); ghiPhieu(nhap, false); ghiTieuDe(KHOA_BC[khoaNhap], nhap.NgayBaoCao, nhap.NgayBaoCao); taiBNCu(); }
    else { luotTai++; dangXem = null; $('phieu').classList.add('hidden'); if (m === 'tong') chayTong('xem', false); else xemLai(); }
}

function doiKhoa(k) {
    if (!banGui && daNhap(docPhieu()) && !confirm('Đổi khoa sẽ xóa số liệu đang nhập. Tiếp tục?')) { $('chon-khoa').value = khoaNhap; return; }
    khoaNhap = k; banGui = null; nhap = phieuTrong($('ngay').value || homNay, k);
    ghiPhieu(nhap, false); taiBNCu();
}
function doiNgay() { if (!$('ngay').value) $('ngay').value = homNay; taiBNCu(); }

// ---------- NHẬP ----------
// Lấy BN hiện có của hôm trước làm BN cũ, báo cáo đã gửi (nếu có) và tình trạng chốt của ngày đang mở
async function taiBNCu(ngam) {
    const luot = ++luotTai, ngay = $('ngay').value, khoa = khoaNhap, truoc = congNgay(ngay, -1), tin = $('tin-bncu');
    if (!ngam) { ghiTieuDe(KHOA_BC[khoa], ngay, ngay); tin.textContent = 'Đang tìm BN cũ...'; $('btn-gui').disabled = true; }
    const [{ data, error }, chot] = await Promise.all([
        _supabase.from('BaoCaoTet').select('*').eq('MaKhoa', khoa).in('NgayBaoCao', [truoc, ngay]), taiChot(ngay)]);
    if (luot !== luotTai || man !== 'nhap') return;
    if (error) { if (!ngam) tin.textContent = '⚠ ' + loiDeHieu(error); return; }
    const cu = data.find(r => r.NgayBaoCao === truoc), gui = data.find(r => r.NgayBaoCao === ngay) || null;
    // Chỉ nạp lại phiếu khi báo cáo trên máy chủ khác bản đang mở, để không mất số đang sửa dở
    if (gui && (!banGui || banGui.Id !== gui.Id || banGui.NgaySua !== gui.NgaySua)) ghiPhieu(gui, false);
    else if (!gui && banGui) ghiPhieu(phieuTrong(ngay, khoa), false);
    banGui = gui; chotNhap = chot; moNhap = moChot;

    let lech = false;
    const duocSua = duocSuaNhap();
    if (!gui || duocSua) DONG.forEach(d => {
        const o = oBang(d.stt, COT_BNCU);
        if (cu) { const v = so(cu.SoLieu[d.stt][COT_HIENCO]); if (gui && so(gui.SoLieu[d.stt][COT_BNCU]) !== v) lech = true; o.value = v; }
        else if (bnCuTuDong && !gui) o.value = 0;
    });
    bnCuTuDong = !!cu;
    tinhTong();
    tin.textContent = lech ? `⚠ BN hiện có ngày ${ngayVN(truoc)} đã được sửa, BN cũ đổi theo. Bấm "Gửi lại" để lưu.`
        : cu ? `✔ BN cũ lấy từ báo cáo ngày ${ngayVN(truoc)}` : `Ngày ${ngayVN(truoc)} chưa báo cáo, vui lòng tự nhập BN cũ.`;
    capNhatTrangThai();
}

const duocSuaNhap = () => !chotNhap && (!banGui || coDuyet);

// Nhãn trạng thái, đếm ngược và khóa / mở phiếu theo quy định
function capNhatTrangThai() {
    if (coDuyet && !chotNhap && !moNhap) chotNhap = tuChot($('ngay').value);
    const ngay = $('ngay').value, gio = Date.now(), hGui = hanLuc(ngay, HAN_GUI), hSua = hanLuc(ngay, HAN_SUA), duoc = duocSuaNhap();
    let nhan, mau, mota;
    if (chotNhap) {
        nhan = 'Đã chốt'; mau = 'bg-slate-700 text-white';
        mota = (chotNhap.tuDong ? `Đã tự động chốt lúc ${HAN_SUA} ngày ${ngayVN(ngay)}. ` : `CNTT (KHTH) đã chốt lúc ${gioVN(chotNhap.NgayChot)}. `) +
            (banGui ? `Khoa đã gửi${banGui.NgayDuyet ? ', đã duyệt' : ', chờ duyệt'}. Cần sửa: ` : 'Khoa CHƯA gửi báo cáo ngày này. Cần gửi bổ sung: ') + 'liên hệ CNTT (KHTH) mở chốt.';
    } else if (!banGui) {
        const tre = gio >= hGui;
        nhan = tre ? 'Quá hạn gửi' : 'Chưa gửi'; mau = tre ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900';
        mota = tre ? (moNhap ? 'CNTT (KHTH) đang mở chốt, hãy gửi ngay.' : `Đã quá ${HAN_GUI}. Còn gửi được ${conLai(hSua - gio)} (đến ${HAN_SUA}), ghi nhận là trễ.`) : `Còn ${conLai(hGui - gio)} đến hạn gửi (${HAN_GUI} ngày ${ngayVN(ngay)}).`;
    } else {
        const duyet = !!banGui.NgayDuyet;
        nhan = duyet ? 'Đã duyệt' : coDuyet ? 'Đã gửi, chờ duyệt' : 'Đã gửi'; mau = duyet ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800';
        mota = `${banGui.NguoiLap} gửi lúc ${gioVN(banGui.NgayTao)}${guiTre(banGui) ? ' (trễ)' : ''}${banGui.NgaySua ? `, sửa lúc ${gioVN(banGui.NgaySua)}` : ''}. ` +
            (!duoc ? 'Cần sửa: liên hệ CNTT (KHTH).' : moNhap ? 'CNTT (KHTH) đang mở chốt, sửa được đến khi chốt lại.' : `Còn sửa và gửi lại được ${conLai(hSua - gio)} (đến ${HAN_SUA}).`);
    }
    $('tt-nhan').className = 'px-3 py-1 rounded-full text-sm font-bold ' + mau; $('tt-nhan').textContent = nhan;
    $('tt-mota').textContent = mota;
    DONG.forEach(d => COT.forEach((_, c) => khoaO(oBang(d.stt, c), !duoc || (c === COT_BNCU && bnCuTuDong))));
    CHI_SO.forEach(s => khoaO($('cs-' + s.id), !duoc || !!s.tuTinh));
    ['nguoi-lap', 'sdt'].forEach(id => { $(id).readOnly = !duoc; }); $('lanh-dao').disabled = !duoc; $('dien-bien').readOnly = !duoc;
    // Báo khóa ngay cạnh bảng số liệu, kèm nút sang ngày cần lập
    $('bao-khoa').classList.toggle('hidden', !chotNhap); $('tin-bncu').classList.toggle('hidden', !!chotNhap);
    if (chotNhap) {
        const can = ngayCanLap();
        $('bao-khoa-chu').textContent = `Ngày ${ngayVN(ngay)} đã chốt nên không nhập được.`;
        $('btn-sang-ngay').textContent = `Lập báo cáo ngày ${ngayVN(can)}`;
        $('btn-sang-ngay').onclick = () => moNgay(can);
        $('btn-sang-ngay').classList.toggle('hidden', can === ngay);
    }
    $('chu-gui').textContent = banGui ? 'Gửi lại lên CNTT (KHTH)' : 'Gửi lên CNTT (KHTH)';
    $('btn-gui').disabled = !duoc;
    $('btn-gui').classList.toggle('hidden', !duoc);
}

async function guiBaoCao() {
    const p = docPhieu();
    if (!p.NguoiLap || !p.LanhDao) return alert('Vui lòng nhập Người lập và chọn Lãnh đạo trực!');
    if (!p.SoDienThoai) return alert('Vui lòng nhập Số điện thoại liên hệ!');
    if (p.NgayBaoCao > homNay && !confirm(`Báo cáo này tính số liệu đến 06 giờ sáng ${ngayVN(p.NgayBaoCao)}, hiện chưa tới giờ đó.\nVẫn gửi trước?`)) return;
    if (!confirm(`${banGui ? 'Gửi lại' : 'Gửi'} báo cáo khoa ${KHOA_BC[p.MaKhoa]} ngày ${ngayVN(p.NgayBaoCao)} lên CNTT (KHTH)?`)) return;
    $('btn-gui').disabled = true;
    const { NgayBaoCao, MaKhoa, ...sua } = p, bang = _supabase.from('BaoCaoTet');
    // .select() để chắc chắn máy chủ đã lưu rồi mới báo thành công
    let kq; try { kq = await (banGui ? bang.update(sua).eq('Id', banGui.Id).select('Id') : bang.insert(p).select('Id')); } catch (e) { kq = { error: e }; }
    if (kq.error || !kq.data.length) {
        if (kq.error && kq.error.code === '23505') alert('Khoa đã có người gửi báo cáo ngày này rồi. Trang sẽ mở báo cáo đã gửi.');
        else alert('CHƯA GỬI ĐƯỢC: ' + (kq.error ? loiDeHieu(kq.error) : 'không có quyền sửa hoặc báo cáo đã bị xóa.'));
        $('btn-gui').disabled = false;
        return taiBNCu(true);
    }
    alert('Đã gửi lên CNTT (KHTH) thành công!');
    banGui = null; taiBNCu();
}

// ---------- XEM LẠI ----------
// Quy tắc tính tổng giữ đúng theo bản Google Apps Script cũ (calculateAllTotal, calculateMultiTotal).
// Tổng 1 ngày:
//  - Bảng I, máu dự trữ, đường dây nóng: cộng tất cả các khoa. Chỉ số có "nguon": chỉ lấy của khoa đó
//  - Toàn viện: BN cũ = BN hiện có toàn viện hôm trước (nếu hôm trước có báo cáo);
//    BN hiện có (7.1) = (1) + (3) - (4.1) - (4.2) - (5.1) - (6.1); xe cứu thương = chuyển viện nội trú (4.2)
function tongNgay(ds, truoc, toanVien) {
    const kq = { SoLieu: {}, ChiSo: { dienBien: '' }, nhap71: {} };
    DONG.forEach(d => {
        const v = COT.map((_, c) => ds.reduce((t, r) => t + so((r.SoLieu[d.stt] || [])[c]), 0));
        kq.nhap71[d.stt] = v[COT_HIENCO];
        if (toanVien) { if (truoc) v[COT_BNCU] = truoc.SoLieu[d.stt][COT_HIENCO]; v[COT_HIENCO] = tinh71(v); }
        kq.SoLieu[d.stt] = v;
    });
    CHI_SO.forEach(s => { kq.ChiSo[s.id] = ds.filter(r => !toanVien || !s.nguon || r.MaKhoa === s.nguon).reduce((t, r) => t + so(r.ChiSo[s.id]), 0); });
    return chiSoSuyRa(kq, toanVien);
}
const tinh71 = v => v[0] + v[3] - v[4] - v[5] - v[6] - v[8];
function chiSoSuyRa(kq, toanVien) {
    if (toanVien) {
        kq.ChiSo.ptKhac = Math.max(0, kq.ChiSo.phauThuat - kq.ChiSo.ptCapCuu);
        kq.ChiSo.xeCuuThuong = DONG.reduce((t, d) => t + kq.SoLieu[d.stt][COT_CHUYEN_NOI], 0);
    }
    return kq;
}

// ds có thể gồm cả các ngày trước "tu" (để biết BN hiện có hôm trước). Nhiều ngày: BN cũ lấy ngày đầu;
// ca nặng (7.2), máu dự trữ, đường dây nóng lấy ngày cuối có số liệu; còn lại cộng dồn; (7.1) tính lại theo công thức
function congBaoCao(ds, tu, den, toanVien = true) {
    const theoNgay = {}, tong = {};
    ds.forEach(r => { (theoNgay[r.NgayBaoCao] = theoNgay[r.NgayBaoCao] || []).push(r); });
    let n = tu; while (theoNgay[congNgay(n, -1)]) n = congNgay(n, -1);
    for (; n <= den; n = congNgay(n, 1)) if (theoNgay[n]) tong[n] = tongNgay(theoNgay[n], tong[congNgay(n, -1)], toanVien);
    const cac = Object.keys(tong).filter(k => k >= tu).sort(), dau = tong[cac[0]], cuoi = tong[cac[cac.length - 1]];
    let kq = dau;
    if (cac.length > 1) {
        kq = { SoLieu: {}, ChiSo: {}, nhap71: cuoi.nhap71 };
        DONG.forEach(d => {
            const v = COT.map((_, c) => c === COT_BNCU ? dau.SoLieu[d.stt][c] : c === COT_HIENCO || c === COT_NANG ? cuoi.SoLieu[d.stt][c] : cac.reduce((t, k) => t + tong[k].SoLieu[d.stt][c], 0));
            if (toanVien) v[COT_HIENCO] = tinh71(v);
            kq.SoLieu[d.stt] = v;
        });
        CHI_SO.forEach(s => { kq.ChiSo[s.id] = ['mauDuTru', 'duongDayNong'].includes(s.id) ? cuoi.ChiSo[s.id] : cac.reduce((t, k) => t + tong[k].ChiSo[s.id], 0); });
        chiSoSuyRa(kq, toanVien);
    }
    kq.ChiSo.dienBien = ds.filter(r => r.NgayBaoCao >= tu && r.NgayBaoCao <= den && r.ChiSo.dienBien)
        .map(r => (tu !== den ? ngayVN(r.NgayBaoCao) + ' - ' : '') + `${KHOA_BC[r.MaKhoa]}: ${r.ChiSo.dienBien}`).join('\n');
    return kq;
}

// ---------- DÒ KHOA TÍNH SAI ----------
// Chênh lệch toàn viện = tổng chênh của từng khoa + BN cũ không nối với hôm trước + chênh còn lại từ ngày trước.
// Trả về [{ stt, ma, ngay, lech, chu }]: cộng "lech" của một dòng = tính theo công thức - các khoa nhập
function doLech(ds, ngay, stt) {
    const cua = n => ds.filter(r => r.NgayBaoCao === n), nay = cua(ngay), truoc = cua(congNgay(ngay, -1)), kq = [];
    const so12 = r => COT.map((_, c) => so((r.SoLieu[stt] || [])[c]));
    const them = (ma, lech, chu) => kq.push({ stt, ma, ngay, lech, chu });
    nay.forEach(r => {
        const v = so12(r), dung = tinh71(v), hc = v[COT_HIENCO], d = hc - dung;
        if (!d) return;
        const goi = [];
        if (!hc) goi.push('chưa nhập BN hiện có');
        else {
            if (d === v[4]) goi.push(`chưa trừ chuyển tuyến ngoại (${v[4]})`);
            if (d === v[5]) goi.push(`chưa trừ chuyển tuyến nội (${v[5]})`);
            if (d === v[6]) goi.push(`chưa trừ ra viện (${v[6]})`);
            if (d === v[8]) goi.push(`chưa trừ tử vong tại CS (${v[8]})`);
            if (-d === v[3]) goi.push(`chưa cộng vào viện (${v[3]})`);
            if (-d === v[0]) goi.push(`chưa cộng BN cũ (${v[0]})`);
            if (-d === v[7]) goi.push(`trừ thêm TL về (${v[7]}), số này đã nằm trong ra viện`);
        }
        them(r.MaKhoa, -d, `nhập BN hiện có ${hc}, tính ra ${dung} (${d > 0 ? 'dư' : 'thiếu'} ${Math.abs(d)}).` +
            ` ${v[0]} cũ + ${v[3]} vào - ${v[4]} chuyển ngoại - ${v[5]} chuyển nội - ${v[6]} ra - ${v[8]} tử vong.` + (goi.length ? ` Có thể ${goi.join(' hoặc ')}.` : ''));
    });
    if (!truoc.length) return kq;
    Object.keys(KHOA_BC).forEach(k => {
        const a = truoc.find(r => r.MaKhoa === k), b = nay.find(r => r.MaKhoa === k), t = a ? so12(a)[COT_HIENCO] : 0, n = b ? so12(b)[COT_BNCU] : 0;
        if (t === n) return;
        them(k, t - n, !b ? `chưa gửi báo cáo, hôm trước còn ${t} BN` : !a ? `BN cũ ${n} nhưng hôm trước khoa không gửi báo cáo` : `BN cũ nhập ${n}, khác BN hiện có hôm trước là ${t}`);
    });
    return kq.concat(doLech(ds, congNgay(ngay, -1), stt));
}

// Tải báo cáo rồi hiện lên phiếu. Trả về { data, thieu } hoặc null nếu lỗi / đã chuyển màn
async function taiPhieu(khoa, tu, den, tin) {
    const luot = ++luotTai, manLuc = man;
    dangXem = null; $('phieu').classList.add('hidden');
    tin.className = 'mt-3 text-sm font-bold text-slate-500'; tin.textContent = 'Đang tải...';
    let q = _supabase.from('BaoCaoTet').select('*').gte('NgayBaoCao', khoa === TOAN_VIEN ? congNgay(tu, -60) : tu).lte('NgayBaoCao', den).order('NgayBaoCao', { ascending: false }).limit(1000);
    if (khoa !== TOAN_VIEN) q = q.eq('MaKhoa', khoa);
    const [{ data: tatCa, error }, chot] = await Promise.all([q, tu === den ? taiChot(tu) : null]);
    if (luot !== luotTai || man !== manLuc) return null;
    if (error) { tin.className = 'mt-3 text-sm font-bold text-red-600'; tin.textContent = '⚠ ' + loiDeHieu(error); return null; }

    const data = tatCa.filter(r => r.NgayBaoCao >= tu);
    // Khoa / ngày còn thiếu
    const can = khoa === TOAN_VIEN ? Object.keys(KHOA_BC) : [khoa], thieu = [];
    for (let n = tu; n <= den; n = congNgay(n, 1)) {
        const t = can.filter(k => !data.some(r => r.NgayBaoCao === n && r.MaKhoa === k));
        if (t.length) thieu.push(`${ngayVN(n)}: ${t.map(k => KHOA_BC[k]).join(', ')}`);
    }
    tin.className = 'mt-3 text-sm font-bold whitespace-pre-line ' + (thieu.length ? 'text-red-600' : 'text-emerald-700');
    tin.textContent = thieu.length ? 'Chưa có báo cáo:\n' + thieu.join('\n') : '✔ Đã có đủ báo cáo.';
    if (!data.length) return { data, thieu, chot };

    const mot = khoa !== TOAN_VIEN && tu === den, p = mot ? data[0] : congBaoCao(tatCa, tu, den, khoa === TOAN_VIEN);
    dangXem = { khoa, tu, den, id: mot ? data[0].Id : null, nhap71: p.nhap71 };
    $('phieu').classList.remove('hidden');
    const suaDuoc = mot && laAdmin && !chot;
    if (mot) tin.textContent = `✔ ${data[0].NguoiLap} gửi lúc ${gioVN(data[0].NgayTao)}${guiTre(data[0]) ? ' (trễ)' : ''}. ` + (chot ? 'Ngày này đã chốt' + (laAdmin ? ', cần sửa thì mở chốt ở mục Duyệt & tổng hợp.' : ', không sửa được.') + (data[0].NgayDuyet ? ' Đã duyệt.' : ' Chờ duyệt.') : data[0].NgayDuyet ? 'Đã duyệt.' : coDuyet ? 'Đang chờ duyệt.' : '');
    ghiPhieu(p, !suaDuoc);
    $('khung-sdt').classList.toggle('hidden', !mot);
    ['nguoi-lap', 'sdt'].forEach(id => { $(id).readOnly = mot && !suaDuoc; }); $('lanh-dao').disabled = mot && !suaDuoc;
    $('btn-sua').classList.toggle('hidden', !suaDuoc); $('btn-xoa').classList.toggle('hidden', !suaDuoc);
    ghiTieuDe(khoa === TOAN_VIEN ? 'TOÀN VIỆN' : KHOA_BC[khoa], tu, den);
    return { data, tatCa, thieu, chot };
}

function ngayHopLe(tu, den) {
    const loi = !tu || !den ? 'Vui lòng chọn ngày!' : tu > den ? 'Từ ngày phải trước hoặc bằng Đến ngày!' : congNgay(tu, 61) < den ? 'Chỉ tổng hợp tối đa 62 ngày một lần!' : '';
    if (loi) alert(loi);
    return !loi;
}

async function xemLai() {
    const tu = $('x-tu').value, den = $('x-den').value;
    if (ngayHopLe(tu, den)) await taiPhieu($('x-khoa').value, tu, den, $('tien-do'));
}

// ---------- TỔNG HỢP & XUẤT (Admin KHTH) ----------
function doiNguoiKy() {
    $('nguoi-lap').value = $('t-lap').value; datLanhDao($('lanh-dao'), $('t-ld').value);
    if (dangXem && dangXem.tu === dangXem.den) $('dien-bien').value = $('t-db').value;
    $('so-bc').textContent = $('t-so').value.trim() ? 'Số: ' + $('t-so').value.trim() + (/^\d+$/.test($('t-so').value.trim()) ? '/BC-BVĐK.KV' : '') : '';
    capNhatChuKy();
}

function hienMenu() {
    $('mn-tin').textContent = anMenu === null ? '⚠ Chưa dùng được: cần chạy lại file baocaotet.sql trên Supabase.' : anMenu ? 'Đang ẩn. Chỉ Admin KHTH thấy menu và vào được trang này.' : 'Đang hiện với toàn bộ nhân viên. Hết đợt Lễ, Tết thì ẩn đi.';
    $('btn-menu').classList.toggle('hidden', anMenu === null);
    $('btn-menu').textContent = anMenu ? 'Hiện menu trở lại' : 'Ẩn menu';
}
async function doiMenu() {
    if (!confirm(anMenu ? 'Hiện lại menu Báo cáo Lễ, Tết cho toàn bộ nhân viên?' : 'Ẩn menu Báo cáo Lễ, Tết với toàn bộ nhân viên?\nCác khoa sẽ không vào được trang này. Số liệu vẫn giữ nguyên, bật lại lúc nào cũng được.')) return;
    const { data, error } = await _supabase.from('BaoCaoTet_CauHinh').upsert({ Khoa: 'AnMenu', GiaTri: anMenu ? '0' : '1' }, { onConflict: 'Khoa' }).select('GiaTri');
    if (error || !data.length) return alert('CHƯA ĐỔI ĐƯỢC: ' + (error ? loiDeHieu(error) : 'không có quyền.'));
    anMenu = data[0].GiaTri === '1';
    try { localStorage.setItem('anMenuLeTet', anMenu ? '1' : '0'); } catch (e) { }
    hienMenu();
}

// ---------- Kíp trực (mục 4 trên phần mềm của Sở) ----------
// Danh bạ { dn: đường dây nóng, nguoi: { tên: { cv, sdt, email } } } lưu trên máy chủ, chỉ Admin KHTH đọc / sửa được
async function nhoKip() {
    danhBa.dn = $('k-dn').value.trim();
    ['k-ld', 'k-bc'].forEach(k => { const t = $(k + '-ten').value.trim(); if (t) danhBa.nguoi[t] = { cv: $(k + '-cv').value.trim(), sdt: $(k + '-sdt').value.trim(), email: $(k + '-email').value.trim() }; });
    await luuDanhBa();
}
async function luuDanhBa() {
    if (anMenu !== null) await _supabase.from('BaoCaoTet_CauHinh').upsert({ Khoa: 'DanhBa', GiaTri: JSON.stringify(danhBa) }, { onConflict: 'Khoa' });
}
function chonLanhDaoTruc() { dienKip(1); danhBa.ld = $('k-ld-ten').value; luuDanhBa(); }
async function taiDanhBa() {
    const { data } = await _supabase.from('BaoCaoTet_CauHinh').select('GiaTri').eq('Khoa', 'DanhBa');
    try { const d = JSON.parse(data[0].GiaTri); danhBa = { dn: d.dn || '', ld: d.ld || '', nguoi: d.nguoi || {} }; } catch (e) { }
}
function dienKip(dong) {
    const k = dong === 1 ? 'k-ld' : 'k-bc', ten = $(k + '-ten').value.trim(), trung = nhanVien.filter(n => n.ten === ten),
        nv = trung.find(n => n.khoa.some(x => MA_BGD.includes(x) || MA_KHTH.includes(x))) || trung[0] || {}, nho = danhBa.nguoi[ten] || {}, cd = chucDanh(ten);
$(k + '-cv').value = nho.cv || (dong === 1 && ten && !cd.endsWith('đơn vị') ? cd === 'GIÁM ĐỐC' ? 'Giám đốc' : cd === 'PHÓ GIÁM ĐỐC' ? 'Phó Giám đốc' : cd : '');
    $(k + '-sdt').value = nho.sdt || nv.sdt || '';
    $(k + '-email').value = nho.email || nv.email || '';
}
// Ban Giám đốc trực theo Lịch trực. Báo cáo ngày D của mình là ca trực bắt đầu từ ngày D-1
async function layLanhDaoTruc(ngay) {
    const truc = congNgay(ngay, -1);
    $('k-tin').textContent = '';
    const { data } = await _supabase.from('ChiTietLichTruc').select('MaNV').in('MaKhoa', MA_BGD).eq('NgayTruc', truc);
    if ($('t-ngay').value !== ngay) return;
    const ten = [...new Set((data || []).map(x => (nhanVien.find(n => n.ma === String(x.MaNV).trim()) || {}).ten).filter(Boolean))];
    $('k-tin').textContent = ten.length ? `Lịch trực Ban Giám đốc ngày ${ngayVN(truc)}: ${ten.join(', ')}.` : `Lịch trực chưa có Ban Giám đốc trực ngày ${ngayVN(truc)}.`;
    if (!$('k-ld-ten').value) { datLanhDao($('k-ld-ten'), danhBa.ld || LANH_DAO_MAC_DINH); dienKip(1); }
}

let dsLech = [];   // báo cáo của ngày đang hiện và các ngày trước, để dò khoa tính sai
let dbNguon = null, ngayKip = '';
// Thẻ từng khoa (khi xem 1 ngày): trạng thái, giờ gửi, nút Duyệt / Xem
function veLech(ds, ngay) {
    const hop = $('td-lech'), tao = (the, lop, chu) => { const o = document.createElement(the); o.className = lop; if (chu) o.textContent = chu; return o; };
    const phan = DONG.map(d => ({ d, loi: doLech(ds, ngay, d.stt), kq: congBaoCao(ds, ngay, ngay) })).filter(x => x.loi.length);
    hop.replaceChildren(); hop.classList.toggle('hidden', !phan.length);
    if (!phan.length) return;
    hop.append(tao('p', 'font-bold text-red-800', 'Khoa có thể tính sai BN hiện có'));
    phan.forEach(({ d, loi, kq }) => {
        const t = kq.SoLieu[d.stt][COT_HIENCO], n = kq.nhap71[d.stt], ul = tao('ul', 'mt-1 space-y-1');
        hop.append(tao('p', 'mt-3 font-bold text-slate-800', `${d.ten}: ` + (t === n ? 'tổng vẫn khớp vì các khoa lệch bù nhau (có thể do chuyển khoa)' : `công thức ${t}, các khoa nhập ${n}`)));
        loi.forEach(l => {
            const li = tao('li', 'flex flex-wrap items-baseline gap-x-2'), nut = tao('button', 'font-bold text-medical-700 underline', KHOA_BC[l.ma]);
            nut.onclick = () => { $('x-khoa').value = l.ma; $('x-tu').value = $('x-den').value = l.ngay; chuyenMan('xem'); };
            li.append(nut, tao('span', 'text-slate-700', (l.ngay !== ngay ? `(từ ngày ${ngayVN(l.ngay)}) ` : '') + l.chu));
            ul.append(li);
        });
        hop.append(ul);
    });
    hop.append(tao('p', 'mt-3 text-xs text-slate-600', 'Bấm tên khoa để mở báo cáo. Nhận chuyển từ khoa khác cũng làm một khoa bị lệch, hãy hỏi lại khoa trước khi sửa. Ngày đã chốt thì mở chốt rồi mới sửa được.'));
}

function veTienDo(data, ngay, chot) {
    const tao = (the, lop, chu) => { const o = document.createElement(the); o.className = lop; if (chu) o.textContent = chu; return o; };
    $('td-khoa').replaceChildren(...Object.keys(KHOA_BC).map(k => {
        const r = data.find(x => x.MaKhoa === k), tre = !r && Date.now() >= hanLuc(ngay, HAN_GUI);
        const [nhan, mau] = !r ? [tre ? 'Quá hạn' : 'Chưa gửi', tre ? 'bg-red-100 text-red-800' : 'bg-slate-200 text-slate-700'] : r.NgayDuyet ? ['Đã duyệt', 'bg-emerald-100 text-emerald-800'] : ['Chờ duyệt', 'bg-amber-100 text-amber-900'];
        const the = tao('div', 'rounded-lg border border-slate-200 p-3 flex flex-col gap-2 ' + (r ? 'bg-white' : 'bg-slate-50')), dau = tao('div', 'flex justify-between items-center gap-2');
        dau.append(tao('span', 'font-bold text-slate-800', KHOA_BC[k]), tao('span', 'px-2 py-0.5 rounded-full text-xs font-bold ' + mau, nhan));
        the.append(dau);
        if (!r) return the;
        the.append(tao('p', 'text-xs text-slate-600', `${r.NguoiLap} - ${r.SoDienThoai}`), tao('p', 'text-xs ' + (guiTre(r) ? 'text-red-700 font-bold' : 'text-slate-600'), `Gửi ${gioVN(r.NgayTao)}${guiTre(r) ? ' - TRỄ' : ''}${r.NgaySua ? `, sửa ${gioVN(r.NgaySua)}` : ''}`));
        const nut = tao('div', 'flex gap-2 mt-auto'), xem = tao('button', 'flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50', chot ? 'Xem' : 'Xem / sửa');
        xem.onclick = () => { $('x-khoa').value = k; $('x-tu').value = $('x-den').value = ngay; chuyenMan('xem'); };
        nut.append(xem);
        if (coDuyet && !(chot && r.NgayDuyet)) {
            const d = tao('button', 'flex-1 px-3 py-1.5 rounded-lg text-xs font-bold ' + (r.NgayDuyet ? 'border border-slate-300 text-slate-600 hover:bg-slate-50' : 'bg-medical-600 text-white hover:bg-medical-700'), r.NgayDuyet ? 'Bỏ duyệt' : 'Duyệt');
            d.onclick = async () => { d.disabled = true; await goiHam('bct_duyet', { p_id: r.Id, p_duyet: !r.NgayDuyet }); chayTong('xem', false); };
            nut.append(d);
        }
        the.append(nut);
        return the;
    }));
}

async function goiHam(ten, thamSo) {
    let kq; try { kq = await _supabase.rpc(ten, thamSo); } catch (e) { kq = { error: e }; }
    if (kq.error) alert('CHƯA THỰC HIỆN ĐƯỢC: ' + loiDeHieu(kq.error));
    return !kq.error;
}

let dsNgay = [], ngayDuyet = '';   // báo cáo của ngày đang hiện ở màn Duyệt & tổng hợp
async function duyetHet() {
    for (const r of dsNgay.filter(x => !x.NgayDuyet)) if (!await goiHam('bct_duyet', { p_id: r.Id, p_duyet: true })) break;
    chayTong('xem', false);
}

async function chotNgay(chot) {
    const ngay = ngayDuyet;
    if (chot) {
        const thieu = Object.keys(KHOA_BC).filter(k => !dsNgay.some(r => r.MaKhoa === k)).map(k => KHOA_BC[k]), cho = dsNgay.filter(r => !r.NgayDuyet).map(r => KHOA_BC[r.MaKhoa]);
        if (!confirm(`Chốt ngày ${ngayVN(ngay)}?\nSau khi chốt, các khoa không gửi và không sửa được nữa.` + (Date.now() < hanLuc(ngay, HAN_SUA) ? ` (Không bấm thì ${HAN_SUA} tự chốt.)` : '') + (thieu.length ? `\n\n⚠ CHƯA GỬI: ${thieu.join(', ')}` : '') + (cho.length ? `\n\nChưa duyệt, sẽ được duyệt luôn: ${cho.join(', ')}` : ''))) return;
    } else if (!confirm(`Mở chốt ngày ${ngayVN(ngay)}?\nCác khoa sẽ gửi và sửa được trở lại ` + (Date.now() < hanLuc(ngay, HAN_SUA) ? `đến ${HAN_SUA}, sau đó tự chốt.` : 'cho đến khi anh/chị bấm Chốt ngày. Nhớ chốt lại sau khi khoa sửa xong.'))) return;
    await goiHam('bct_chot', { p_ngay: ngay, p_chot: chot });
    chayTong('xem', false);
}

async function chayTong(viec, nhieu) {
    const tu = $(nhieu ? 't-tu' : 't-ngay').value, den = $(nhieu ? 't-den' : 't-ngay').value;
    if (!ngayHopLe(tu, den)) return;
    $('td-tieu-de').textContent = 'Báo cáo các khoa ' + (tu === den ? 'ngày ' + ngayVN(tu) : `từ ${ngayVN(tu)} đến ${ngayVN(den)}`);
    $('td-khoa').replaceChildren(); $('td-lech').classList.add('hidden');
    $('tin-copy').textContent = $('td-chot').textContent = '';
    ['btn-duyet-het', 'btn-chot', 'btn-mo-chot'].forEach(id => $(id).classList.add('hidden'));
    kyTong = '';
    const kq = await taiPhieu(TOAN_VIEN, tu, den, $('td-tin'));
    if (!kq) return;
    if (tu === den) {
        dsNgay = kq.data; ngayDuyet = tu; kyTong = kyCua(kq.data, kq.chot);
        veTienDo(kq.data, tu, kq.chot);
        dsLech = kq.data.length ? kq.tatCa : []; veLech(dsLech, tu);
        $('t-ky').textContent = `Trên phần mềm của Sở chọn: Ngày ${ngayVN(congNgay(tu, -1))} (ca trực từ ${ngayVN(congNgay(tu, -1))} đến sáng ${ngayVN(tu)}).`;
        const db = kq.data.length ? congBaoCao(kq.data, tu, tu).ChiSo.dienBien : '';
        if (tu + db !== dbNguon) { dbNguon = tu + db; $('t-db').value = db; }   // giữ phần Admin đã sửa nếu các khoa không đổi gì
        if (ngayKip !== tu) { ngayKip = tu; layLanhDaoTruc(tu); }
        const cho = kq.data.filter(r => !r.NgayDuyet).length;
        if (kq.thieu.length) $('td-tin').textContent = `Đã gửi ${kq.data.length}/${Object.keys(KHOA_BC).length} khoa.`;
        $('td-chot').textContent = !coDuyet ? '⚠ Chưa dùng được duyệt / chốt: cần chạy lại file baocaotet.sql trên Supabase.'
            : (kq.chot ? (kq.chot.tuDong ? `Đã tự động chốt lúc ${HAN_SUA}.` : `Đã chốt lúc ${gioVN(kq.chot.NgayChot)} bởi ${kq.chot.TenNguoiChot || 'Admin KHTH'}.`) + ' Khoa không sửa được nữa.'
                : moChot ? `⚠ Đang mở chốt (${moChot.TenNguoiChot || 'Admin KHTH'} mở lúc ${gioVN(moChot.NgayChot)}). Khoa sửa xong nhớ chốt lại.` : `Chưa chốt, ${HAN_SUA} ngày ${ngayVN(tu)} tự động chốt.`) + (cho ? ` Còn ${cho} báo cáo chờ duyệt.` : '');
        $('btn-duyet-het').classList.toggle('hidden', !coDuyet || !cho);
        $('btn-chot').classList.toggle('hidden', !coDuyet || !!kq.chot || !kq.data.length);
        $('btn-mo-chot').classList.toggle('hidden', !kq.chot);
    }
    doiNguoiKy();
    if (viec === 'xem') return;
    if (!kq.data.length) return alert('Chưa có khoa nào nộp báo cáo trong thời gian này nên không có số liệu để xuất.');
    if (viec === 'copy' && coDuyet && !kq.chot && !confirm('Ngày này CHƯA CHỐT, số liệu các khoa còn có thể thay đổi.\nVẫn copy?')) return;
    if (kq.thieu.length && !confirm('Còn thiếu báo cáo:\n' + kq.thieu.slice(0, 10).join('\n') + (kq.thieu.length > 10 ? '\n...' : '') + '\n\nVẫn xuất?')) return;
    if (viec === 'excel') xuatExcel(); else if (viec === 'copy') await copySoLieu(tu); else window.print();
}

// ---------- ĐIỀN LÊN PHẦN MỀM BÁO CÁO (trang khác, dùng nút trên thanh dấu trang) ----------
const kipDeCopy = () => [['LANH_DAO_TRUC', 'k-ld'], ['NHAN_VIEN_TRUC_BAO_CAO', 'k-bc']].map(([vt, k]) => ({ vt, ten: $(k + '-ten').value.trim(), cv: $(k + '-cv').value.trim(), sdt: $(k + '-sdt').value.trim(), email: $(k + '-email').value.trim() })).filter(x => x.ten);

// Số mẫu (không phải số thật) để thử dấu trang: không xét ngày, không cần khoa nào gửi báo cáo
async function copyThu() {
    const chuoi = 'BCTET' + JSON.stringify({ thu: true, ngay: 'THỬ', ky: 'THỬ', d1: [2, 3, 2, 1, 0, 0, 1, 0, 0, 0, 2, 0], d5: [90, 40, 35, 20, 0, 2, 10, 1, 0, 0, 98, 3],
        cs: { phauThuat: 5, ptCapCuu: 2, ptKhac: 3, tongSinh: 4, sinhMo: 1, mauDuTru: 700, xeCuuThuong: 2, duongDayNong: 0 },
        db: 'DỮ LIỆU THỬ - KHÔNG GỬI', dn: $('k-dn').value.trim(), kip: kipDeCopy() });
    try { await navigator.clipboard.writeText(chuoi); } catch (e) { prompt('Trình duyệt không cho tự copy. Nhấn Ctrl + C để copy:', chuoi); }
    $('tin-copy').className = 'mt-3 text-sm font-bold text-amber-700';
    $('tin-copy').textContent = '✔ Đã copy SỐ MẪU để thử. Mở phiếu ngày nào cũng được, bấm dấu trang, xem xong nhấn F5 để bỏ. Đừng bấm Lưu hay Gửi.';
}

async function copySoLieu(ngay) {
    const p = docPhieu(), tin = $('tin-copy'), lech = [], kip = kipDeCopy();
    const thieuKip = [['LANH_DAO_TRUC', 'lãnh đạo trực'], ['NHAN_VIEN_TRUC_BAO_CAO', 'nhân viên trực báo cáo']].flatMap(([vt, ten]) => { const k = kip.find(x => x.vt === vt); return !k ? ['tên ' + ten] : k.sdt ? [] : ['số điện thoại của ' + k.ten]; });
    // BN hiện có toàn viện tính theo công thức; báo nếu khác số các khoa tự nhập cộng lại
    DONG.forEach(d => { const t = p.SoLieu[d.stt][COT_HIENCO], n = dangXem.nhap71[d.stt]; if (t !== n) lech.push(`${d.ten}: BN hiện có tính theo công thức là ${t}, các khoa nhập cộng lại là ${n}`, ...doLech(dsLech, ngay, d.stt).map(l => `   - ${KHOA_BC[l.ma]}${l.ngay !== ngay ? ` (từ ngày ${ngayVN(l.ngay)})` : ''}: ${l.chu}`)); });
    const chuoi = 'BCTET' + JSON.stringify({ ngay: ngayVN(ngay), d1: p.SoLieu[1], d5: p.SoLieu[5], cs: p.ChiSo,
        ky: ngayVN(congNgay(ngay, -1)), db: $('t-db').value.trim(), dn: $('k-dn').value.trim(), kip });
    try { await navigator.clipboard.writeText(chuoi); } catch (e) { prompt('Trình duyệt không cho tự copy. Nhấn Ctrl + C để copy:', chuoi); }
    tin.className = 'mt-3 text-sm font-bold whitespace-pre-line ' + (lech.length || thieuKip.length ? 'text-red-600' : 'text-emerald-700');
    tin.textContent = `✔ Đã copy. Trên phần mềm của Sở chọn Ngày ${ngayVN(congNgay(ngay, -1))} rồi bấm dấu trang.` + (lech.length ? '\n⚠ Số chưa khớp, nên kiểm tra trước khi gửi:\n' + lech.join('\n') : '') + (thieuKip.length ? '\n⚠ Mục 4 còn thiếu ' + thieuKip.join(', ') + '. Điền vào ô bên trên rồi copy lại.' : '');
}

// Hàm này được đóng gói thành dấu trang và chạy TRÊN trang phần mềm báo cáo: không dùng biến/hàm bên ngoài, không dùng chú thích //
async function dienPhanMem() {
    const cho = ms => new Promise(r => setTimeout(r, ms));
    const gon = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
    const MA = ['1', '2.1', '2.2', '3', '4.1', '4.2', '5.1', '5.2', '6.1', '6.2', '7.1', '7.2'];
    let t = '';
    try { t = await navigator.clipboard.readText(); } catch (e) { t = ''; }
    if (!t.trim().startsWith('BCTET')) t = prompt('Dán số liệu đã copy từ trang Báo cáo Lễ, Tết (Ctrl + V):') || '';
    let d;
    try { d = JSON.parse(t.trim().replace(/^BCTET/, '')); if (d.d1.length !== 12 || d.d5.length !== 12 || !d.cs) throw 0; } catch (e) { alert('Chưa có số liệu. Vào trang Báo cáo Lễ, Tết, bấm "Copy số liệu 1 ngày" trước.'); return; }
    const hang = [...document.querySelectorAll('tr')].filter(r => r.querySelector('input[aria-label*="(2.1)"]'));
    if (!hang.length) { alert('Không thấy bảng "Bệnh nhân vào - ra trong 24 giờ" trên trang này. Hãy mở đúng phiếu báo cáo rồi bấm lại.'); return; }
    const ca = gon((document.querySelector('[data-test="ca-truc"]') || {}).textContent).match(/den \d\d:\d\d ngay (\d\d\/\d\d\/\d{4})/);
    const saiNgay = !d.thu && ca && ca[1] !== d.ngay;
    if (saiNgay && !confirm('SAI NGÀY.\nPhiếu đang mở là ca trực kết thúc sáng ' + ca[1] + ', còn số liệu đã copy là ca kết thúc sáng ' + d.ngay + '.\nHãy chọn "Ngày ' + d.ky + '" trên phần mềm này, hoặc copy lại đúng ngày.\n\nBấm OK nếu chỉ muốn ĐIỀN THỬ để xem (không được lưu). Bấm Hủy để dừng.')) return;
    if (hang.every(r => [...r.querySelectorAll('input')].every(o => o.disabled))) { alert('Phiếu đang bị khóa, chưa nhập được. Hãy mở phiếu ở chế độ nhập / sửa rồi bấm lại.'); return; }
    if (d.thu && !confirm('ĐIỀN THỬ bằng số mẫu, không phải số thật.\nXem xong nhấn F5 để bỏ. Đừng bấm Lưu hay Gửi. Tiếp tục?')) return;
    if (!d.thu && !saiNgay && !confirm('Điền số liệu TOÀN VIỆN của ca trực ' + d.ky + ' (đến sáng ' + d.ngay + ') vào phiếu đang mở?')) return;
    const loi = [];
    let dem = 0;
    const ghi = (o, v, ten) => {
        if (!o || o.disabled || o.readOnly) { loi.push(ten + ': ' + v); return; }
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(o), 'value').set.call(o, String(v));
        ['input', 'change', 'blur'].forEach(k => o.dispatchEvent(new Event(k, { bubbles: true })));
        o.style.outline = '2px solid #16a34a';
        dem++;
    };
    const daCo = new Set();
    for (const r of hang) {
        const nhan = gon(r.querySelector('input[aria-label*="(2.1)"]').getAttribute('aria-label')), tich = r.querySelector('input[type=checkbox]');
        const ten = nhan.split(':')[0];
        const v = ten === 'tai nan giao thong' ? d.d1 : ten === 'con lai' ? d.d5 : null;
        if (v) daCo.add(ten);
        const trong = !v || v.every(x => !x);
        if (tich && tich.checked !== trong) {
            if (tich.disabled) loi.push('Ô tích "không có ca nào" - ' + ten);
            else { tich.click(); await cho(200); }
        }
        if (trong) { if (tich && tich.checked) { tich.style.outline = '2px solid #16a34a'; continue; } if (!v && tich) continue; }
        const so = v || MA.map(() => 0);
        for (let i = 0; i < 12; i++) {
            if (MA[i] === '7.1') continue;
            ghi([...r.querySelectorAll('input[aria-label]')].find(o => o.getAttribute('aria-label').trim().endsWith('(' + MA[i] + ')')), so[i], ten + ' (' + MA[i] + ')');
        }
        await cho(200);
        const o71 = [...r.querySelectorAll('td[data-label]')].find(o => o.dataset.label.includes('(7.1)'));
        if (o71 && o71.textContent.trim() !== String(so[10])) loi.push(ten + ' - BN hiện có (7.1): phần mềm tính ' + o71.textContent.trim() + ', số đã copy là ' + so[10]);
    }
    ['tai nan giao thong', 'con lai'].forEach(k => { if (!daCo.has(k)) loi.push('Không thấy dòng "' + k + '"'); });
    const cs = [['phauThuat', 'so ca phau thuat'], ['ptCapCuu', 'trong do phau thuat cap cuu'], ['tongSinh', 'tong so tre sinh'], ['sinhMo', 'trong do so tre sinh mo'], ['mauDuTru', 'tong luong mau du tru'], ['xeCuuThuong', 'so luot xe cuu thuong']];
    const cacO = [...document.querySelectorAll('input')].filter(o => ['number', 'text', 'tel'].includes(o.type) && !hang.some(r => r.contains(o)));
    const nhanO = [...document.querySelectorAll('td,th,label,span,div,p,dt')].filter(e => !e.querySelector('input,td,div,p'));
    const khop = (e, k) => gon(e).replace(/[,:*]/g, '').replace(/\s+/g, ' ').startsWith(k);
    const daDung = new Set();
    for (const [id, k] of cs) {
        let o = cacO.find(x => khop(x.getAttribute('aria-label'), k));
        if (!o) {
            const e = nhanO.find(x => khop(x.textContent, k));
            const sau = e && cacO.find(x => e.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING);
            const chen = sau && cs.some(c => c[1] !== k && nhanO.some(x => khop(x.textContent, c[1]) && (e.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) && (sau.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_PRECEDING)));
            if (sau && !chen) o = sau;
        }
        if (o && daDung.has(o)) o = null;
        if (o) daDung.add(o);
        ghi(o, d.cs[id] || 0, 'Mục 2 - ' + k);
    }
    const ghiChu = (o, v, ten) => {
        if (!v) return;
        const cu = o ? o.value.trim() : '';
        if (cu === v) return;
        if (cu) loi.push(ten + ': đang có "' + cu + '", không ghi đè bằng "' + v + '"'); else ghi(o, v, ten);
    };
    ghiChu([...document.querySelectorAll('textarea')].find(o => khop(o.getAttribute('aria-label'), 'dien bien dac biet')), d.db, 'Mục 3 - diễn biến đặc biệt');
    const lbDN = [...document.querySelectorAll('label[for]')].find(l => khop(l.textContent, 'duong day nong cua co so'));
    ghiChu(lbDN && document.getElementById(lbDN.htmlFor), d.dn, 'Mục 4 - đường dây nóng');
    const oKip = (r, ten) => [...r.querySelectorAll('input[aria-label]')].find(o => gon(o.getAttribute('aria-label')) === ten);
    const dongKip = () => [...document.querySelectorAll('tr')].filter(r => oKip(r, 'ho va ten') && r.querySelector('select'));
    const daKip = new Set();
    for (const k of d.kip || []) {
        const vaiTro = k.vt === 'LANH_DAO_TRUC' ? 'Lãnh đạo trực' : 'Nhân viên trực báo cáo';
        const tim = dk => dongKip().find(r => !daKip.has(r) && dk(r.querySelector('select').value, oKip(r, 'ho va ten').value.trim()));
        let r = tim((vt, ten) => vt === k.vt && gon(ten) === gon(k.ten)) || tim((vt, ten) => vt === k.vt && !ten);
        if (!r && tim((vt, ten) => vt === k.vt && ten)) { loi.push('Mục 4 - ' + vaiTro + ': đã có người khác, không ghi đè bằng ' + k.ten); continue; }
        if (!r) r = tim((vt, ten) => !ten);
        if (!r) {
            const them = [...document.querySelectorAll('button')].find(b => gon(b.textContent) === 'them lien he');
            if (them && !them.disabled) { them.click(); await cho(250); r = tim((vt, ten) => !ten); }
        }
        if (!r) { loi.push('Mục 4 - ' + vaiTro + ': ' + k.ten); continue; }
        daKip.add(r);
        const s = r.querySelector('select');
        if (s.value !== k.vt) { ghi(s, k.vt, 'Mục 4 - vai trò'); await cho(100); }
        ghiChu(oKip(r, 'ho va ten'), k.ten, 'Mục 4 - ' + vaiTro);
        ghiChu(oKip(r, 'chuc vu'), k.cv, 'Mục 4 - chức vụ ' + k.ten);
        ghiChu(oKip(r, 'dien thoai'), k.sdt, 'Mục 4 - điện thoại ' + k.ten);
        ghiChu(oKip(r, 'email'), k.email, 'Mục 4 - email ' + k.ten);
    }
    alert('Đã điền ' + dem + ' ô (viền xanh), ca trực ' + d.ky + '.\n' + (loi.length ? '\nCẦN TỰ KIỂM TRA:\n- ' + loi.join('\n- ') + '\n' : '') + (d.thu || saiNgay ? '\nĐÂY LÀ ĐIỀN THỬ' + (saiNgay ? ' (sai ngày)' : ' (số mẫu)') + '. Xem xong nhấn F5 để bỏ. KHÔNG bấm Lưu, KHÔNG bấm Gửi.' : '\nChưa lưu gì cả. Hãy xem lại rồi tự bấm "Lưu kíp trực", "Lưu số liệu" và "Gửi báo cáo".'));
}

async function luuSua() {
    if (!dangXem || !dangXem.id) return;
    const p = docPhieu();
    if (!p.NguoiLap || !p.LanhDao) return alert('Vui lòng điền đủ tên Người lập và Lãnh đạo trực!');
    const { data, error } = await _supabase.from('BaoCaoTet').update(p).eq('Id', dangXem.id).select('Id');
    if (error || !data.length) return alert('CHƯA LƯU ĐƯỢC: ' + (error ? loiDeHieu(error) : 'không có quyền hoặc báo cáo đã bị xóa.'));
    alert('Đã lưu sửa đổi. Nếu có sửa BN hiện có, hãy kiểm tra BN cũ của ngày hôm sau.');
}

async function xoaBaoCao() {
    if (!dangXem || !dangXem.id) return;
    if (!confirm(`Xóa vĩnh viễn báo cáo khoa ${KHOA_BC[dangXem.khoa]} ngày ${ngayVN(dangXem.tu)}? Không khôi phục được.`)) return;
    const { data, error } = await _supabase.from('BaoCaoTet').delete().eq('Id', dangXem.id).select('Id');
    if (error || !data.length) return alert('CHƯA XÓA ĐƯỢC: ' + (error ? loiDeHieu(error) : 'không có quyền hoặc đã bị xóa.'));
    alert('Đã xóa.'); xemLai();
}

// ---------- EXCEL ----------
function xuatExcel() {
    const p = docPhieu(), n = 14, trong = () => Array(n).fill('');
    const dong = (...o) => { const r = trong(); o.forEach(([c, v]) => { r[c] = v; }); return r; };
    const tong = COT.map((_, c) => DONG.reduce((t, d) => t + p.SoLieu[d.stt][c], 0));
    const [tieuDe, ky] = $('dong-ky').textContent.split('\n');
    const a = [
        dong([0, 'SỞ Y TẾ VĨNH LONG'], [5, 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM']),
        dong([0, 'BVĐK KHU VỰC CẦU NGANG' + ($('so-bc').textContent ? ' - ' + $('so-bc').textContent : '')], [5, 'Độc lập - Tự do - Hạnh phúc']),
        dong([0, 'ĐƠN VỊ: ' + $('ten-khoa').textContent.toUpperCase()], [5, $('dong-ngay').textContent]),
        dong([0, 'BÁO CÁO NHANH TRỰC TUYẾN']), dong([0, tieuDe]), dong([0, ky]), trong(),
        ['TT', 'CHỈ TIÊU KHÁM, CẤP CỨU', 'BN CŨ', 'KHÁM BỆNH', '', 'VÀO VIỆN', 'CHUYỂN TUYẾN', '', 'RA VIỆN', '', 'TỬ VONG', '', 'BN HIỆN CÓ', ''],
        ['', '', ...COT],
        ...DONG.map(d => [d.stt, d.ten, ...p.SoLieu[d.stt]]),
        ['', 'TỔNG CỘNG', ...tong], trong(),
        dong([0, 'II. CÁC CHỈ SỐ CHUYÊN MÔN KHÁC']),
        ...CHI_SO.map(s => dong([0, s.stt || ''], [1, s.ten], [5, p.ChiSo[s.id]])),
        dong([0, 'III. DIỄN BIẾN ĐẶC BIỆT KHÁC: ' + (p.ChiSo.dienBien || 'Không có.')]), trong(),
        dong([0, 'NGƯỜI LẬP BIỂU'], [5, chucDanh(p.LanhDao).toUpperCase()]), trong(), trong(), trong(),
        dong([0, p.NguoiLap], [5, p.LanhDao])
    ];
    const ws = XLSX.utils.aoa_to_sheet(a), g = (r1, c1, r2, c2) => ({ s: { r: r1, c: c1 }, e: { r: r2, c: c2 } });
    const hBang = 7, hTong = hBang + 2 + DONG.length, hCS = hTong + 3, hDB = hCS + CHI_SO.length, hKy = hDB + 2;
    ws['!merges'] = [0, 1, 2, hKy, hKy + 4].flatMap(r => [g(r, 0, r, 4), g(r, 5, r, 13)]).concat(
        [3, 4, 5, hDB].map(r => g(r, 0, r, 13)), [g(hBang, 0, hBang + 1, 0), g(hBang, 1, hBang + 1, 1)],
        [3, 6, 8, 10, 12].map(c => g(hBang, c, hBang, c + 1)), CHI_SO.map((_, i) => g(hCS + i, 1, hCS + i, 4)));
    ws['!cols'] = [{ wch: 4 }, { wch: 18 }, ...COT.map(() => ({ wch: 4.7 }))];
    ws['!rows'] = []; ws['!rows'][hDB] = { hpt: 16 * Math.max(1, p.ChiSo.dienBien.split('\n').reduce((t, x) => t + Math.ceil((x.length + 5) / 85), 0)) };
    ws['!margins'] = { left: 0.3, right: 0.3, top: 0.3, bottom: 0.3, header: 0, footer: 0 };
    const net = { style: 'thin', color: { rgb: '000000' } }, vien = { top: net, bottom: net, left: net, right: net };
    a.forEach((r, i) => r.forEach((_, c) => {
        const ma = XLSX.utils.encode_cell({ r: i, c }), o = ws[ma] || (ws[ma] = { t: 's', v: '' });
        const bang = i >= hBang && i <= hTong, cs = i >= hCS && i < hCS + CHI_SO.length;
        o.s = {
            font: { name: 'Times New Roman', sz: i === 3 ? 16 : 11, bold: i < 6 || (bang && (i < hBang + 2 || i === hTong)) || i === hCS - 1 || i >= hKy },
            alignment: { vertical: 'center', wrapText: bang || i === hDB, horizontal: ((bang || cs) && c === 1 && i >= hBang + 2) || i === hCS - 1 || i === hDB ? 'left' : 'center' }
        };
        if (bang || (cs && c <= 5)) o.s.border = vien;
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'BaoCao');
    const x = man !== 'nhap' ? dangXem : { khoa: khoaNhap, tu: p.NgayBaoCao, den: p.NgayBaoCao };
    XLSX.writeFile(wb, `BaoCaoNhanh_${x.khoa === TOAN_VIEN ? 'ToanVien' : x.khoa}_${x.tu}${x.den !== x.tu ? '_den_' + x.den : ''}.xlsx`);
}

khoiTao();
