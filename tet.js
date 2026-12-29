/* =====================================================================
 *  TẾT ĐINH MÙI 2027 – Mai vàng, dê con chúc Tết (bản có tương tác)
 *  Tự chạy 18:00 25/12/2026 → 20/02/2027 (Rằm tháng Giêng). Ngoài thời gian này không làm gì.
 *  Xem thử bất kỳ lúc nào: thêm ?tet=1 vào đường link.
 *  Gỡ bỏ: xóa dòng <script src="tet.js"> trong các trang + file tet.js.
 *  Mỗi người tự tắt/bật bằng nút 🧧 góc dưới (lưu trên máy).
 *
 *  Bấm vào được:
 *   - Chậu mai      : cây rung, hoa bung ra + một lời chúc
 *   - Bao lì xì     : hái lộc đầu năm (mỗi ngày 1 lộc)
 *   - Bánh chưng    : bánh chưng nói chuyện
 *   - Lồng đèn      : đèn lắc, sáng rực + pháo hoa nhỏ
 *   - Cành mai góc  : mưa hoa mai
 *   - Dê con        : dê quay đầu chạy ngược lại, nhảy lên kêu "Beee"; bấm 7 lần -> mưa lì xì
 *   - Đêm Giao thừa (23:55 05/02 → 00:15 06/02/2027): pháo hoa tự bắn
 * ===================================================================== */
