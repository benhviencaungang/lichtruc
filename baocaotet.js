// ============================================================================
//  baocaotet.js - Báo cáo nhanh 24h (baocaotet.html)
//  Đăng nhập: tài khoản Lịch trực (auth-shared.js). Lưu: bảng Supabase "BaoCaoTet".
//  Khoa chỉ gửi/xem báo cáo của khoa mình; Admin KHTH xem tổng, sửa, xóa.
// ============================================================================
'use strict';

// Các khoa phải báo cáo: mã trong Lịch trực -> tên trên phiếu (trùng danh sách trong baocaotet.sql)
const KHOA_BC = { NOI: 'Nội', NGOAI: 'Ngoại', SAN: 'Sản', NHI: 'Nhi', HSCC: 'Cấp Cứu', YHCT: 'YHCT', GMHS: 'Gây Mê' };
const TOAN_VIEN = '__ALL';
const DONG = [{ stt: 1, ten: 'Tai nạn giao thông*' }, { stt: 5, ten: 'Các đối tượng người bệnh còn lại' }];
const COT = ['TS (1)', 'TS', 'BHYT', 'Nội trú', 'Ngoại', 'Nội', 'TS', 'TL về', 'Tại CS', 'Trước CS', 'TS (7.1)', 'Nặng (7.2)'];
const COT_BNCU = 0, COT_CHUYEN_NOI = 5, COT_HIENCO = 10, COT_NANG = 11;
const CHI_SO = [
    { id: 'phauThuat', ten: 'Số ca phẫu thuật (loại 3 trở lên)', stt: 6, trai: true },
    { id: 'ptCapCuu', ten: 'Trong đó, Phẫu thuật cấp cứu do tai nạn', con: true, trai: true },
    { id: 'ptKhac', ten: 'Trong đó, các phẫu thuật khác', con: true, trai: true, tuTinh: true },
    { id: 'tongSinh', ten: 'TS trẻ sinh tại CSKCB', stt: 9, trai: true },
    { id: 'sinhMo', ten: 'Trong đó, số trẻ sinh mổ đẻ', con: true },
    { id: 'mauDuTru', ten: 'Tổng số máu dự trữ (ml)', stt: 11 },
    { id: 'xeCuuThuong', ten: 'Số lượt xe cứu thương', stt: 12 },
    { id: 'duongDayNong', ten: 'Đường dây nóng', stt: 13 }
];
const DS_NGUOI_LAP = ['Trần Quốc Huy', 'Giang Hoàng Tỷ', 'Phạm Trần Đức Huy', 'Nguyễn Đăng Khoa'];
const MA_BGD = ['BGD', 'BANGIAMDOC'];

const $ = id => document.getElementById(id);
let nguoiDung = null, laAdmin = false, dsKhoa = [];
let nhanVien = [];   // nhân viên các khoa được phép + Ban Giám đốc (chỉ Admin): để chọn lãnh đạo
let man = 'nhap', khoaNhap = '', nhap = null, dangXem = null, homNay = '', luotTai = 0;

// ---------- Ngày ----------
const p2 = n => String(n).padStart(2, '0');
const ngayMay = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const tachNgay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const congNgay = (s, n) => { const d = tachNgay(s); d.setDate(d.getDate() + n); return ngayMay(d); };
const ngayVN = s => s.split('-').reverse().join('/');
const so = v => Math.max(0, parseInt(v, 10) || 0);
const oBang = (stt, c) => document.querySelector(`#than-bang input[data-dong="${stt}"][data-cot="${c}"]`);

// ---------- Khởi tạo ----------
function baoTin(msg) { $('thong-bao').textContent = msg; $('thong-bao').classList.remove('hidden'); $('man-chinh').classList.add('hidden'); }

function loiDeHieu(e) {
    const m = (e && (e.message || String(e))) || '';
    if (e && (e.code === 'PGRST205' || e.code === '42P01')) return 'Chưa tạo bảng lưu dữ liệu. CNTT cần chạy file baocaotet.sql trên Supabase.';
    if (e && e.code === '42501') return 'Tài khoản không có quyền thực hiện việc này.';
    if (/fetch|network/i.test(m)) return 'Mất kết nối mạng, vui lòng thử lại.';
    return m || 'Lỗi không xác định.';
}

