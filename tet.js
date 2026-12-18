/* =====================================================================
 *  TẾT ĐINH MÙI 2027 – Mẫu A: Mai vàng, dê con chúc Tết
 *  Tự chạy 01/01/2027 → 20/02/2027 (Rằm tháng Giêng). Ngoài thời gian này không làm gì.
 *  Xem thử bất kỳ lúc nào: thêm ?tet=1 vào đường link.
 *  Gỡ bỏ: xóa dòng <script src="tet.js"> trong các trang + file tet.js.
 *  Mỗi người tự tắt/bật bằng nút 🧧 góc dưới (lưu trên máy).
 * ===================================================================== */
(function () {
  'use strict';
  if (window.__tetDaChay) return; window.__tetDaChay = true;

  var BAT_DAU = new Date(2027, 0, 1), KET_THUC = new Date(2027, 1, 21);   // tới hết 20/02/2027
  var now = new Date();
  var epBat = /[?&]tet=1\b/.test(location.search);
  if (!epBat && (now < BAT_DAU || now >= KET_THUC)) return;

  var KEY = 'tet_tat';
  var tat = false; try { tat = localStorage.getItem(KEY) === '1'; } catch (e) { }
  var itChuyenDong = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MAI = '#facc15', NHUY = '#ea580c', CANH = '#6b3f1d';

  // ---------- CSS ----------
  var css = '' +
    '#tet-hoa{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9990}' +
    '.tet-goc{position:fixed;pointer-events:none;z-index:9991}' +
    '#tet-chau{left:6px;bottom:0}' +
    '#tet-canh{right:0;top:0;opacity:.95}' +
    '.tet-den{position:fixed;pointer-events:none;z-index:9991;transform-origin:50% 0;animation:tetLac 3.2s ease-in-out infinite}' +
    '.tet-den.b{animation-delay:.8s}' +
    '@keyframes tetLac{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}' +
    '#tet-de{position:fixed;left:0;bottom:4px;width:170px;height:110px;pointer-events:none;z-index:9992;' +
    'transform:translateX(-200px);will-change:transform}' +
    '#tet-de.chay{animation:tetChay 15s linear forwards}' +
    '#tet-de .nhun{animation:tetNhun .45s infinite alternate ease-in-out}' +
    '#tet-de .ch1,#tet-de .ch2{transform-box:fill-box;transform-origin:50% 0;animation:tetBuoc .45s infinite alternate ease-in-out}' +
    '#tet-de .ch2{animation-direction:alternate-reverse}' +
    '@keyframes tetChay{from{transform:translateX(-200px)}to{transform:translateX(calc(100vw + 40px))}}' +
    '@keyframes tetNhun{from{transform:translateY(0)}to{transform:translateY(-4px)}}' +
    '@keyframes tetBuoc{from{transform:rotate(-16deg)}to{transform:rotate(16deg)}}' +
    '#tet-nut{position:fixed;right:212px;bottom:10px;z-index:9993;width:34px;height:34px;border-radius:50%;border:0;' +
    'background:rgba(185,28,28,.9);color:#fff;font-size:17px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.25);line-height:34px;padding:0}' +
    '#tet-nut:hover{background:#991b1b}#tet-nut.tat{background:rgba(100,116,139,.85)}' +
    '@media print{#tet-hoa,.tet-goc,.tet-den,#tet-de,#tet-nut,.tet-hoalogo,.tet-ruybang{display:none!important}}' +
    '@media (max-width:640px){#tet-chau svg{width:120px;height:91px}#tet-canh svg{width:150px;height:60px}.tet-den{display:none}' +
    '#tet-de{transform:translateX(-200px) scale(.75)}#tet-nut{right:108px}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- Hình vẽ ----------
  function hoa(x, y, r, c1, c2) {
    var s = '';
    for (var i = 0; i < 5; i++) {
      var a = i * 72 - 90, rad = a * Math.PI / 180,
        cx = (x + Math.cos(rad) * r * .62).toFixed(1), cy = (y + Math.sin(rad) * r * .62).toFixed(1);
      s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (r * .5).toFixed(1) + '" ry="' + (r * .62).toFixed(1) +
        '" transform="rotate(' + (a + 90) + ' ' + cx + ' ' + cy + ')" fill="' + c1 + '"/>';
    }
    return s + '<circle cx="' + x + '" cy="' + y + '" r="' + (r * .3).toFixed(1) + '" fill="' + c2 + '"/>';
  }
  function canhMai() {
    var d = document.createElement('div'); d.id = 'tet-canh'; d.className = 'tet-goc';
    var g = '<path d="M-5 8 C40 20 70 30 120 26 C150 24 175 34 205 52" stroke="' + CANH + '" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M60 26 C70 44 66 60 78 76" stroke="' + CANH + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M130 28 C136 10 150 4 164 2" stroke="' + CANH + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M165 38 C172 54 168 68 176 80" stroke="' + CANH + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    [[30,14,8],[58,22,9],[80,74,8],[100,27,10],[128,28,8],[150,6,8],[166,2,6],[184,42,9],[176,78,7],[204,52,8],[68,46,6],[118,16,5]]
      .forEach(function (p) { g += hoa(p[0], p[1], p[2], MAI, NHUY); });
    [[45,24],[92,36],[140,40],[195,58]].forEach(function (p) {
      g += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="5" ry="2.4" fill="#16a34a" transform="rotate(30 ' + p[0] + ' ' + p[1] + ')"/>';
    });
    d.innerHTML = '<svg width="240" height="96" viewBox="-6 -6 246 102" aria-hidden="true"><g transform="translate(240 0) scale(-1 1)">' + g + '</g></svg>';
    return d;
  }
  function longDen(chu) {
    var d = document.createElement('div'); d.className = 'tet-den';
    d.innerHTML = '<svg width="30" height="52" viewBox="0 0 40 70" aria-hidden="true"><line x1="20" y1="0" x2="20" y2="10" stroke="#a16207" stroke-width="1.5"/>' +
      '<rect x="13" y="9" width="14" height="5" rx="1.5" fill="#ca8a04"/>' +
      '<ellipse cx="20" cy="30" rx="17" ry="17" fill="#dc2626"/><ellipse cx="20" cy="30" rx="10" ry="17" fill="none" stroke="#fbbf24" stroke-width="1.2" opacity=".8"/>' +
      '<ellipse cx="20" cy="30" rx="3" ry="17" fill="none" stroke="#fbbf24" stroke-width="1" opacity=".7"/>' +
      '<ellipse cx="14" cy="23" rx="4" ry="6" fill="#fff" opacity=".18"/>' +
      '<text x="20" y="35" text-anchor="middle" font-size="13" font-weight="700" fill="#fde68a" font-family="serif">' + chu + '</text>' +
      '<rect x="13" y="46" width="14" height="5" rx="1.5" fill="#ca8a04"/>' +
      '<path d="M15 51 L14 66 M18 51 L17.5 68 M20 51 L20 69 M22 51 L22.5 68 M25 51 L26 66" stroke="#f59e0b" stroke-width="1.3"/></svg>';
    return d;
  }
  function chauMai() {
    var d = document.createElement('div'); d.id = 'tet-chau'; d.className = 'tet-goc';
    var g = '<path d="M60 120 C58 90 50 70 30 50 M60 105 C70 80 90 66 110 54 M58 80 C60 60 66 40 62 22" stroke="' + CANH + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>';
    [[30,50,9],[42,62,7],[110,54,9],[96,64,7],[62,22,9],[64,40,7],[80,74,6],[22,40,6],[120,44,6],[50,32,6],[74,30,6]]
      .forEach(function (p) { g += hoa(p[0], p[1], p[2], MAI, NHUY); });
    g += '<path d="M30 118 L96 118 L88 150 L38 150 Z" fill="#1d4ed8"/><rect x="26" y="112" width="74" height="9" rx="3" fill="#2563eb"/>' +
      '<path d="M40 132 h46" stroke="#fbbf24" stroke-width="2"/><text x="63" y="146" font-size="9" text-anchor="middle" fill="#fde68a" font-weight="700" font-family="Arial,sans-serif">2027</text>' +
      '<rect x="112" y="112" width="40" height="38" rx="3" fill="#15803d"/><path d="M112 124 h40 M112 138 h40 M126 112 v38 M140 112 v38" stroke="#fde68a" stroke-width="2.4"/>' +
      '<path d="M112 112 h40 v6 h-40z" fill="#16a34a" opacity=".6"/>' +
      '<g transform="rotate(-10 172 132)"><rect x="160" y="114" width="24" height="34" rx="3" fill="#dc2626"/><circle cx="172" cy="130" r="7" fill="#fbbf24"/>' +
      '<text x="172" y="134" font-size="9" text-anchor="middle" fill="#b91c1c" font-weight="800" font-family="serif">福</text></g>';
    d.innerHTML = '<svg width="200" height="152" viewBox="0 0 200 152" aria-hidden="true">' + g + '</svg>';
    return d;
  }
  function deCon() {
    var d = document.createElement('div'); d.id = 'tet-de';
    var len = [[54,50],[66,44],[80,42],[94,45],[104,54],[60,70],[78,74],[96,70]]
      .map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="7" fill="#fff"/>'; }).join('');
    d.innerHTML = '<svg width="170" height="110" viewBox="0 0 170 110" aria-hidden="true">' +
      '<ellipse cx="80" cy="104" rx="46" ry="4" fill="#0f172a" opacity=".12"/><g class="nhun">' +
      '<g class="ch1"><rect x="52" y="70" width="8" height="28" rx="4" fill="#e7e5e4"/><rect x="51" y="94" width="10" height="6" rx="2" fill="#57534e"/></g>' +
      '<g class="ch2"><rect x="94" y="70" width="8" height="28" rx="4" fill="#e7e5e4"/><rect x="93" y="94" width="10" height="6" rx="2" fill="#57534e"/></g>' +
      '<ellipse cx="78" cy="62" rx="36" ry="22" fill="#fafaf9" stroke="#d6d3d1" stroke-width="2"/>' + len +
      '<path d="M104 52 q8 10 16 6 l-2 8 q-10 2 -16 -6z" fill="#dc2626"/>' +
      '<g class="ch2"><rect x="62" y="72" width="8" height="26" rx="4" fill="#f5f5f4"/><rect x="61" y="94" width="10" height="6" rx="2" fill="#44403c"/></g>' +
      '<g class="ch1"><rect x="102" y="72" width="8" height="26" rx="4" fill="#f5f5f4"/><rect x="101" y="94" width="10" height="6" rx="2" fill="#44403c"/></g>' +
      '<ellipse cx="124" cy="38" rx="18" ry="16" fill="#fafaf9" stroke="#d6d3d1" stroke-width="2"/>' +
      '<path d="M114 26 C108 10 118 4 126 10" stroke="#a16207" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M128 24 C130 8 142 6 146 16" stroke="#a16207" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="108" cy="36" rx="8" ry="4" fill="#e7e5e4" transform="rotate(-20 108 36)"/>' +
      '<circle cx="130" cy="36" r="3.2" fill="#1c1917"/><circle cx="131" cy="35" r="1" fill="#fff"/>' +
      '<ellipse cx="139" cy="45" rx="4" ry="2.6" fill="#fda4af"/><path d="M132 50 q4 3 8 0" stroke="#78716c" stroke-width="1.5" fill="none"/>' +
      '<path d="M126 52 q2 10 -2 14 q6 -2 8 -12" fill="#e7e5e4"/>' +
      '<g transform="rotate(14 150 58)"><rect x="140" y="48" width="20" height="28" rx="3" fill="#dc2626" stroke="#fbbf24" stroke-width="1.5"/>' +
      '<text x="150" y="67" font-size="10" text-anchor="middle" fill="#fde68a" font-weight="800" font-family="serif">Lộc</text></g>' +
      '<path d="M44 56 q-12 -4 -10 -14" stroke="#e7e5e4" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '</g></svg>';
    return d;
  }

  // ---------- Trang trí giao diện chính (giữ màu xanh, thêm đỏ – vàng) ----------
  var cssGiaoDien = '' +
    '#login-screen,#boot-screen{background:radial-gradient(900px 500px at 50% -5%,rgba(250,204,21,.28),transparent 70%),' +
    'radial-gradient(600px 400px at 0% 100%,rgba(220,38,38,.20),transparent 70%),radial-gradient(600px 400px at 100% 100%,rgba(250,204,21,.18),transparent 70%),' +
    'linear-gradient(160deg,#1e3a8a 0%,#1d4ed8 55%,#1e40af 100%)!important}' +
    '#login-screen>div{position:relative;overflow:visible}' +
    '.tet-ruybang{position:absolute;top:-16px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:6px 16px;border-radius:999px;' +
    'font:600 13px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;letter-spacing:.2px;' +
    'background:linear-gradient(90deg,#b91c1c,#dc2626 45%,#ef4444);border:2px solid #fbbf24;box-shadow:0 6px 16px rgba(185,28,28,.35);z-index:2}' +
    'body>div header,main header,header.shadow-sm{background:linear-gradient(90deg,#eff6ff 0%,#ffffff 45%,#fff7ed 100%)!important;position:relative}' +
    'header.shadow-sm::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:4px;' +
    'background:repeating-linear-gradient(90deg,#dc2626 0 14px,#fbbf24 14px 20px,#2563eb 20px 34px,#fbbf24 34px 40px)}' +
    '#sidebar>div:first-child{border-bottom:3px solid #fbbf24!important}' +
    '.tet-boc-logo{position:relative;display:inline-block}' +
    '.tet-hoalogo{position:absolute;pointer-events:none;z-index:3}' +
    '@media (max-width:640px){.tet-ruybang{font-size:11px;padding:5px 10px}}';
  var logoDaBoc = [], ruyBang = null, stGD = null;
  function trangTri() {
    stGD = document.createElement('style'); stGD.textContent = cssGiaoDien; document.head.appendChild(stGD);
    var card = document.querySelector('#login-screen > div');
    if (card) { ruyBang = document.createElement('div'); ruyBang.className = 'tet-ruybang'; ruyBang.textContent = '🌼 Chúc Mừng Năm Mới – Xuân Đinh Mùi 2027 🧧'; card.prepend(ruyBang); }
    document.querySelectorAll('img[src*="logo"]').forEach(function (img) {
      var lon = (img.offsetWidth || parseInt(getComputedStyle(img).width) || 40) > 60;
      var boc = document.createElement('span'); boc.className = 'tet-boc-logo';
      if (getComputedStyle(img).display === 'block') boc.style.display = 'table';
      if (lon) boc.style.margin = '0 auto';
      img.parentNode.insertBefore(boc, img); boc.appendChild(img);
      var c = lon ? 30 : 18, h = document.createElement('span'); h.className = 'tet-hoalogo';
      h.style.top = lon ? '-8px' : '-6px'; h.style.right = lon ? '-8px' : '-6px';
      h.innerHTML = '<svg width="' + c + '" height="' + c + '" viewBox="0 0 22 22" aria-hidden="true">' + hoa(11, 11, 8, MAI, NHUY) + '</svg>';
      boc.appendChild(h); logoDaBoc.push(boc);
    });
  }
  function goTrangTri() {
    if (stGD) stGD.remove(); stGD = null;
    if (ruyBang) ruyBang.remove(); ruyBang = null;
    logoDaBoc.forEach(function (boc) { var img = boc.querySelector('img'); if (img) boc.parentNode.insertBefore(img, boc); boc.remove(); });
    logoDaBoc = [];
  }
  // đôi lồng đèn treo ngay dưới thanh tiêu đề (bên trái: sau menu; bên phải: sát mép)
  function datDen(d1, d2) {
    var hd = document.querySelector('header.shadow-sm') || document.querySelector('main header') || document.querySelector('header');
    var r = hd && hd.offsetParent !== null ? hd.getBoundingClientRect() : null;
    var top = r && r.height ? Math.round(r.bottom) : 0, trai = r ? Math.round(r.left) + 12 : 12;
    d1.style.top = d2.style.top = top + 'px';
    d1.style.left = trai + 'px'; d2.style.right = '18px';
  }

  // ---------- Hoa mai rơi (canvas) ----------
  var canvas, ctx, canh = [], raf = null, W = 0, H = 0;
  function taoHoa() {
    canvas = document.createElement('canvas'); canvas.id = 'tet-hoa';
    ctx = canvas.getContext('2d');
    var doiCo = function () {
      var r = window.devicePixelRatio || 1;
      W = innerWidth; H = innerHeight;
      canvas.width = W * r; canvas.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0);
      var n = Math.round(Math.min(40, Math.max(14, W * H / 40000)));
      canh = []; for (var i = 0; i < n; i++) canh.push(moiHoa(true));
    };
    addEventListener('resize', doiCo); doiCo();
    return canvas;
  }
  function moiHoa(ngauNhienY) {
    var lon = Math.random();
    return { x: Math.random() * W, y: ngauNhienY ? Math.random() * H : -20, r: 4 + lon * 4,
      vy: .45 + lon * .6 + Math.random() * .2, lac: Math.random() * 6.3, vl: .008 + Math.random() * .015,
      g: Math.random() * 6.3, vg: (Math.random() - .5) * .03, a: .7 + Math.random() * .25 };
  }
  function veHoa(h) {
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.g); ctx.fillStyle = MAI;
    for (var i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(0, -h.r * .62, h.r * .5, h.r * .62, 0, 0, 6.3); ctx.fill(); ctx.rotate(1.2566); }
    ctx.fillStyle = NHUY; ctx.beginPath(); ctx.arc(0, 0, h.r * .3, 0, 6.3); ctx.fill(); ctx.restore();
  }
  function ve() {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < canh.length; i++) {
      var h = canh[i];
      h.y += h.vy; h.lac += h.vl; h.x += Math.sin(h.lac) * .5; h.g += h.vg;
      if (h.y > H + 20) { canh[i] = moiHoa(false); continue; }
      ctx.globalAlpha = h.a; veHoa(h);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(ve);
  }
  function veTinh() { ctx.clearRect(0, 0, W, H); canh.forEach(function (h) { ctx.globalAlpha = h.a; veHoa(h); }); ctx.globalAlpha = 1; }

  // ---------- Bật / tắt ----------
  var cacPhan = [], henGio = null, de = null, d1 = null, d2 = null, henDen = null;
  function chayDe() {
    if (!de || tat || document.hidden) return;
    de.classList.remove('chay'); void de.offsetWidth; de.classList.add('chay');
  }
  function bat() {
    if (cacPhan.length) return;
    var hoaRoi = taoHoa(); de = deCon(); d1 = longDen('福'); d2 = longDen('祿'); d2.className += ' b';
    trangTri();
    cacPhan = [hoaRoi, canhMai(), chauMai(), d1, d2, de];
    cacPhan.forEach(function (e) { document.body.appendChild(e); });
    datDen(d1, d2); henDen = setInterval(function () { datDen(d1, d2); }, 2000);
    if (itChuyenDong) { veTinh(); return; }
    ve(); setTimeout(chayDe, 2500); henGio = setInterval(chayDe, 40000);
  }
  function don() {
    if (raf) cancelAnimationFrame(raf); raf = null;
    if (henGio) clearInterval(henGio); henGio = null;
    if (henDen) clearInterval(henDen); henDen = null;
    cacPhan.forEach(function (e) { e.remove(); }); cacPhan = []; de = null;
    goTrangTri();
  }
  document.addEventListener('visibilitychange', function () {
    if (!cacPhan.length || itChuyenDong) return;
    if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = null; }
    else if (!raf) ve();
  });

  function khoiDong() {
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