(function () {
  'use strict';
  if (window.__tetDaChay) return; window.__tetDaChay = true;

  var BAT_DAU = new Date(2026, 11, 25, 18, 0), KET_THUC = new Date(2027, 1, 21);   // tới hết 20/02/2027
  var GIAO_THUA_TU = new Date(2027, 1, 5, 23, 55), GIAO_THUA_DEN = new Date(2027, 1, 6, 0, 15);
  var now = new Date();
  var epBat = /[?&]tet=1\b/.test(location.search);
  if (!epBat && (now < BAT_DAU || now >= KET_THUC)) return;

  var KEY = 'tet_tat', KEY_LOC = 'tet_loc_ngay';
  var tat = false; try { tat = localStorage.getItem(KEY) === '1'; } catch (e) { }
  var itChuyenDong = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MAI = '#facc15', MAI_DAM = '#f59e0b', NHUY = '#c2410c', CANH = '#5b3418';
  var ngauNhien = function (a) { return a[Math.floor(Math.random() * a.length)]; };

  var LOI_CHUC = [
    'An khang thịnh vượng – Vạn sự như ý!',
    'Năm Đinh Mùi: ca trực bình yên, bệnh nhân mau khỏe!',
    'Chúc khoa phòng mình đoàn kết, vui vẻ suốt năm!',
    'Sức khỏe dồi dào – Tiền vào như nước!',
    'Chúc năm mới đêm trực yên ả, sáng ra khỏe re!',
    'Dê vàng mang lộc – Xuân sang phát tài!',
    'Tấn tài, tấn lộc, tấn bình an!',
    'Năm mới thêm nụ cười, bớt giấy tờ!',
    'Mai vàng nở rộ – Phúc lộc đầy nhà!',
    'Chúc cả nhà một năm bình an, hạnh phúc!'
  ];
  var LOC = [
    ['Lộc Bình An', 'Cả năm ra vào bình an, ca trực êm ả.'],
    ['Lộc Sức Khỏe', 'Thân khỏe, tâm vui, đi làm không biết mệt.'],
    ['Lộc Tài Lộc', 'Lương thưởng tăng đều, tiền vào như nước.'],
    ['Lộc Thăng Tiến', 'Công việc hanh thông, được ghi nhận xứng đáng.'],
    ['Lộc Hạnh Phúc', 'Gia đình êm ấm, tiếng cười rộn ràng.'],
    ['Lộc Trí Tuệ', 'Học gì nhớ nấy, làm gì cũng khéo.'],
    ['Lộc Đoàn Kết', 'Đồng nghiệp thương nhau, khoa phòng ấm áp.'],
    ['Lộc Ngủ Ngon', 'Đêm trực ít gọi CNTT, về nhà ngủ một giấc thật sâu.'],
    ['Lộc Như Ý', 'Mong gì được nấy, tính đâu trúng đó.']
  ];
  var DE_NOI = [
    'Beee~ Chúc mừng năm mới!',
    'Be be! Dê quay lại chúc thêm lần nữa nè 🐐',
    'Năm Mùi là năm của dê! Beee~',
    'Beee… đừng bấm nữa, dê đi chúc Tết mà!',
    'Dê con chúc bạn an khang thịnh vượng!',
    'Be~ Lì xì cho dê đi 🧧'
  ];
  // Mã VietQR chuyển khoản (MB Bank – STK 8808008008088, nội dung "Li xi Tet Dinh Mui 2027"), vẽ sẵn thành SVG
  var CK_NGAN_HANG = 'MB Bank', CK_STK = '8808008008088';   // đổi số TK thì phải tạo lại mã QR bên dưới
  var QR_SVG = '<svg viewBox="0 0 45 45" width="150" height="150" shape-rendering="crispEdges" aria-label="Mã QR chuyển khoản">' +
    '<rect width=+n+ height=+n+ fill="#fff"/><path fill="#111" d="M2 2h7v1h-7zM13 2h2v1h-2zM18 2h1v1h-1zM22 2h3v1h-3zM26 2h1v1h-1zM28 2h1v1h-1zM31 2h1v1h-1zM36 2h7v1h-7zM2 3h1v1h-1zM8 3h1v1h-1zM10 3h2v1h-2zM14 3h3v1h-3zM18 3h2v1h-2zM22 3h1v1h-1zM27 3h2v1h-2zM32 3h1v1h-1zM34 3h1v1h-1zM36 3h1v1h-1zM42 3h1v1h-1zM2 4h1v1h-1zM4 4h3v1h-3zM8 4h1v1h-1zM10 4h2v1h-2zM13 4h1v1h-1zM15 4h3v1h-3zM19 4h6v1h-6zM26 4h2v1h-2zM30 4h1v1h-1zM34 4h1v1h-1zM36 4h1v1h-1zM38 4h3v1h-3zM42 4h1v1h-1zM2 5h1v1h-1zM4 5h3v1h-3zM8 5h1v1h-1zM10 5h2v1h-2zM16 5h3v1h-3zM22 5h1v1h-1zM24 5h3v1h-3zM29 5h2v1h-2zM32 5h1v1h-1zM34 5h1v1h-1zM36 5h1v1h-1zM38 5h3v1h-3zM42 5h1v1h-1zM2 6h1v1h-1zM4 6h3v1h-3zM8 6h1v1h-1zM11 6h1v1h-1zM13 6h2v1h-2zM18 6h5v1h-5zM24 6h1v1h-1zM26 6h1v1h-1zM29 6h1v1h-1zM33 6h1v1h-1zM36 6h1v1h-1zM38 6h3v1h-3zM42 6h1v1h-1zM2 7h1v1h-1zM8 7h1v1h-1zM14 7h2v1h-2zM20 7h2v1h-2zM23 7h2v1h-2zM26 7h1v1h-1zM31 7h4v1h-4zM36 7h1v1h-1zM42 7h1v1h-1zM2 8h7v1h-7zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM18 8h1v1h-1zM20 8h1v1h-1zM22 8h1v1h-1zM24 8h1v1h-1zM26 8h1v1h-1zM28 8h1v1h-1zM30 8h1v1h-1zM32 8h1v1h-1zM34 8h1v1h-1zM36 8h7v1h-7zM10 9h2v1h-2zM17 9h1v1h-1zM19 9h2v1h-2zM22 9h1v1h-1zM25 9h2v1h-2zM32 9h1v1h-1zM2 10h1v1h-1zM8 10h1v1h-1zM10 10h1v1h-1zM13 10h1v1h-1zM16 10h1v1h-1zM18 10h2v1h-2zM22 10h2v1h-2zM25 10h1v1h-1zM29 10h1v1h-1zM32 10h5v1h-5zM39 10h3v1h-3zM3 11h2v1h-2zM6 11h2v1h-2zM9 11h2v1h-2zM12 11h2v1h-2zM17 11h1v1h-1zM19 11h4v1h-4zM24 11h1v1h-1zM28 11h1v1h-1zM30 11h3v1h-3zM37 11h2v1h-2zM40 11h2v1h-2zM4 12h6v1h-6zM11 12h1v1h-1zM13 12h1v1h-1zM15 12h1v1h-1zM18 12h1v1h-1zM29 12h1v1h-1zM31 12h2v1h-2zM35 12h1v1h-1zM38 12h1v1h-1zM41 12h1v1h-1zM2 13h1v1h-1zM4 13h1v1h-1zM6 13h2v1h-2zM10 13h1v1h-1zM13 13h2v1h-2zM16 13h5v1h-5zM23 13h2v1h-2zM26 13h3v1h-3zM31 13h2v1h-2zM35 13h2v1h-2zM2 14h1v1h-1zM5 14h1v1h-1zM8 14h3v1h-3zM12 14h1v1h-1zM15 14h2v1h-2zM20 14h1v1h-1zM23 14h1v1h-1zM26 14h3v1h-3zM31 14h1v1h-1zM33 14h8v1h-8zM42 14h1v1h-1zM2 15h2v1h-2zM9 15h1v1h-1zM11 15h2v1h-2zM14 15h1v1h-1zM16 15h3v1h-3zM27 15h2v1h-2zM32 15h1v1h-1zM34 15h1v1h-1zM38 15h1v1h-1zM41 15h1v1h-1zM3 16h2v1h-2zM6 16h5v1h-5zM14 16h3v1h-3zM18 16h2v1h-2zM22 16h2v1h-2zM25 16h2v1h-2zM29 16h2v1h-2zM33 16h1v1h-1zM39 16h1v1h-1zM41 16h1v1h-1zM6 17h1v1h-1zM9 17h1v1h-1zM11 17h2v1h-2zM14 17h1v1h-1zM17 17h2v1h-2zM20 17h1v1h-1zM22 17h1v1h-1zM24 17h2v1h-2zM28 17h1v1h-1zM30 17h1v1h-1zM32 17h2v1h-2zM36 17h1v1h-1zM38 17h1v1h-1zM42 17h1v1h-1zM2 18h2v1h-2zM5 18h1v1h-1zM8 18h1v1h-1zM15 18h1v1h-1zM19 18h2v1h-2zM22 18h1v1h-1zM25 18h3v1h-3zM29 18h1v1h-1zM31 18h3v1h-3zM36 18h2v1h-2zM39 18h1v1h-1zM2 19h1v1h-1zM13 19h1v1h-1zM16 19h1v1h-1zM18 19h1v1h-1zM21 19h1v1h-1zM23 19h3v1h-3zM29 19h7v1h-7zM38 19h3v1h-3zM2 20h2v1h-2zM7 20h2v1h-2zM11 20h3v1h-3zM15 20h1v1h-1zM17 20h1v1h-1zM19 20h4v1h-4zM25 20h1v1h-1zM27 20h3v1h-3zM33 20h3v1h-3zM37 20h1v1h-1zM39 20h1v1h-1zM42 20h1v1h-1zM3 21h3v1h-3zM10 21h3v1h-3zM14 21h1v1h-1zM17 21h2v1h-2zM21 21h1v1h-1zM23 21h1v1h-1zM28 21h1v1h-1zM31 21h2v1h-2zM34 21h1v1h-1zM39 21h1v1h-1zM42 21h1v1h-1zM2 22h1v1h-1zM4 22h2v1h-2zM8 22h1v1h-1zM10 22h6v1h-6zM18 22h1v1h-1zM20 22h1v1h-1zM23 22h2v1h-2zM30 22h1v1h-1zM34 22h2v1h-2zM37 22h1v1h-1zM40 22h1v1h-1zM3 23h2v1h-2zM6 23h1v1h-1zM10 23h2v1h-2zM13 23h3v1h-3zM19 23h1v1h-1zM22 23h3v1h-3zM30 23h1v1h-1zM32 23h1v1h-1zM35 23h1v1h-1zM38 23h3v1h-3zM42 23h1v1h-1zM3 24h2v1h-2zM6 24h3v1h-3zM10 24h1v1h-1zM13 24h1v1h-1zM17 24h3v1h-3zM21 24h3v1h-3zM26 24h1v1h-1zM30 24h1v1h-1zM32 24h1v1h-1zM34 24h3v1h-3zM38 24h4v1h-4zM6 25h2v1h-2zM9 25h3v1h-3zM13 25h1v1h-1zM17 25h1v1h-1zM20 25h2v1h-2zM23 25h1v1h-1zM25 25h2v1h-2zM29 25h1v1h-1zM31 25h3v1h-3zM35 25h1v1h-1zM37 25h2v1h-2zM41 25h1v1h-1zM2 26h1v1h-1zM4 26h1v1h-1zM8 26h3v1h-3zM16 26h1v1h-1zM19 26h2v1h-2zM24 26h2v1h-2zM27 26h3v1h-3zM32 26h1v1h-1zM35 26h2v1h-2zM42 26h1v1h-1zM2 27h1v1h-1zM5 27h1v1h-1zM11 27h1v1h-1zM13 27h1v1h-1zM16 27h3v1h-3zM21 27h1v1h-1zM23 27h2v1h-2zM26 27h1v1h-1zM28 27h1v1h-1zM30 27h1v1h-1zM32 27h3v1h-3zM36 27h3v1h-3zM41 27h2v1h-2zM2 28h3v1h-3zM6 28h1v1h-1zM8 28h1v1h-1zM11 28h1v1h-1zM14 28h1v1h-1zM18 28h1v1h-1zM21 28h4v1h-4zM26 28h2v1h-2zM29 28h1v1h-1zM32 28h2v1h-2zM36 28h1v1h-1zM38 28h4v1h-4zM4 29h1v1h-1zM9 29h3v1h-3zM13 29h1v1h-1zM15 29h1v1h-1zM18 29h1v1h-1zM22 29h1v1h-1zM24 29h1v1h-1zM26 29h2v1h-2zM30 29h5v1h-5zM38 29h1v1h-1zM40 29h1v1h-1zM42 29h1v1h-1zM4 30h1v1h-1zM6 30h3v1h-3zM10 30h2v1h-2zM13 30h1v1h-1zM16 30h1v1h-1zM20 30h1v1h-1zM23 30h1v1h-1zM25 30h1v1h-1zM27 30h1v1h-1zM31 30h4v1h-4zM36 30h1v1h-1zM38 30h1v1h-1zM40 30h2v1h-2zM2 31h1v1h-1zM4 31h1v1h-1zM6 31h2v1h-2zM9 31h1v1h-1zM11 31h2v1h-2zM14 31h3v1h-3zM20 31h1v1h-1zM22 31h1v1h-1zM24 31h1v1h-1zM26 31h1v1h-1zM28 31h1v1h-1zM30 31h1v1h-1zM32 31h1v1h-1zM37 31h3v1h-3zM2 32h3v1h-3zM6 32h1v1h-1zM8 32h4v1h-4zM13 32h1v1h-1zM16 32h1v1h-1zM18 32h1v1h-1zM20 32h1v1h-1zM22 32h1v1h-1zM24 32h2v1h-2zM27 32h2v1h-2zM30 32h4v1h-4zM35 32h1v1h-1zM37 32h4v1h-4zM2 33h1v1h-1zM4 33h4v1h-4zM9 33h1v1h-1zM11 33h4v1h-4zM16 33h2v1h-2zM21 33h2v1h-2zM26 33h1v1h-1zM29 33h2v1h-2zM32 33h1v1h-1zM37 33h3v1h-3zM41 33h1v1h-1zM2 34h1v1h-1zM5 34h1v1h-1zM8 34h1v1h-1zM10 34h3v1h-3zM14 34h1v1h-1zM17 34h1v1h-1zM19 34h4v1h-4zM28 34h1v1h-1zM34 34h5v1h-5zM40 34h3v1h-3zM10 35h1v1h-1zM13 35h1v1h-1zM15 35h3v1h-3zM19 35h1v1h-1zM21 35h2v1h-2zM25 35h1v1h-1zM27 35h3v1h-3zM32 35h3v1h-3zM38 35h1v1h-1zM42 35h1v1h-1zM2 36h7v1h-7zM12 36h1v1h-1zM14 36h2v1h-2zM17 36h1v1h-1zM19 36h1v1h-1zM23 36h1v1h-1zM27 36h3v1h-3zM32 36h1v1h-1zM34 36h1v1h-1zM36 36h1v1h-1zM38 36h2v1h-2zM41 36h1v1h-1zM2 37h1v1h-1zM8 37h1v1h-1zM11 37h1v1h-1zM18 37h3v1h-3zM24 37h1v1h-1zM27 37h1v1h-1zM30 37h1v1h-1zM33 37h2v1h-2zM38 37h1v1h-1zM41 37h1v1h-1zM2 38h1v1h-1zM4 38h3v1h-3zM8 38h1v1h-1zM12 38h2v1h-2zM15 38h1v1h-1zM18 38h2v1h-2zM21 38h4v1h-4zM27 38h1v1h-1zM29 38h11v1h-11zM41 38h1v1h-1zM2 39h1v1h-1zM4 39h3v1h-3zM8 39h1v1h-1zM11 39h2v1h-2zM17 39h1v1h-1zM19 39h2v1h-2zM24 39h2v1h-2zM29 39h2v1h-2zM38 39h1v1h-1zM2 40h1v1h-1zM4 40h3v1h-3zM8 40h1v1h-1zM12 40h6v1h-6zM20 40h1v1h-1zM22 40h1v1h-1zM24 40h1v1h-1zM27 40h3v1h-3zM32 40h1v1h-1zM38 40h2v1h-2zM41 40h1v1h-1zM2 41h1v1h-1zM8 41h1v1h-1zM12 41h1v1h-1zM14 41h4v1h-4zM22 41h1v1h-1zM24 41h1v1h-1zM26 41h3v1h-3zM31 41h2v1h-2zM35 41h1v1h-1zM38 41h1v1h-1zM40 41h3v1h-3zM2 42h7v1h-7zM10 42h5v1h-5zM17 42h2v1h-2zM20 42h1v1h-1zM23 42h1v1h-1zM27 42h1v1h-1zM29 42h1v1h-1zM32 42h1v1h-1zM37 42h5v1h-5z"/></svg>';
  var BANH_NOI = [
    'Bánh chưng xanh, dưa hành, câu đối đỏ… đủ Tết rồi!',
    'Gói bằng lá dong, nấu suốt đêm đó nha 😋',
    'Ăn bánh chưng nhớ uống trà, kẻo no căng bụng!',
    'Bánh chưng vuông như đất – chúc năm mới vững vàng!'
  ];

  // ---------- CSS ----------
  var css = '' +
    '#tet-hoa{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9990}' +
    '.tet-goc{position:fixed;pointer-events:none;z-index:9991}' +
    '.tet-goc svg{overflow:visible}' +
    '.tet-bam{pointer-events:visiblePainted;cursor:pointer}' +
    '.tet-bam:hover{filter:brightness(1.08) drop-shadow(0 0 4px rgba(251,191,36,.8))}' +
    '#tet-chau{left:6px;bottom:0;transition:left .3s}' +
    '#tet-chau .cay{transform-box:fill-box;transform-origin:50% 100%}' +
    '#tet-chau .cay.rung{animation:tetRung .7s ease-in-out}' +
    '@keyframes tetRung{0%,100%{transform:rotate(0)}20%{transform:rotate(-4deg)}40%{transform:rotate(3.5deg)}60%{transform:rotate(-2.5deg)}80%{transform:rotate(1.5deg)}}' +
    '#tet-chau .lixi{transform-box:fill-box;transform-origin:50% 50%}' +
    '#tet-chau .lixi.nhay{animation:tetNhayLX .6s ease-out}' +
    '@keyframes tetNhayLX{0%{transform:none}40%{transform:rotate(14deg) translateY(-14px) scale(1.15)}100%{transform:none}}' +
    '#tet-chau .banh.nhun{animation:tetNhunBanh .5s ease-out}' +
    '#tet-chau .banh{transform-box:fill-box;transform-origin:50% 100%}' +
    '@keyframes tetNhunBanh{0%,100%{transform:scale(1)}40%{transform:scale(1.12,.88)}70%{transform:scale(.95,1.06)}}' +
    '#tet-canh{right:0;top:0;opacity:.97}' +
    '.tet-den{position:fixed;pointer-events:none;z-index:9991;transform-origin:50% 0;animation:tetLac 3.2s ease-in-out infinite}' +
    '.tet-den.b{animation-delay:.8s}' +
    '.tet-den.manh{animation:tetLacManh 1.4s ease-out}' +
    '.tet-den .sang{opacity:0;transition:opacity .3s}.tet-den.manh .sang{opacity:1}' +
    '@keyframes tetLac{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}' +
    '@keyframes tetLacManh{0%{transform:rotate(0)}15%{transform:rotate(-28deg)}35%{transform:rotate(22deg)}55%{transform:rotate(-14deg)}75%{transform:rotate(8deg)}100%{transform:rotate(0)}}' +
    '#tet-de{position:fixed;left:0;bottom:4px;width:170px;height:118px;pointer-events:none;z-index:9992;will-change:transform;display:none}' +
    '#tet-de .lat{transform-origin:85px 50%;transition:transform .25s}' +
    '#tet-de.nguoc .lat{transform:scaleX(-1)}' +
    '#tet-de .chuLoc{transform-box:fill-box;transform-origin:50% 50%}#tet-de.nguoc .chuLoc{transform:scaleX(-1)}' +
    '#tet-de .nhun{animation:tetNhun .45s infinite alternate ease-in-out}' +
    '#tet-de.nhay .nhun{animation:tetNhay .55s ease-out}' +
    '#tet-de .ch1,#tet-de .ch2{transform-box:fill-box;transform-origin:50% 0;animation:tetBuoc .45s infinite alternate ease-in-out}' +
    '#tet-de .ch2{animation-direction:alternate-reverse}' +
    '#tet-de .duoi{transform-box:fill-box;transform-origin:100% 100%;animation:tetVay .3s infinite alternate ease-in-out}' +
    '@keyframes tetNhun{from{transform:translateY(0)}to{transform:translateY(-4px)}}' +
    '@keyframes tetNhay{0%{transform:translateY(0)}45%{transform:translateY(-34px)}100%{transform:translateY(0)}}' +
    '@keyframes tetBuoc{from{transform:rotate(-16deg)}to{transform:rotate(16deg)}}' +
    '@keyframes tetVay{from{transform:rotate(-12deg)}to{transform:rotate(14deg)}}' +
    '.tet-bong{position:fixed;z-index:9995;max-width:250px;padding:9px 13px;border-radius:14px;pointer-events:auto;cursor:pointer;' +
    'font:600 13px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#7f1d1d;background:linear-gradient(180deg,#fffbeb,#fef3c7);' +
    'border:2px solid #f59e0b;box-shadow:0 8px 22px rgba(120,53,15,.28);animation:tetHien .28s ease-out;transform-origin:50% 100%}' +
    '.tet-bong::after{content:"";position:absolute;left:var(--mui,24px);bottom:-9px;width:14px;height:14px;background:#fef3c7;' +
    'border-right:2px solid #f59e0b;border-bottom:2px solid #f59e0b;transform:rotate(45deg)}' +
    '.tet-bong.an{opacity:0;transform:translateY(6px) scale(.96);transition:all .3s}' +
    '@keyframes tetHien{from{opacity:0;transform:translateY(8px) scale(.9)}to{opacity:1;transform:none}}' +
    '#tet-loc{position:fixed;inset:0;z-index:9996;display:flex;align-items:center;justify-content:center;background:rgba(69,10,10,.45);animation:tetHien .25s}' +
    '#tet-loc .the{position:relative;width:min(300px,86vw);padding:26px 22px 20px;border-radius:18px;text-align:center;color:#fde68a;' +
    'background:radial-gradient(circle at 50% 18%,#ef4444,#b91c1c 55%,#7f1d1d);border:3px solid #fbbf24;box-shadow:0 18px 50px rgba(0,0,0,.4);' +
    'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;animation:tetMoLX .55s cubic-bezier(.2,1.4,.4,1)}' +
    '#tet-loc .the::before{content:"";position:absolute;inset:8px;border:1.5px dashed rgba(251,191,36,.55);border-radius:12px;pointer-events:none}' +
    '#tet-loc .chu{font:800 46px/1 serif;color:#fbbf24;text-shadow:0 2px 0 #7f1d1d}' +
    '#tet-loc h3{margin:10px 0 6px;font-size:22px;font-weight:800;color:#fff7ed;letter-spacing:.3px}' +
    '#tet-loc p{margin:0 0 14px;font-size:14px;line-height:1.5;color:#fde68a}' +
    '#tet-loc small{display:block;margin-top:10px;font-size:11px;color:#fecaca;opacity:.85}' +
    '#tet-loc [hidden]{display:none!important}' +
    '#tet-loc .qr{display:inline-block;margin:2px auto 8px;padding:8px;background:#fff;border-radius:10px;border:3px solid #fbbf24;line-height:0}' +
    '#tet-loc .stk{font-size:13px;color:#fef3c7;margin-bottom:12px}#tet-loc .stk b{color:#fff;letter-spacing:.5px}' +
    '#tet-loc .chep{background:linear-gradient(180deg,#fff7ed,#fde68a)}' +
    '#tet-loc button{border:0;border-radius:999px;padding:8px 22px;font-weight:700;font-size:14px;cursor:pointer;color:#7f1d1d;background:linear-gradient(180deg,#fde68a,#f59e0b)}' +
    '@keyframes tetMoLX{0%{transform:scale(.4) rotate(-12deg);opacity:0}100%{transform:none;opacity:1}}' +
    '#tet-nut{position:fixed;right:212px;bottom:10px;z-index:9993;width:34px;height:34px;border-radius:50%;border:0;' +
    'background:rgba(185,28,28,.9);color:#fff;font-size:17px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.25);line-height:34px;padding:0}' +
    '#tet-nut:hover{background:#991b1b}#tet-nut.tat{background:rgba(100,116,139,.85)}' +
    '#tet-choi{position:fixed;right:16px;bottom:52px;z-index:9993;display:none;align-items:center;gap:6px;border:2px solid #fbbf24;border-radius:999px;' +
    'padding:9px 16px 9px 12px;background:linear-gradient(180deg,#ef4444,#b91c1c);color:#fff;font:700 14px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;' +
    'cursor:pointer;box-shadow:0 6px 16px rgba(127,29,29,.35);animation:tetNhip 2.4s ease-in-out infinite}' +
    '#tet-choi:hover{filter:brightness(1.08)}#tet-choi b{font-size:18px;line-height:1}' +
    '@keyframes tetNhip{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}' +
    '#tet-gt{position:fixed;inset:0;z-index:9997;background:rgba(69,10,10,.55);display:flex;align-items:center;justify-content:center;padding:2vh 2vw}' +
    '#tet-gt .khung{position:relative;width:min(1120px,100%);height:min(94vh,900px);background:#fff8ec;border-radius:16px;overflow:hidden;border:3px solid #fbbf24;box-shadow:0 20px 60px rgba(0,0,0,.45)}' +
    '#tet-gt iframe{width:100%;height:100%;border:0;display:block}' +
    '#tet-gt .dong{position:absolute;top:10px;right:10px;z-index:2;width:40px;height:40px;border-radius:50%;border:2px solid #fbbf24;background:#7f1d1d;color:#fff;font:700 20px/1 sans-serif;cursor:pointer}' +
    '@media (max-width:640px){#tet-gt{padding:0}#tet-gt .khung{height:100%;border-radius:0;border:0}#tet-choi{bottom:60px;right:10px}}' +
    '@media print{#tet-choi,#tet-gt{display:none!important}}' +
    '@media print{#tet-hoa,.tet-goc,.tet-den,#tet-de,#tet-nut,.tet-hoalogo,.tet-ruybang,.tet-bong,#tet-loc{display:none!important}}' +
    '@media (max-width:640px){#tet-chau svg{width:130px;height:99px}#tet-canh svg{width:150px;height:60px}.tet-den{display:none}' +
    '#tet-de svg{width:128px;height:89px}#tet-nut{right:108px}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- Hình vẽ ----------
  // Bông mai 5 cánh có đổ màu (cần <defs> với id tetCanhMai trong cùng svg)
  function hoa(x, y, r, xoay) {
    var s = '<g transform="rotate(' + (xoay || 0) + ' ' + x + ' ' + y + ')">';
    for (var i = 0; i < 5; i++) {
      var a = i * 72 - 90, rad = a * Math.PI / 180,
        cx = (x + Math.cos(rad) * r * .6).toFixed(1), cy = (y + Math.sin(rad) * r * .6).toFixed(1);
      s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (r * .52).toFixed(1) + '" ry="' + (r * .64).toFixed(1) +
        '" transform="rotate(' + (a + 90) + ' ' + cx + ' ' + cy + ')" fill="url(#tetCanhMai' + SFX + ')" stroke="' + MAI_DAM + '" stroke-width=".5"/>';
    }
    for (var j = 0; j < 6; j++) {
      var b = j * 60 * Math.PI / 180;
      s += '<line x1="' + x + '" y1="' + y + '" x2="' + (x + Math.cos(b) * r * .42).toFixed(1) + '" y2="' + (y + Math.sin(b) * r * .42).toFixed(1) +
        '" stroke="' + NHUY + '" stroke-width=".7"/>';
    }
    return s + '<circle cx="' + x + '" cy="' + y + '" r="' + (r * .2).toFixed(1) + '" fill="' + NHUY + '"/></g>';
  }
  function nu(x, y, r) {
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + (r * .55) + '" ry="' + (r * .75) + '" fill="#a3e635"/>' +
      '<ellipse cx="' + x + '" cy="' + (y - r * .2) + '" rx="' + (r * .4) + '" ry="' + (r * .5) + '" fill="' + MAI + '"/>';
  }
  // Mỗi hình có bộ màu (gradient) với id riêng: id trùng nhau thì trình duyệt lấy cái đầu tiên, nếu nó nằm trong
  // phần đang ẩn (vd trang đăng nhập sau khi đã đăng nhập) thì mọi hình khác mất màu.
  var SFX = '', demSvg = 0;
  function moiBoMau() { SFX = '_' + (++demSvg); return defs(); }
  function defs() { return '<defs><radialGradient id="tetCanhMai' + SFX + '" cx="50%" cy="85%" r="80%"><stop offset="0" stop-color="#fef08a"/>' +
    '<stop offset=".6" stop-color="' + MAI + '"/><stop offset="1" stop-color="' + MAI_DAM + '"/></radialGradient>' +
    '<linearGradient id="tetGo' + SFX + '" x1="0" x2="1"><stop offset="0" stop-color="#7c4a24"/><stop offset="1" stop-color="' + CANH + '"/></linearGradient>' +
    '<linearGradient id="tetChauG' + SFX + '" x1="0" x2="1"><stop offset="0" stop-color="#1e3a8a"/><stop offset=".5" stop-color="#2563eb"/><stop offset="1" stop-color="#1e40af"/></linearGradient>' +
    '<radialGradient id="tetDenG' + SFX + '" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fca5a5"/><stop offset=".45" stop-color="#ef4444"/><stop offset="1" stop-color="#991b1b"/></radialGradient>' +
    '<radialGradient id="tetSang' + SFX + '" r="50%"><stop offset="0" stop-color="#fde68a" stop-opacity=".9"/><stop offset="1" stop-color="#fde68a" stop-opacity="0"/></radialGradient></defs>'; }

  function canhMai() {
    moiBoMau(); var d = document.createElement('div'); d.id = 'tet-canh'; d.className = 'tet-goc';
    var g = '<path d="M-5 8 C40 20 70 30 120 26 C150 24 175 34 205 52" stroke="url(#tetGo' + SFX + ')" stroke-width="5.5" fill="none" stroke-linecap="round"/>' +
      '<path d="M60 26 C70 44 66 60 78 76" stroke="' + CANH + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M130 28 C136 10 150 4 164 2" stroke="' + CANH + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M165 38 C172 54 168 68 176 80" stroke="' + CANH + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    [[45,24],[92,36],[140,40],[195,58],[72,60],[170,64]].forEach(function (p, i) {
      g += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="6" ry="2.6" fill="' + (i % 2 ? '#22c55e' : '#16a34a') + '" transform="rotate(' + (25 + i * 9) + ' ' + p[0] + ' ' + p[1] + ')"/>';
    });
    [[30,14,8],[58,22,9],[80,74,8],[100,27,10],[128,28,8],[150,6,8],[166,2,6],[184,42,9],[176,78,7],[204,52,8],[68,46,6],[118,16,5]]
      .forEach(function (p, i) { g += hoa(p[0], p[1], p[2], i * 17); });
    [[40,12,5],[112,36,5],[158,30,4],[196,46,4]].forEach(function (p) { g += nu(p[0], p[1], p[2]); });
    d.innerHTML = '<svg width="240" height="96" viewBox="-6 -6 246 102" aria-hidden="true">' + defs() +
      '<g transform="translate(240 0) scale(-1 1)"><g class="tet-bam" data-bam="canh"><title>Bấm để rắc hoa mai</title>' + g + '</g></g></svg>';
    return d;
  }
  function longDen(chu) {
    moiBoMau(); var d = document.createElement('div'); d.className = 'tet-den';
    d.innerHTML = '<svg width="34" height="60" viewBox="0 0 40 70" aria-hidden="true">' + defs() +
      '<circle class="sang" cx="20" cy="30" r="30" fill="url(#tetSang' + SFX + ')"/>' +
      '<g class="tet-bam" data-bam="den"><title>Bấm vào lồng đèn</title>' +
      '<line x1="20" y1="0" x2="20" y2="10" stroke="#a16207" stroke-width="1.5"/>' +
      '<rect x="12" y="8" width="16" height="6" rx="2" fill="#eab308" stroke="#a16207" stroke-width=".6"/>' +
      '<ellipse cx="20" cy="30" rx="17" ry="17" fill="url(#tetDenG' + SFX + ')"/>' +
      '<ellipse cx="20" cy="30" rx="10.5" ry="17" fill="none" stroke="#fbbf24" stroke-width="1.1" opacity=".75"/>' +
      '<ellipse cx="20" cy="30" rx="3.5" ry="17" fill="none" stroke="#fbbf24" stroke-width="1" opacity=".65"/>' +
      '<path d="M5 24 h30 M5 36 h30" stroke="#fbbf24" stroke-width=".8" opacity=".5"/>' +
      '<circle cx="20" cy="30" r="8" fill="#fde68a" opacity=".22"/>' +
      '<text x="20" y="35" text-anchor="middle" font-size="13" font-weight="700" fill="#fef3c7" font-family="serif">' + chu + '</text>' +
      '<rect x="12" y="46" width="16" height="6" rx="2" fill="#eab308" stroke="#a16207" stroke-width=".6"/>' +
      '<circle cx="20" cy="55" r="2.2" fill="#dc2626"/>' +
      '<path d="M15 56 L14 68 M17.5 56 L17 69 M20 57 L20 70 M22.5 56 L23 69 M25 56 L26 68" stroke="#dc2626" stroke-width="1.3"/></g></svg>';
    return d;
  }
  function chauMai() {
    moiBoMau(); var d = document.createElement('div'); d.id = 'tet-chau'; d.className = 'tet-goc';
    var cay = '<path d="M62 118 C60 92 52 72 30 50 M61 104 C70 80 90 66 112 54 M59 82 C61 60 67 40 63 20 M44 66 C36 60 30 62 22 58 M86 70 C98 62 108 64 122 60"' +
      ' stroke="url(#tetGo' + SFX + ')" stroke-width="3.6" fill="none" stroke-linecap="round"/>';
    [[38,60],[100,62],[64,48],[76,34]].forEach(function (p, i) {
      cay += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="5.5" ry="2.4" fill="#16a34a" transform="rotate(' + (i * 40 - 20) + ' ' + p[0] + ' ' + p[1] + ')"/>';
    });
    [[30,50,9],[42,62,7],[112,54,9],[96,64,7],[63,20,9],[65,40,7],[80,74,6],[22,58,7],[122,60,6],[50,32,6],[76,28,6],[88,46,5],[34,40,5],[104,42,5]]
      .forEach(function (p, i) { cay += hoa(p[0], p[1], p[2], i * 23); });
    [[46,24,4],[118,46,4],[26,46,4],[90,28,4]].forEach(function (p) { cay += nu(p[0], p[1], p[2]); });
    var chau = '<path d="M28 118 L98 118 L90 152 L36 152 Z" fill="url(#tetChauG' + SFX + ')"/><rect x="24" y="112" width="78" height="9" rx="3" fill="#3b82f6"/>' +
      '<path d="M38 128 q25 8 50 0" stroke="#fbbf24" stroke-width="1.6" fill="none"/>' +
      '<path d="M42 136 q21 6 42 0" stroke="#fbbf24" stroke-width="1" fill="none" opacity=".7"/>' +
      '<text x="63" y="148" font-size="9" text-anchor="middle" fill="#fde68a" font-weight="800" font-family="Arial,sans-serif" letter-spacing="1">2027</text>';
    var banh = '<g class="banh tet-bam" data-bam="banh"><title>Bánh chưng</title>' +
      '<rect x="110" y="114" width="40" height="38" rx="4" fill="#15803d"/><path d="M110 114 h40 v8 h-40z" fill="#22c55e" opacity=".55"/>' +
      '<path d="M110 126 h40 M110 140 h40 M124 114 v38 M138 114 v38" stroke="#fde68a" stroke-width="2.4"/>' +
      '<path d="M112 116 l36 34" stroke="#166534" stroke-width=".8" opacity=".5"/></g>';
    var lixi = '<g transform="rotate(-10 172 132)"><g class="lixi tet-bam" data-bam="lixi"><title>Hái lộc đầu năm</title>' +
      '<rect x="158" y="112" width="28" height="38" rx="3.5" fill="#dc2626" stroke="#fbbf24" stroke-width="1.4"/>' +
      '<path d="M158 112 l14 12 l14 -12" fill="#b91c1c" stroke="#fbbf24" stroke-width="1.2"/>' +
      '<circle cx="172" cy="133" r="8" fill="#fbbf24"/><text x="172" y="137" font-size="10" text-anchor="middle" fill="#b91c1c" font-weight="800" font-family="serif">福</text>' +
      '<text x="172" y="147" font-size="5.5" text-anchor="middle" fill="#fde68a" font-weight="700" font-family="Arial,sans-serif">HÁI LỘC</text></g></g>';
    d.innerHTML = '<svg width="200" height="152" viewBox="0 0 200 152" aria-hidden="true">' + defs() +
      '<g class="cay tet-bam" data-bam="cay"><title>Bấm vào cây mai</title>' + cay + '</g>' + chau + banh + lixi + '</svg>';
    return d;
  }
  function deCon() {
    var d = document.createElement('div'); d.id = 'tet-de';
    var len = [[52,52],[64,45],[78,42],[92,44],[104,52],[58,70],[76,75],[94,71],[44,62],[108,64]]
      .map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="7.5" fill="#fff" stroke="#e7e5e4" stroke-width=".8"/>'; }).join('');
    d.innerHTML = '<svg width="170" height="118" viewBox="0 0 170 118" aria-hidden="true">' +
      '<ellipse cx="82" cy="112" rx="46" ry="4" fill="#0f172a" opacity=".13"/><g class="lat"><g class="nhun tet-bam" data-bam="de"><title>Dê con chúc Tết</title>' +
      '<g class="ch1"><rect x="52" y="72" width="8" height="30" rx="4" fill="#e7e5e4"/><rect x="51" y="98" width="10" height="6" rx="2" fill="#57534e"/></g>' +
      '<g class="ch2"><rect x="94" y="72" width="8" height="30" rx="4" fill="#e7e5e4"/><rect x="93" y="98" width="10" height="6" rx="2" fill="#57534e"/></g>' +
      '<path class="duoi" d="M40 54 q-12 -6 -8 -16 q6 4 12 10z" fill="#f5f5f4" stroke="#d6d3d1" stroke-width="1"/>' +
      '<ellipse cx="78" cy="62" rx="37" ry="23" fill="#fafaf9" stroke="#d6d3d1" stroke-width="2"/>' + len +
      '<path d="M100 50 q10 12 20 6 l-2 9 q-12 3 -19 -7z" fill="#dc2626"/><circle cx="118" cy="63" r="3.2" fill="#fbbf24" stroke="#a16207" stroke-width=".8"/>' +
      '<g class="ch2"><rect x="62" y="74" width="8" height="28" rx="4" fill="#f5f5f4"/><rect x="61" y="98" width="10" height="6" rx="2" fill="#44403c"/></g>' +
      '<g class="ch1"><rect x="102" y="74" width="8" height="28" rx="4" fill="#f5f5f4"/><rect x="101" y="98" width="10" height="6" rx="2" fill="#44403c"/></g>' +
      '<ellipse cx="126" cy="38" rx="19" ry="17" fill="#fafaf9" stroke="#d6d3d1" stroke-width="2"/>' +
      '<circle cx="120" cy="24" r="6" fill="#fff" stroke="#e7e5e4"/><circle cx="130" cy="22" r="5" fill="#fff" stroke="#e7e5e4"/>' +
      '<path d="M115 26 C108 10 118 3 127 9" stroke="#b45309" stroke-width="5.5" fill="none" stroke-linecap="round"/>' +
      '<path d="M130 23 C132 7 144 5 148 15" stroke="#b45309" stroke-width="5.5" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="108" cy="36" rx="9" ry="4.5" fill="#e7e5e4" transform="rotate(-22 108 36)"/><ellipse cx="108" cy="36" rx="5" ry="2.2" fill="#fda4af" transform="rotate(-22 108 36)"/>' +
      '<ellipse cx="132" cy="36" rx="3.4" ry="4" fill="#1c1917"/><circle cx="133.3" cy="34.4" r="1.3" fill="#fff"/>' +
      '<ellipse cx="139" cy="45" rx="4.5" ry="2.6" fill="#fda4af" opacity=".85"/><path d="M134 50 q4 3.5 8 0" stroke="#78716c" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M127 53 q2 11 -2 15 q7 -2 9 -13" fill="#e7e5e4"/>' +
      '<g transform="rotate(14 152 60)"><rect x="141" y="49" width="22" height="30" rx="3" fill="#dc2626" stroke="#fbbf24" stroke-width="1.6"/>' +
      '<text class="chuLoc" x="152" y="69" font-size="10.5" text-anchor="middle" fill="#fde68a" font-weight="800" font-family="serif">Lộc</text></g>' +
      '</g></g></svg>';
    return d;
  }

  // ---------- Trang trí giao diện chính (giữ màu xanh, thêm đỏ – vàng) ----------
  var cssGiaoDien = '' +
    '#login-screen,#boot-screen{background:radial-gradient(900px 500px at 50% -5%,rgba(250,204,21,.30),transparent 70%),' +
    'radial-gradient(600px 400px at 0% 100%,rgba(220,38,38,.24),transparent 70%),radial-gradient(600px 400px at 100% 100%,rgba(250,204,21,.18),transparent 70%),' +
    'linear-gradient(160deg,#1e3a8a 0%,#1d4ed8 55%,#1e40af 100%)!important}' +
    '#login-screen>div{position:relative;overflow:visible}' +
    '.tet-ruybang{position:absolute;top:-17px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:7px 18px;border-radius:999px;' +
    'font:700 13px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;letter-spacing:.2px;' +
    'background:linear-gradient(90deg,#991b1b,#dc2626 45%,#ef4444);border:2px solid #fbbf24;box-shadow:0 6px 16px rgba(185,28,28,.35);z-index:2}' +
    '.tet-ruybang small{display:block;margin-top:4px;font-size:10.5px;font-weight:600;color:#fde68a;text-align:center}' +
    'body>div header,main header,header.shadow-sm{background:linear-gradient(90deg,#eff6ff 0%,#ffffff 45%,#fff7ed 100%)!important;position:relative}' +
    'header.shadow-sm::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:4px;' +
    'background:repeating-linear-gradient(90deg,#dc2626 0 14px,#fbbf24 14px 20px,#2563eb 20px 34px,#fbbf24 34px 40px)}' +
    '#sidebar>div:first-child{border-bottom:3px solid #fbbf24!important}' +
    '.tet-boc-logo{position:relative;display:inline-block}' +
    '.tet-hoalogo{position:absolute;pointer-events:none;z-index:3}' +
    '@media (max-width:640px){.tet-ruybang{font-size:11px;padding:5px 10px}}';
  var logoDaBoc = [], ruyBang = null, stGD = null;
  function demNguoc() {
    var ms = new Date(2027, 1, 6) - new Date();
    if (ms <= 0) return 'Mùng ' + Math.min(15, Math.floor(-ms / 864e5) + 1) + ' Tết – Vạn sự như ý';
    var ngay = Math.ceil(ms / 864e5);
    return ngay <= 1 ? 'Đêm nay Giao thừa!' : 'Còn ' + ngay + ' ngày nữa là Tết';
  }
  function trangTri() {
    stGD = document.createElement('style'); stGD.textContent = cssGiaoDien; document.head.appendChild(stGD);
    var card = document.querySelector('#login-screen > div');
    if (card) {
      ruyBang = document.createElement('div'); ruyBang.className = 'tet-ruybang';
      ruyBang.innerHTML = '🌼 Chúc Mừng Năm Mới – Xuân Đinh Mùi 2027 🧧<small>' + demNguoc() + '</small>';
      card.prepend(ruyBang);
    }
    document.querySelectorAll('img[src*="logo"]').forEach(function (img) {
      var lon = (img.offsetWidth || parseInt(getComputedStyle(img).width) || 40) > 60;
      var boc = document.createElement('span'); boc.className = 'tet-boc-logo';
      if (getComputedStyle(img).display === 'block') boc.style.display = 'table';
      if (lon) boc.style.margin = '0 auto';
      img.parentNode.insertBefore(boc, img); boc.appendChild(img);
      var c = lon ? 30 : 18, h = document.createElement('span'); h.className = 'tet-hoalogo';
      h.style.top = lon ? '-8px' : '-6px'; h.style.right = lon ? '-8px' : '-6px';
      moiBoMau(); h.innerHTML = '<svg width="' + c + '" height="' + c + '" viewBox="0 0 22 22" aria-hidden="true">' + defs() + hoa(11, 11, 8, 0) + '</svg>';
      boc.appendChild(h); logoDaBoc.push(boc);
    });
  }
  function goTrangTri() {
    if (stGD) stGD.remove(); stGD = null;
    if (ruyBang) ruyBang.remove(); ruyBang = null;
    logoDaBoc.forEach(function (boc) { var img = boc.querySelector('img'); if (img) boc.parentNode.insertBefore(img, boc); boc.remove(); });
    logoDaBoc = [];
  }
  // Mép phải của thanh menu bên trái đang hiện (0 nếu không có): chậu mai, dê con đứng ngoài vùng này để không che nút Đăng xuất
  function lePhai() {
    var sb = document.getElementById('sidebar'); if (!sb || getComputedStyle(sb).display === 'none') return 0;
    var r = sb.getBoundingClientRect();
    return r.width > 0 && r.right > 0 && r.left < innerWidth / 2 ? Math.round(r.right) : 0;
  }
  function datChau(ch) { if (ch) ch.style.left = (lePhai() + 6) + 'px'; }
  // đôi lồng đèn treo ngay dưới thanh tiêu đề (bên trái: sau menu; bên phải: sát mép)
  function datDen(d1, d2) {
    var hd = document.querySelector('header.shadow-sm') || document.querySelector('main header') || document.querySelector('header');
    var r = hd && hd.offsetParent !== null ? hd.getBoundingClientRect() : null;
    var top = r && r.height ? Math.round(r.bottom) : 0, trai = r ? Math.round(r.left) + 12 : 12;
    d1.style.top = d2.style.top = top + 'px';
    d1.style.left = trai + 'px'; d2.style.right = '18px';
  }

  // ---------- Canvas: hoa mai rơi + pháo hoa + mưa lì xì ----------
  var canvas, ctx, canh = [], hat = [], lixiRoi = [], raf = null, W = 0, H = 0;
  function taoHoa() {
    canvas = document.createElement('canvas'); canvas.id = 'tet-hoa';
    ctx = canvas.getContext('2d');
    var doiCo = function () {
      var r = window.devicePixelRatio || 1;
      W = innerWidth; H = innerHeight;
      canvas.width = W * r; canvas.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0);
      var n = Math.round(Math.min(36, Math.max(12, W * H / 45000)));
      canh = []; for (var i = 0; i < n; i++) canh.push(moiHoa(true));
    };
    addEventListener('resize', doiCo); doiCo();
    return canvas;
  }
  function moiHoa(ngauNhienY, x, y, bung) {
    var lon = Math.random(), goc = Math.random() * 6.3, toc = 1.5 + Math.random() * 3.5;
    return { x: x != null ? x : Math.random() * W, y: y != null ? y : (ngauNhienY ? Math.random() * H : -20), r: 4 + lon * 4.5,
      vy: bung ? Math.sin(goc) * toc - 2 : .45 + lon * .6 + Math.random() * .2, vx: bung ? Math.cos(goc) * toc : 0,
      lac: Math.random() * 6.3, vl: .008 + Math.random() * .015, g: Math.random() * 6.3, vg: (Math.random() - .5) * .05,
      a: .75 + Math.random() * .25, bung: !!bung, song: bung ? 220 : -1 };
  }
  function veHoa(h) {
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.g);
    var gr = ctx.createRadialGradient(0, 0, 0, 0, 0, h.r * 1.2);
    gr.addColorStop(0, '#fef08a'); gr.addColorStop(.6, MAI); gr.addColorStop(1, MAI_DAM);
    ctx.fillStyle = gr;
    for (var i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(0, -h.r * .6, h.r * .52, h.r * .64, 0, 0, 6.3); ctx.fill(); ctx.rotate(1.2566); }
    ctx.fillStyle = NHUY; ctx.beginPath(); ctx.arc(0, 0, h.r * .22, 0, 6.3); ctx.fill(); ctx.restore();
  }
  // bung hoa tại một điểm (tọa độ màn hình)
  function bungHoa(x, y, n) { for (var i = 0; i < (n || 14); i++) canh.push(moiHoa(false, x, y, true)); chayVe(); }
  function muaHoa(n) { for (var i = 0; i < (n || 30); i++) { var h = moiHoa(false); h.y = -20 - Math.random() * 200; h.song = 900; canh.push(h); } chayVe(); }
  var MAU_PHAO = ['#fde047', '#f87171', '#fb923c', '#f472b6', '#facc15', '#fef3c7', '#4ade80'];
  function phaoHoa(x, y) {
    var mau = ngauNhien(MAU_PHAO), n = 46 + Math.floor(Math.random() * 20);
    for (var i = 0; i < n; i++) {
      var goc = (i / n) * 6.283, toc = 1.6 + Math.random() * 2.6;
      hat.push({ x: x, y: y, vx: Math.cos(goc) * toc, vy: Math.sin(goc) * toc, song: 60 + Math.random() * 30, toi: 0, mau: Math.random() < .2 ? '#fff' : mau });
    }
    chayVe();
  }
  function muaLiXi() {
    for (var i = 0; i < 26; i++) lixiRoi.push({ x: Math.random() * W, y: -30 - Math.random() * H * .6, vy: 1.6 + Math.random() * 1.8,
      g: (Math.random() - .5) * .6, vg: (Math.random() - .5) * .04, lac: Math.random() * 6.3 });
    chayVe();
  }
  function veLiXi(l) {
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.g);
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.rect(-9, -13, 18, 26); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, 1, 4.5, 0, 6.3); ctx.fill();
    ctx.restore();
  }
  function ve() {
    raf = null;
    ctx.clearRect(0, 0, W, H);
    for (var i = canh.length - 1; i >= 0; i--) {
      var h = canh[i];
      if (h.bung) { h.vy += .06; h.vx *= .985; h.x += h.vx; h.y += h.vy; h.g += h.vg * 3; if (h.vy > 1.2) h.vy = 1.2; }
      else { h.y += h.vy; h.lac += h.vl; h.x += Math.sin(h.lac) * .5; h.g += h.vg; }
      if (h.song > 0 && --h.song <= 0 || h.y > H + 20) {
        if (h.song === -1 && !itChuyenDong) canh[i] = moiHoa(false); else canh.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = h.song > 0 && h.song < 40 ? h.a * h.song / 40 : h.a; veHoa(h);
    }
    for (var j = hat.length - 1; j >= 0; j--) {
      var p = hat[j]; p.vx *= .985; p.vy = p.vy * .985 + .035; p.x += p.vx; p.y += p.vy; p.toi++;
      if (p.toi > p.song) { hat.splice(j, 1); continue; }
      ctx.globalAlpha = 1 - p.toi / p.song; ctx.fillStyle = p.mau;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, 6.3); ctx.fill();
    }
    for (var k = lixiRoi.length - 1; k >= 0; k--) {
      var l = lixiRoi[k]; l.y += l.vy; l.lac += .04; l.x += Math.sin(l.lac) * .8; l.g += l.vg;
      if (l.y > H + 30) { lixiRoi.splice(k, 1); continue; }
      ctx.globalAlpha = 1; veLiXi(l);
    }
    ctx.globalAlpha = 1;
    // giảm chuyển động: chỉ vẽ tiếp khi còn hiệu ứng bấm đang chạy
    var conHieuUng = hat.length || lixiRoi.length || canh.some(function (h) { return h.song > 0; });
    if (!document.hidden && (!itChuyenDong || conHieuUng)) raf = requestAnimationFrame(ve);
  }
  function chayVe() { if (!raf && canvas && !document.hidden) raf = requestAnimationFrame(ve); }

  // ---------- Bong bóng lời nói ----------
  var bongHT = null, henBong = null;
  function noi(text, x, y) {
    if (bongHT) bongHT.remove(); clearTimeout(henBong);
    var b = document.createElement('div'); b.className = 'tet-bong'; b.textContent = text;
    document.body.appendChild(b);
    var w = b.offsetWidth, h = b.offsetHeight;
    var left = Math.max(8, Math.min(innerWidth - w - 8, x - 24)), top = Math.max(8, y - h - 16);
    b.style.left = left + 'px'; b.style.top = top + 'px';
    b.style.setProperty('--mui', Math.max(10, Math.min(w - 24, x - left - 7)) + 'px');
    var tat2 = function () { b.classList.add('an'); setTimeout(function () { b.remove(); }, 300); if (bongHT === b) bongHT = null; };
    b.addEventListener('click', tat2);
    bongHT = b; henBong = setTimeout(tat2, 4500);
  }

  // ---------- Hái lộc ----------
  function haiLoc() {
    var dn = new Date(), homNay = dn.getFullYear() + '-' + (dn.getMonth() + 1) + '-' + dn.getDate(), daHai = null;
    try { daHai = JSON.parse(localStorage.getItem(KEY_LOC) || 'null'); } catch (e) { }
    var loc = daHai && daHai.ngay === homNay ? LOC[daHai.i % LOC.length] : null, moi = !loc;
    if (moi) { var i = Math.floor(Math.random() * LOC.length); loc = LOC[i]; try { localStorage.setItem(KEY_LOC, JSON.stringify({ ngay: homNay, i: i })); } catch (e) { } }
    var nen = document.createElement('div'); nen.id = 'tet-loc';
    nen.innerHTML = '<div class="the" role="dialog" aria-label="Hái lộc đầu năm"><div class="buoc1"><div class="chu">福</div><h3></h3><p></p>' +
      '<button type="button" class="nhan">Nhận lộc 🧧</button><small></small></div>' +
      '<div class="buoc2" hidden><h3>Lì xì lại cho admin nè 😎</h3><p>Quét mã là thấy đẹp trai, đẹp gái hẳn ra rồi đó!</p>' +
      '<div class="qr">' + QR_SVG + '</div><div class="stk">' + CK_NGAN_HANG + ' · STK <b>' + CK_STK + '</b></div>' +
      '<button type="button" class="chep">Chép số TK</button> <button type="button" class="dong">Đóng</button></div></div>';
    nen.querySelector('h3').textContent = loc[0];
    nen.querySelector('p').textContent = loc[1];
    nen.querySelector('small').textContent = moi ? 'Mỗi ngày được hái 1 lộc – mai quay lại nhé!' : 'Hôm nay bạn đã hái lộc rồi – mai quay lại nhé!';
    var dong = function () { nen.remove(); document.removeEventListener('keydown', esc); };
    var esc = function (e) { if (e.key === 'Escape') dong(); };
    nen.addEventListener('click', function (e) {
      var t = e.target;
      if (t === nen || (t.classList && t.classList.contains('dong'))) return dong();
      if (t.classList && t.classList.contains('nhan')) {   // nhận lộc xong -> hiện QR chuyển khoản
        nen.querySelector('.buoc1').hidden = true; nen.querySelector('.buoc2').hidden = false;
        nen.querySelector('.dong').focus(); return;
      }
      if (t.classList && t.classList.contains('chep')) {
        var xong = function () { t.textContent = 'Đã chép ✓'; };
        try { navigator.clipboard.writeText(CK_STK).then(xong, function () { t.textContent = CK_STK; }); } catch (er) { t.textContent = CK_STK; }
      }
    });
    document.addEventListener('keydown', esc);
    document.body.appendChild(nen);
    nen.querySelector('.nhan').focus();
    if (moi && !itChuyenDong) { phaoHoa(innerWidth / 2 - 140, innerHeight / 2 - 120); setTimeout(function () { phaoHoa(innerWidth / 2 + 140, innerHeight / 2 - 140); }, 250); }
  }

  // ---------- Dê con đi dạo (chạy bằng JS để quay đầu được) ----------
  var de = null, deX = -200, deHuong = 1, deChay = false, deRaf = null, deLanBam = 0, deTruoc = 0;
  function deBuoc(t) {
    deRaf = null;
    if (!deChay || !de) return;
    var dt = deTruoc ? Math.min(50, t - deTruoc) : 16; deTruoc = t;
    deX += deHuong * dt * .085;
    var le = lePhai();
    de.style.transform = 'translateX(' + deX + 'px)';
    de.style.clipPath = deX < le ? 'inset(0 0 0 ' + (le - deX) + 'px)' : '';   // khuất sau mép menu, không che nút Đăng xuất
    if (deX > innerWidth + 40 || deX < le - 175) {
      deChay = false; de.style.display = 'none';
      if (deHuong < 0) setTimeout(chayDe, 3000);   // bị bấm quay về thì 3 giây sau dê lại chạy ra
      return;
    }
    deRaf = requestAnimationFrame(deBuoc);
  }
  function chayDe() {
    if (!de || tat || document.hidden || deChay) return;
    deHuong = 1; deX = lePhai() - 170; deTruoc = 0; de.classList.remove('nguoc');
    de.style.display = 'block'; deChay = true; deRaf = requestAnimationFrame(deBuoc);
  }
  function bamDe(e) {
    deHuong = -deHuong; de.classList.toggle('nguoc', deHuong < 0);
    de.classList.remove('nhay'); void de.offsetWidth; de.classList.add('nhay');
    deLanBam++;
    if (deLanBam % 7 === 0) { noi('Beee! Dê con lì xì cả khoa nè 🧧🧧🧧', e.clientX, e.clientY - 20); if (!itChuyenDong) muaLiXi(); }
    else noi(ngauNhien(DE_NOI), e.clientX, e.clientY - 20);
  }

  // ---------- Xử lý bấm (một chỗ cho tất cả vật thể) ----------
  function bam(e) {
    var g = e.target.closest && e.target.closest('[data-bam]'); if (!g) return;
    e.preventDefault(); e.stopPropagation();
    var loai = g.getAttribute('data-bam'), x = e.clientX, y = e.clientY;
    if (loai === 'cay') {
      g.classList.remove('rung'); void g.getBoundingClientRect(); g.classList.add('rung');
      bungHoa(x, y, 16); noi('🌼 ' + ngauNhien(LOI_CHUC), x, y - 10);
    } else if (loai === 'lixi') {
      g.classList.remove('nhay'); void g.getBoundingClientRect(); g.classList.add('nhay');
      setTimeout(haiLoc, 350);
    } else if (loai === 'banh') {
      g.classList.remove('nhun'); void g.getBoundingClientRect(); g.classList.add('nhun');
      noi('🟩 ' + ngauNhien(BANH_NOI), x, y - 10);
    } else if (loai === 'den') {
      var den = g.closest('.tet-den');
      den.classList.remove('manh'); void den.offsetWidth; den.classList.add('manh');
      setTimeout(function () { den.classList.remove('manh'); }, 1450);
      if (!itChuyenDong) { var r = den.getBoundingClientRect(); phaoHoa(r.left + r.width / 2 + (Math.random() * 80 - 40), r.bottom + 60 + Math.random() * 60); }
    } else if (loai === 'canh') {
      muaHoa(itChuyenDong ? 12 : 40); noi('🌼 Xuân về rồi! ' + ngauNhien(LOI_CHUC), x, y + 70);
    } else if (loai === 'de') {
      bamDe(e);
    }
  }

  // ---------- Giao thừa: pháo hoa tự bắn ----------
  var henPhao = null;
  function kiemGiaoThua() {
    var t = new Date();
    if (t >= GIAO_THUA_TU && t < GIAO_THUA_DEN && !itChuyenDong) {
      phaoHoa(W * (.15 + Math.random() * .7), H * (.15 + Math.random() * .35));
    }
  }

  // ---------- Bật / tắt ----------
  var cacPhan = [], henGio = null, d1 = null, d2 = null, henDen = null;
  function bat() {
    if (cacPhan.length) return;
    var hoaRoi = taoHoa(); de = deCon(); d1 = longDen('福'); d2 = longDen('祿'); d2.className += ' b';
    trangTri();
    var chau = chauMai();
    cacPhan = [hoaRoi, canhMai(), chau, d1, d2, de];
    cacPhan.forEach(function (e) { document.body.appendChild(e); e.addEventListener('click', bam); });
    datDen(d1, d2); datChau(chau);
    henDen = setInterval(function () { datDen(d1, d2); datChau(chau); }, 1000);
    henPhao = setInterval(kiemGiaoThua, 900);
    chayVe();
    if (itChuyenDong) return;
    setTimeout(chayDe, 2500); henGio = setInterval(chayDe, 40000);
  }
  function don() {
    if (raf) cancelAnimationFrame(raf); raf = null;
    if (deRaf) cancelAnimationFrame(deRaf); deRaf = null; deChay = false;
    [henGio, henDen, henPhao].forEach(clearInterval); henGio = henDen = henPhao = null;
    cacPhan.forEach(function (e) { e.remove(); }); cacPhan = []; de = null; hat = []; lixiRoi = [];
    if (bongHT) bongHT.remove(); bongHT = null;
    var loc = document.getElementById('tet-loc'); if (loc) loc.remove();
    goTrangTri();
  }
  document.addEventListener('visibilitychange', function () {
    if (!cacPhan.length) return;
    if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = null; }
    else chayVe();
  });

  // ---------- Nội dung dùng chung với Góc giải trí (tet-data.json): lộc, số tài khoản ----------
  try {
    fetch('tet-data.json?v=' + Date.now()).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;
      if (Array.isArray(d.loc) && d.loc.length) LOC = d.loc;
    }).catch(function () { });
  } catch (e) { }

  // ---------- Nút "Giải trí" góc phải dưới: chỉ hiện khi đã đăng nhập, mở giaitri.html với tên người dùng ----------
  function tenNguoiDung() {
    try { if (typeof currentUser !== 'undefined' && currentUser) return String(currentUser.HoTen || currentUser.TenDangNhap || currentUser.Email || '').trim(); } catch (e) { }
    return '';
  }
  function moGiaiTri() {
    if (document.getElementById('tet-gt')) return;
    var gt = document.createElement('div'); gt.id = 'tet-gt';
    gt.innerHTML = '<div class="khung" role="dialog" aria-label="Góc giải trí Tết"><button type="button" class="dong" title="Đóng (Esc)">✕</button>' +
      '<iframe title="Góc giải trí Tết"></iframe></div>';
    gt.querySelector('iframe').src = 'giaitri.html?ten=' + encodeURIComponent(tenNguoiDung());
    var dong = function () { gt.remove(); document.removeEventListener('keydown', esc); window.removeEventListener('message', tin); };
    var esc = function (e) { if (e.key === 'Escape') dong(); };
    var tin = function (e) { if (e.origin === location.origin && e.data === 'dong-giaitri') dong(); };   // bấm Esc bên trong góc giải trí
    window.addEventListener('message', tin);
    gt.addEventListener('click', function (e) { if (e.target === gt || e.target.classList.contains('dong')) dong(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(gt);
    gt.querySelector('.dong').focus();
  }
  function nutGiaiTri() {
    var n = document.createElement('button'); n.id = 'tet-choi'; n.type = 'button';
    n.innerHTML = '<b>🎲</b> Giải trí'; n.title = 'Góc giải trí Tết: hái lộc, lắc quẻ, xin chữ, đố vui, bầu cua…';
    n.addEventListener('click', moGiaiTri);
    document.body.appendChild(n);
    var cap = function () { n.style.display = tenNguoiDung() ? 'flex' : 'none'; };
    cap(); setInterval(cap, 2000);
  }

  function khoiDong() {
    nutGiaiTri();
    var nut = document.createElement('button');
    nut.id = 'tet-nut'; nut.type = 'button';
    var capNhatNut = function () {
      nut.textContent = '🧧'; nut.className = tat ? 'tat' : '';
      nut.title = tat ? 'Bật hiệu ứng Tết' : 'Tắt hiệu ứng Tết';
    };
    nut.addEventListener('click', function () {
      tat = !tat; try { localStorage.setItem(KEY, tat ? '1' : '0'); } catch (e) { }
      if (tat) don(); else bat(); capNhatNut();
    });
    capNhatNut(); document.body.appendChild(nut);
    if (!tat) bat();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', khoiDong); else khoiDong();
})();