function dungBang() {
    const vien = 'border border-slate-300 print:border-black';
    $('hang-cot').innerHTML = COT.map(t => `<th class="${vien}">${t}</th>`).join('');
    $('than-bang').innerHTML = DONG.map(d => `<tr><td class="${vien} font-bold text-slate-400 print:text-black">${d.stt}</td><td class="${vien} text-left px-3 font-bold text-[11px]">${d.ten}</td>` +
        COT.map((_, c) => `<td class="${vien} p-0"><input type="number" min="0" inputmode="numeric" aria-label="${d.ten} - ${COT[c]}" data-dong="${d.stt}" data-cot="${c}" value="0" class="input-focus w-full text-center font-bold text-[12px] py-2 outline-none"></td>`).join('') + '</tr>').join('');
    $('chan-bang').innerHTML = `<tr><td class="${vien}">-</td><td class="${vien} text-left px-3 text-[11px]">TỔNG CỘNG</td>${COT.map((_, c) => `<td class="${vien}" data-tong="${c}">0</td>`).join('')}</tr>`;
    const dongCS = s => `<tr class="border-b border-slate-200 print:border-black"><td class="w-10 text-center font-bold text-slate-400 border-r print:text-black">${s.stt || ''}</td><td class="text-left px-3 ${s.con ? 'indent-item text-[11px]' : 'font-bold text-[11px]'}">${s.ten}</td><td class="w-28 p-0 border-l"><input type="number" min="0" inputmode="numeric" aria-label="${s.ten}" id="cs-${s.id}" value="0" class="input-focus w-full text-right font-black text-blue-700 outline-none p-2 text-[12px] print:text-black"></td></tr>`;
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

    dungBang();
    khoaNhap = dsKhoa.includes(nguoiDung.ActiveKhoa) ? nguoiDung.ActiveKhoa : dsKhoa[0];
    dsKhoa.forEach(k => { $('chon-khoa').add(new Option(KHOA_BC[k], k)); $('x-khoa').add(new Option(KHOA_BC[k], k)); });
    if (laAdmin) {
        $('nav-tong').classList.remove('hidden');
        DS_NGUOI_LAP.forEach(t => $('ds-nguoi-lap').append(new Option('', t)));
    }
    await taiNhanVien();
    $('nut-dien').href = 'javascript:' + encodeURIComponent('(' + dienPhanMem + ')();void 0');
    $('nut-dien').onclick = e => { e.preventDefault(); alert('Đừng bấm ở đây. Hãy KÉO nút này lên thanh dấu trang (Ctrl + Shift + B để hiện), rồi bấm nó khi đang ở trang phần mềm báo cáo.'); };
    if (laAdmin) napLanhDao($('t-ld'), [['Ban Giám đốc', MA_BGD]], '');
    $('x-khoa').selectedIndex = 0;
    homNay = ngayMay();
    ['x-tu', 'x-den', 't-ngay', 't-tu', 't-den'].forEach(id => { $(id).value = homNay; });
    if (laAdmin) $('t-lap').value = nguoiDung.HoTen || '';
    $('chon-khoa').value = khoaNhap;
    nhap = phieuTrong(homNay, khoaNhap);
    $('thong-bao').classList.add('hidden');
    $('man-chinh').classList.remove('hidden');
    chuyenMan(laAdmin ? 'tong' : 'nhap');
    setInterval(sangNgayMoi, 60000);
}

// ---------- Danh sách chọn lãnh đạo ----------
async function taiNhanVien() {
    const ma = [...dsKhoa, ...(laAdmin ? MA_BGD : [])];
    const { data, error } = await _supabase.from('NhanVien').select('MaNV, HoTen, MaKhoa, NgayNghi').or(ma.map(k => `MaKhoa.ilike.%${k}%`).join(',')).limit(1000);
    if (error) { alert('Không tải được danh sách nhân viên: ' + loiDeHieu(error)); return; }
    const goiTen = t => t.trim().split(/\s+/).pop();
    nhanVien = (data || []).filter(n => n.HoTen && !(n.NgayNghi && String(n.NgayNghi).slice(0, 10) <= ngayMay()))
        .map(n => ({ ten: n.HoTen.trim(), khoa: String(n.MaKhoa || '').split(',').map(k => k.trim()) }))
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

// Để trang mở qua đêm: chỉ tự sang ngày mới khi đang để ngày "hôm nay" cũ và CHƯA nhập gì
function sangNgayMoi() {
    const moi = ngayMay();
    if (moi === homNay) return;
    const cu = homNay; homNay = moi;
    if (man === 'nhap') nhap = docPhieu();
    if (nhap.NgayBaoCao !== cu || daNhap(nhap)) return;
    nhap = phieuTrong(moi, khoaNhap);
    if (man === 'nhap') { ghiPhieu(nhap, false); taiBNCu(); }
}

// ---------- Phiếu <-> màn hình ----------
function phieuTrong(ngay, khoa) {
    return {
        NgayBaoCao: ngay, MaKhoa: khoa, NguoiLap: nguoiDung.HoTen || '', SoDienThoai: nguoiDung.SDT ? String(nguoiDung.SDT) : '', LanhDao: '',
        SoLieu: Object.fromEntries(DONG.map(d => [d.stt, Array(12).fill(0)])),
        ChiSo: Object.fromEntries(CHI_SO.map(s => [s.id, 0]))
    };
}
// BN cũ có thể do máy điền nên không tính là "đã nhập"
const daNhap = p => DONG.some(d => p.SoLieu[d.stt].some((v, c) => c !== COT_BNCU && v > 0)) || CHI_SO.some(s => p.ChiSo[s.id] > 0);

function docPhieu() {
    const goc = man === 'nhap' ? { NgayBaoCao: $('ngay').value, MaKhoa: khoaNhap } : {};
    return Object.assign(goc, {
        NguoiLap: $('nguoi-lap').value.trim(), SoDienThoai: $('sdt').value.trim(), LanhDao: $('lanh-dao').value.trim(),
        SoLieu: Object.fromEntries(DONG.map(d => [d.stt, COT.map((_, c) => so(oBang(d.stt, c).value))])),
        ChiSo: Object.fromEntries(CHI_SO.map(s => [s.id, so($('cs-' + s.id).value)]))
    });
}

function khoaO(o, khoa) { o.readOnly = khoa; o.classList.toggle('input-readonly-custom', khoa); }

function ghiPhieu(p, chiXem) {
    DONG.forEach(d => COT.forEach((_, c) => { const o = oBang(d.stt, c); o.value = so((p.SoLieu[d.stt] || [])[c]); khoaO(o, chiXem); }));
    CHI_SO.forEach(s => { const o = $('cs-' + s.id); o.value = so(p.ChiSo[s.id]); khoaO(o, chiXem || !!s.tuTinh); });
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

const chucDanh = ten => ten === 'Dương Trung Hiếu' ? 'GIÁM ĐỐC' : ['Lê Thị Hạnh Dung', 'Trần Văn Bửu'].includes(ten) ? 'PHÓ GIÁM ĐỐC' : 'Lãnh đạo trực đơn vị';
function capNhatChuKy() {
    $('in-nguoi-lap').textContent = $('nguoi-lap').value;
    $('in-lanh-dao').textContent = $('lanh-dao').value;
    $('in-chuc-danh').textContent = chucDanh($('lanh-dao').value.trim());
}

function ghiTieuDe(tenKhoa, tu, den) {
    const d = tachNgay(den);
    $('ten-khoa').textContent = tenKhoa;
    $('dong-ngay').textContent = `Cầu Ngang, ngày ${p2(d.getDate())} tháng ${p2(d.getMonth() + 1)} năm ${d.getFullYear()}`;
    $('dong-ky').textContent = `TÌNH HÌNH KHÁM CHỮA BỆNH, TAI NẠN, NGỘ ĐỘC\nTừ 06 giờ ngày ${ngayVN(congNgay(tu, -1))} đến 06 giờ ngày ${ngayVN(den)}`;
}

// ---------- Chuyển màn ----------
function chuyenMan(m) {
    if (m !== 'nhap' && man === 'nhap' && $('ngay').value) nhap = docPhieu();
    man = m;
    const nhapLieu = m === 'nhap';
    ['nhap', 'xem', 'tong'].forEach(x => { $('nav-' + x).classList.toggle('bg-indigo-700', x === m); $('nav-' + x).classList.toggle('border-b-2', x === m); });
    $('loc-xem').classList.toggle('hidden', m !== 'xem');
    $('loc-tong').classList.toggle('hidden', m !== 'tong');
    $('khung-ten').classList.toggle('hidden', m === 'tong');
    $('khung-nut').classList.toggle('hidden', m === 'tong');
    $('so-bc').textContent = '';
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
    if (daNhap(docPhieu()) && !confirm('Đổi khoa sẽ xóa số liệu đang nhập. Tiếp tục?')) { $('chon-khoa').value = khoaNhap; return; }
    khoaNhap = k; nhap = phieuTrong($('ngay').value || homNay, k);
    ghiPhieu(nhap, false); taiBNCu();
}
function doiNgay() { if (!$('ngay').value) $('ngay').value = homNay; taiBNCu(); }

// ---------- NHẬP ----------
// Lấy BN hiện có của hôm trước làm BN cũ, đồng thời xem ngày này đã gửi chưa
async function taiBNCu() {
    const luot = ++luotTai, ngay = $('ngay').value, khoa = khoaNhap, truoc = congNgay(ngay, -1), tin = $('tin-bncu');
    ghiTieuDe(KHOA_BC[khoa], ngay, ngay);
    tin.textContent = 'Đang tìm BN cũ...'; $('btn-gui').disabled = true;
    const { data, error } = await _supabase.from('BaoCaoTet').select('NgayBaoCao,SoLieu,NguoiLap').eq('MaKhoa', khoa).in('NgayBaoCao', [truoc, ngay]);
    if (luot !== luotTai || man !== 'nhap') return;
    if (error) { tin.textContent = '⚠ ' + loiDeHieu(error); return; }
    const cu = data.find(r => r.NgayBaoCao === truoc), daGui = data.find(r => r.NgayBaoCao === ngay);
    DONG.forEach(d => { const o = oBang(d.stt, COT_BNCU); if (cu) o.value = so(cu.SoLieu[d.stt][COT_HIENCO]); else if (o.readOnly) o.value = 0; khoaO(o, !!cu); });
    tinhTong();
    tin.textContent = daGui ? `✔ Khoa đã gửi báo cáo ngày ${ngayVN(ngay)} (${daGui.NguoiLap}). Cần sửa: liên hệ Admin KHTH.`
        : cu ? `✔ Đã lấy BN cũ từ báo cáo ngày ${ngayVN(truoc)}` : `Ngày ${ngayVN(truoc)} chưa báo cáo, vui lòng tự nhập BN cũ.`;
    $('btn-gui').disabled = !!daGui;
}

async function guiBaoCao() {
    const p = docPhieu();
    if (!p.NguoiLap || !p.LanhDao) return alert('Vui lòng nhập Người lập và chọn Lãnh đạo trực!');
    if (!p.SoDienThoai) return alert('Vui lòng nhập Số điện thoại liên hệ!');
    if (p.NgayBaoCao > homNay && !confirm(`Ngày báo cáo ${ngayVN(p.NgayBaoCao)} chưa tới. Vẫn gửi?`)) return;
    if (!confirm(`Gửi báo cáo khoa ${KHOA_BC[p.MaKhoa]} ngày ${ngayVN(p.NgayBaoCao)}?\nGửi xong chỉ Admin KHTH mới sửa được.`)) return;
    $('btn-gui').disabled = true;
    // .select() để chắc chắn máy chủ đã lưu rồi mới báo thành công
    let kq; try { kq = await _supabase.from('BaoCaoTet').insert(p).select('Id').single(); } catch (e) { kq = { error: e }; }
    if (kq.error) {
        $('btn-gui').disabled = false;
        if (kq.error.code === '23505') { alert('Khoa đã gửi báo cáo ngày này rồi. Cần sửa: liên hệ Admin KHTH.'); return taiBNCu(); }
        return alert('CHƯA LƯU ĐƯỢC: ' + loiDeHieu(kq.error));
    }
    alert('Đã lưu báo cáo thành công!');
    nhap = p; taiBNCu();
}

// ---------- XEM LẠI ----------
// Cộng nhiều báo cáo. Nhiều ngày: BN cũ lấy ngày đầu; BN hiện có, BN nặng, máu dự trữ lấy ngày cuối; còn lại cộng dồn
function congBaoCao(ds, tu, den) {
    const kq = { SoLieu: Object.fromEntries(DONG.map(d => [d.stt, Array(12).fill(0)])), ChiSo: Object.fromEntries(CHI_SO.map(s => [s.id, 0])) };
    ds.forEach(r => {
        DONG.forEach(d => COT.forEach((_, c) => {
            if (c === COT_BNCU && r.NgayBaoCao !== tu) return;
            if ((c === COT_HIENCO || c === COT_NANG) && r.NgayBaoCao !== den) return;
            kq.SoLieu[d.stt][c] += so((r.SoLieu[d.stt] || [])[c]);
        }));
        CHI_SO.forEach(s => { if (s.id !== 'mauDuTru' || r.NgayBaoCao === den) kq.ChiSo[s.id] += so(r.ChiSo[s.id]); });
    });
    return kq;
}

// Tải báo cáo rồi hiện lên phiếu. Trả về { data, thieu } hoặc null nếu lỗi / đã chuyển màn
async function taiPhieu(khoa, tu, den, tin) {
    const luot = ++luotTai, manLuc = man;
    dangXem = null; $('phieu').classList.add('hidden');
    tin.className = 'mt-3 text-sm font-bold text-slate-500'; tin.textContent = 'Đang tải...';
    let q = _supabase.from('BaoCaoTet').select('*').gte('NgayBaoCao', tu).lte('NgayBaoCao', den).order('NgayBaoCao').limit(1000);
    if (khoa !== TOAN_VIEN) q = q.eq('MaKhoa', khoa);
    const { data, error } = await q;
    if (luot !== luotTai || man !== manLuc) return null;
    if (error) { tin.className = 'mt-3 text-sm font-bold text-red-600'; tin.textContent = '⚠ ' + loiDeHieu(error); return null; }

    // Khoa / ngày còn thiếu
    const can = khoa === TOAN_VIEN ? Object.keys(KHOA_BC) : [khoa], thieu = [];
    for (let n = tu; n <= den; n = congNgay(n, 1)) {
        const t = can.filter(k => !data.some(r => r.NgayBaoCao === n && r.MaKhoa === k));
        if (t.length) thieu.push(`${ngayVN(n)}: ${t.map(k => KHOA_BC[k]).join(', ')}`);
    }
    tin.className = 'mt-3 text-sm font-bold whitespace-pre-line ' + (thieu.length ? 'text-red-600' : 'text-emerald-700');
    tin.textContent = thieu.length ? 'Chưa có báo cáo:\n' + thieu.join('\n') : '✔ Đã có đủ báo cáo.';
    if (!data.length) return { data, thieu };

    const mot = khoa !== TOAN_VIEN && tu === den, p = mot ? data[0] : congBaoCao(data, tu, den);
    dangXem = { khoa, tu, den, id: mot ? data[0].Id : null };
    $('phieu').classList.remove('hidden');
    const suaDuoc = mot && laAdmin;
    ghiPhieu(p, !suaDuoc);
    $('khung-sdt').classList.toggle('hidden', !mot);
    ['nguoi-lap', 'sdt'].forEach(id => { $(id).readOnly = mot && !laAdmin; }); $('lanh-dao').disabled = mot && !laAdmin;
    $('btn-sua').classList.toggle('hidden', !suaDuoc); $('btn-xoa').classList.toggle('hidden', !suaDuoc);
    ghiTieuDe(khoa === TOAN_VIEN ? 'TOÀN VIỆN' : KHOA_BC[khoa], tu, den);
    return { data, thieu };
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
    $('so-bc').textContent = $('t-so').value.trim() ? 'Số: ' + $('t-so').value.trim() : '';
    capNhatChuKy();
}

// Ô trạng thái từng khoa (khi xem 1 ngày); bấm vào để mở, sửa hoặc xóa báo cáo của khoa đó
function veTienDo(data, ngay) {
    $('td-khoa').replaceChildren(...Object.keys(KHOA_BC).map(k => {
        const r = data.find(x => x.MaKhoa === k), o = document.createElement('button'), ten = document.createElement('div'), ct = document.createElement('div');
        o.className = 'text-left p-3 rounded-xl border-2 ' + (r ? 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100' : 'bg-red-50 border-red-200 text-red-700');
        ten.className = 'font-black text-sm'; ten.textContent = (r ? '✔ ' : '✘ ') + KHOA_BC[k];
        ct.className = 'text-[11px] font-medium'; ct.textContent = r ? `${r.NguoiLap} - ${r.SoDienThoai}` : 'Chưa nộp';
        o.append(ten, ct); o.disabled = !r;
        o.onclick = () => { $('x-khoa').value = k; $('x-tu').value = $('x-den').value = ngay; chuyenMan('xem'); };
        return o;
    }));
}

async function chayTong(viec, nhieu) {
    const tu = $(nhieu ? 't-tu' : 't-ngay').value, den = $(nhieu ? 't-den' : 't-ngay').value;
    if (!ngayHopLe(tu, den)) return;
    $('td-tieu-de').textContent = 'Tiến độ nộp báo cáo ' + (tu === den ? 'ngày ' + ngayVN(tu) : `từ ${ngayVN(tu)} đến ${ngayVN(den)}`);
    $('td-khoa').replaceChildren();
    $('tin-copy').textContent = '';
    const kq = await taiPhieu(TOAN_VIEN, tu, den, $('td-tin'));
    if (!kq) return;
    if (tu === den) { veTienDo(kq.data, tu); if (kq.thieu.length) $('td-tin').textContent = `Đã nộp ${kq.data.length}/${Object.keys(KHOA_BC).length} khoa.`; }
    doiNguoiKy();
    if (viec === 'xem') return;
    if (!kq.data.length) return alert('Chưa có khoa nào nộp báo cáo trong thời gian này nên không có số liệu để xuất.');
    if (kq.thieu.length && !confirm('Còn thiếu báo cáo:\n' + kq.thieu.slice(0, 10).join('\n') + (kq.thieu.length > 10 ? '\n...' : '') + '\n\nVẫn xuất?')) return;
    if (viec === 'excel') xuatExcel(); else if (viec === 'copy') await copySoLieu(tu); else window.print();
}

// ---------- ĐIỀN LÊN PHẦN MỀM BÁO CÁO (trang khác, dùng nút trên thanh dấu trang) ----------
async function copySoLieu(ngay) {
    const p = docPhieu(), tin = $('tin-copy'), lech = [];
    // Phần mềm tự tính (7.1) = (1) + (3) - (4.2) - (5.1) - (6.1): báo trước nếu số các khoa nhập không khớp
    DONG.forEach(d => { const v = p.SoLieu[d.stt], t = v[0] + v[3] - v[5] - v[6] - v[8]; if (t !== v[COT_HIENCO]) lech.push(`${d.ten}: các khoa nhập BN hiện có ${v[COT_HIENCO]}, phần mềm sẽ tính ra ${t}`); });
    const chuoi = 'BCTET' + JSON.stringify({ ngay: ngayVN(ngay), d1: p.SoLieu[1], d5: p.SoLieu[5], cs: p.ChiSo });
    try { await navigator.clipboard.writeText(chuoi); } catch (e) { prompt('Trình duyệt không cho tự copy. Nhấn Ctrl + C để copy:', chuoi); }
    tin.className = 'mt-3 text-sm font-bold whitespace-pre-line ' + (lech.length ? 'text-red-600' : 'text-emerald-700');
    tin.textContent = `✔ Đã copy số liệu toàn viện ngày ${ngayVN(ngay)}.` + (lech.length ? '\n⚠ Số chưa khớp, nên kiểm tra trước khi gửi:\n' + lech.join('\n') : '');
}

// Hàm này được đóng gói thành dấu trang và chạy TRÊN trang phần mềm báo cáo: không dùng biến/hàm bên ngoài, không dùng chú thích //
async function dienPhanMem() {
    const cho = ms => new Promise(r => setTimeout(r, ms));
    const gon = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
    const MA = ['1', '2.1', '2.2', '3', '4.1', '4.2', '5.1', '5.2', '6.1', '6.2', '7.1', '7.2'];
    let t = '';
    try { t = await navigator.clipboard.readText(); } catch (e) { t = ''; }
    if (!t.trim().startsWith('BCTET')) t = prompt('Dán số liệu đã copy từ trang Báo cáo nhanh Tết (Ctrl + V):') || '';
    let d;
    try { d = JSON.parse(t.trim().replace(/^BCTET/, '')); if (d.d1.length !== 12 || d.d5.length !== 12 || !d.cs) throw 0; } catch (e) { alert('Chưa có số liệu. Vào trang Báo cáo nhanh Tết, bấm "Copy số liệu 1 ngày" trước.'); return; }
    const hang = [...document.querySelectorAll('tr')].filter(r => r.querySelector('input[aria-label*="(2.1)"]'));
    if (!hang.length) { alert('Không thấy bảng "Bệnh nhân vào - ra trong 24 giờ" trên trang này. Hãy mở đúng phiếu báo cáo rồi bấm lại.'); return; }
    if (hang.every(r => [...r.querySelectorAll('input')].every(o => o.disabled))) { alert('Phiếu đang bị khóa, chưa nhập được. Hãy mở phiếu ở chế độ nhập / sửa rồi bấm lại.'); return; }
    if (!confirm('Điền số liệu TOÀN VIỆN ngày ' + d.ngay + ' vào phiếu đang mở?\nHãy chắc chắn phiếu đang mở đúng ngày này.')) return;
    const loi = [];
    let dem = 0;
    const ghi = (o, v, ten) => {
        if (!o || o.disabled || o.readOnly) { loi.push(ten + ': ' + v); return; }
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(o, String(v));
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
        if (o71 && o71.textContent.trim() !== String(so[10])) loi.push(ten + ' - BN hiện có (7.1): phần mềm tính ' + o71.textContent.trim() + ', các khoa nhập ' + so[10]);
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
    alert('Đã điền ' + dem + ' ô (viền xanh), số liệu ngày ' + d.ngay + '.\n' + (loi.length ? '\nCẦN TỰ KIỂM TRA:\n- ' + loi.join('\n- ') + '\n' : '') + '\nChưa lưu gì cả: hãy xem lại rồi tự bấm lưu / gửi.');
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
        ...CHI_SO.map(s => dong([0, s.stt || ''], [1, s.ten], [5, p.ChiSo[s.id]])), trong(),
        dong([0, 'NGƯỜI LẬP BIỂU'], [5, chucDanh(p.LanhDao).toUpperCase()]), trong(), trong(), trong(),
        dong([0, p.NguoiLap], [5, p.LanhDao])
    ];
    const ws = XLSX.utils.aoa_to_sheet(a), g = (r1, c1, r2, c2) => ({ s: { r: r1, c: c1 }, e: { r: r2, c: c2 } });
    const hBang = 7, hTong = hBang + 2 + DONG.length, hCS = hTong + 3, hKy = hCS + CHI_SO.length + 1;
    ws['!merges'] = [0, 1, 2, hKy, hKy + 4].flatMap(r => [g(r, 0, r, 4), g(r, 5, r, 13)]).concat(
        [3, 4, 5].map(r => g(r, 0, r, 13)), [g(hBang, 0, hBang + 1, 0), g(hBang, 1, hBang + 1, 1)],
        [3, 6, 8, 10, 12].map(c => g(hBang, c, hBang, c + 1)), CHI_SO.map((_, i) => g(hCS + i, 1, hCS + i, 4)));
    ws['!cols'] = [{ wch: 4 }, { wch: 18 }, ...COT.map(() => ({ wch: 4.7 }))];
    ws['!margins'] = { left: 0.3, right: 0.3, top: 0.3, bottom: 0.3, header: 0, footer: 0 };
    const net = { style: 'thin', color: { rgb: '000000' } }, vien = { top: net, bottom: net, left: net, right: net };
    a.forEach((r, i) => r.forEach((_, c) => {
        const ma = XLSX.utils.encode_cell({ r: i, c }), o = ws[ma] || (ws[ma] = { t: 's', v: '' });
        const bang = i >= hBang && i <= hTong, cs = i >= hCS && i < hCS + CHI_SO.length;
        o.s = {
            font: { name: 'Times New Roman', sz: i === 3 ? 16 : 11, bold: i < 6 || (bang && (i < hBang + 2 || i === hTong)) || i === hCS - 1 || i >= hKy },
            alignment: { vertical: 'center', wrapText: bang, horizontal: ((bang || cs) && c === 1 && i >= hBang + 2) || i === hCS - 1 ? 'left' : 'center' }
        };
        if (bang || (cs && c <= 5)) o.s.border = vien;
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'BaoCao');
    const x = man !== 'nhap' ? dangXem : { khoa: khoaNhap, tu: p.NgayBaoCao, den: p.NgayBaoCao };
    XLSX.writeFile(wb, `BaoCaoNhanh_${x.khoa === TOAN_VIEN ? 'ToanVien' : x.khoa}_${x.tu}${x.den !== x.tu ? '_den_' + x.den : ''}.xlsx`);
}

khoiTao();
