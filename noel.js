/* =====================================================================
   Giao diện Noel cho hệ thống Lịch trực - BVĐKKV Cầu Ngang
   - Tuyết rơi nhẹ (canvas, không chặn thao tác chuột)
   - 2 cây thông nhấp nháy đèn ở 2 góc dưới
   - Ông già Noel cưỡi xe tuần lộc chạy từ trái sang phải ở mép dưới màn hình (mỗi ~40 giây)
   - Nút ❄ góc dưới phải để TẮT / BẬT (nhớ theo từng máy)
   - Tự bật từ 01/12 đến 31/12; xem thử ngoài mùa: thêm ?noel=1 vào địa chỉ trang
   - Tôn trọng cài đặt "giảm chuyển động" của máy, tự dừng khi tab bị ẩn
   ===================================================================== */
(function () {
  'use strict';
  if (window.__noelDaChay) return; window.__noelDaChay = true;

  var now = new Date(), m = now.getMonth() + 1, d = now.getDate();
  var trongMua = (m === 12) && now < new Date(2026, 11, 25, 18, 0);   // Noel 2026 dừng từ 18:00 25/12 để nhường giao diện Tết
  var epBat = /[?&]noel=1\b/.test(location.search);
  if (!trongMua && !epBat) return;

  var KEY = 'noel_tat';
  var tat = false; try { tat = localStorage.getItem(KEY) === '1'; } catch (e) { }
  var itChuyenDong = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- CSS ----------
  var css = '' +
    '#noel-tuyet{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9990}' +
    '.noel-cay{position:fixed;bottom:0;width:200px;height:146px;pointer-events:none;z-index:9991}' +
    '.noel-cay.trai{left:6px}.noel-cay.phai{right:6px}' +
    '.noel-cay .den{animation:noelNhay 1.6s infinite ease-in-out}' +
    '.noel-cay .den.b{animation-delay:.4s}.noel-cay .den.c{animation-delay:.8s}.noel-cay .den.e{animation-delay:1.2s}' +
    '.noel-cay .sao{transform-box:fill-box;transform-origin:center;animation:noelSao 2.4s infinite ease-in-out}' +
    '@keyframes noelNhay{0%,100%{opacity:1}50%{opacity:.25}}' +
    '@keyframes noelSao{0%,100%{transform:scale(1)}50%{transform:scale(1.25)}}' +
    '#noel-xe{position:fixed;left:0;bottom:4px;width:430px;height:154px;pointer-events:none;z-index:9992;' +
    'transform:translateX(-470px);will-change:transform}' +
    '#noel-xe.chay{animation:noelChay 16s linear forwards}' +
    '#noel-xe .nhun{animation:noelNhun 1.1s infinite ease-in-out}' +
    '#noel-xe .chan{transform-box:fill-box;transform-origin:50% 0;animation:noelChan .42s infinite alternate ease-in-out}' +
    '#noel-xe .muiSang{animation:noelMui 1s infinite ease-in-out}#noel-xe .vetSao{animation:noelVet .9s infinite ease-in-out}' +
    '@keyframes noelMui{0%,100%{opacity:.55}50%{opacity:1}}@keyframes noelVet{0%,100%{opacity:.25}50%{opacity:1}}' +
    '#noel-xe .chan.sau{animation-delay:.22s}' +
    '@keyframes noelChay{from{transform:translateX(-470px)}to{transform:translateX(calc(100vw + 40px))}}' +
    '@keyframes noelNhun{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}' +
    '@keyframes noelChan{from{transform:rotate(-24deg)}to{transform:rotate(24deg)}}' +
    '#noel-nut{position:fixed;right:212px;bottom:10px;z-index:9993;width:34px;height:34px;border-radius:50%;border:0;' +
    'background:rgba(185,28,28,.9);color:#fff;font-size:17px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.25);line-height:34px;padding:0}' +
    '#noel-nut:hover{background:#991b1b}' +
    '#noel-nut.tat{background:rgba(100,116,139,.85)}' +
    '@media print{#noel-tuyet,.noel-cay,#noel-xe,#noel-nut,#noel-day,.noel-mu,.noel-ruybang{display:none!important}}' +
    '@media (max-width:640px){.noel-cay{width:100px;height:73px}#noel-xe{width:280px;height:100px}#noel-nut{right:108px}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- Góc màn hình: cây thông + hộp quà + tất Noel (SVG tự vẽ) ----------
  function hopQua(x, y, w, h, mau, no) {
    return '<g transform="translate(' + x + ',' + y + ')">' +
      '<rect x="0" y="6" width="' + w + '" height="' + (h - 6) + '" rx="2" fill="' + mau + '"/>' +
      '<rect x="-2" y="0" width="' + (w + 4) + '" height="8" rx="2" fill="' + mau + '" stroke="rgba(0,0,0,.15)"/>' +
      '<rect x="' + (w / 2 - 3) + '" y="0" width="6" height="' + h + '" fill="' + no + '"/>' +
      '<rect x="0" y="' + (h / 2) + '" width="' + w + '" height="5" fill="' + no + '" opacity=".9"/>' +
      '<path d="M' + (w / 2) + ' 1 c-9 -11 -16 -2 0 0 c9 -11 16 -2 0 0" stroke="' + no + '" stroke-width="3" fill="none"/>' +
      '<rect x="2" y="9" width="' + (w - 4) + '" height="3" fill="#fff" opacity=".18"/></g>';
  }
  function tatNoel(x, y, xoay) {
    return '<g transform="translate(' + x + ',' + y + ') rotate(' + xoay + ')">' +
      '<path d="M0 0 L20 0 L20 30 C20 34 22 36 28 38 C36 40 36 50 28 50 L10 48 C2 47 0 42 0 36 Z" fill="#dc2626"/>' +
      '<path d="M3 18 L17 18 M3 26 L17 26" stroke="#fff" stroke-width="2" opacity=".5"/>' +
      '<path d="M22 42 l3 -3 3 3 -3 3 Z M9 36 l3 -3 3 3 -3 3 Z" fill="#fde047"/>' +
      '<rect x="-3" y="-8" width="26" height="11" rx="4" fill="#fff"/>' +
      '<rect x="4" y="-20" width="8" height="12" rx="1" fill="#2563eb"/><rect x="7" y="-20" width="2" height="12" fill="#fde047"/>' +
      '<path d="M14 -16 q4 -10 8 -2" stroke="#16a34a" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="22" cy="-18" r="2.5" fill="#ef4444"/>' +
      '</g>';
  }
  function gocNoel(ben) {
    var w = document.createElement('div'); w.className = 'noel-cay ' + ben;
    var lat = ben === 'phai' ? ' transform="translate(170,0) scale(-1,1)"' : '';
    w.innerHTML = '<svg viewBox="0 0 170 124" width="100%" height="100%" aria-hidden="true"><g' + lat + '>' +
      // cây thông
      '<rect x="31" y="102" width="12" height="16" rx="2" fill="#7c4a1e"/>' +
      '<polygon points="37,16 12,50 62,50" fill="#166534"/><polygon points="37,32 6,70 68,70" fill="#15803d"/><polygon points="37,50 0,104 74,104" fill="#16a34a"/>' +
      '<path d="M18 58 Q37 66 56 55 M10 80 Q37 90 64 78 M6 98 Q37 106 70 96" stroke="#fde68a" stroke-width="1.8" fill="none" opacity=".85"/>' +
      '<circle class="den" cx="22" cy="60" r="3" fill="#ef4444"/><circle class="den b" cx="48" cy="62" r="3" fill="#facc15"/>' +
      '<circle class="den c" cx="36" cy="44" r="2.8" fill="#38bdf8"/><circle class="den e" cx="16" cy="84" r="3" fill="#facc15"/>' +
      '<circle class="den" cx="58" cy="80" r="3" fill="#38bdf8"/><circle class="den c" cx="38" cy="88" r="3" fill="#ef4444"/>' +
      '<circle class="den b" cx="26" cy="72" r="2.6" fill="#a78bfa"/><circle class="den e" cx="52" cy="40" r="2.6" fill="#ef4444"/>' +
      '<circle class="den" cx="12" cy="100" r="3" fill="#ec4899"/><circle class="den b" cx="62" cy="100" r="3" fill="#22d3ee"/>' +
      '<polygon class="sao" points="37,3 40.5,11 49,11 42,16.5 44.5,25 37,20 29.5,25 32,16.5 25,11 33.5,11" fill="#fbbf24" stroke="#f59e0b" stroke-width=".8"/>' +
      // hộp quà dưới gốc
      hopQua(70, 92, 30, 28, '#e11d48', '#fde047') + hopQua(100, 100, 24, 20, '#0d9488', '#fef3c7') +
      hopQua(80, 70, 20, 22, '#7c3aed', '#fbbf24') + hopQua(124, 104, 20, 16, '#f59e0b', '#dc2626') +
      // tất Noel đựng quà
      tatNoel(140, 64, 8) +
      '</g></svg>';
    return w;
  }

  // ---------- Xe tuần lộc + ông già Noel (SVG tự vẽ, có đổ bóng & chuyển màu) ----------
  var DEFS = '<defs>' +
    '<linearGradient id="nlAo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#b91c1c"/></linearGradient>' +
    '<linearGradient id="nlXe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dc2626"/><stop offset=".6" stop-color="#b91c1c"/><stop offset="1" stop-color="#7f1d1d"/></linearGradient>' +
    '<linearGradient id="nlVang" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fde68a"/><stop offset=".5" stop-color="#f59e0b"/><stop offset="1" stop-color="#fbbf24"/></linearGradient>' +
    '<linearGradient id="nlLong" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b45309"/><stop offset="1" stop-color="#78350f"/></linearGradient>' +
    '<linearGradient id="nlBung" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6a26a"/><stop offset="1" stop-color="#f5deb3"/></linearGradient>' +
    '<radialGradient id="nlMat" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#ffe4cc"/><stop offset="1" stop-color="#f5b98c"/></radialGradient>' +
    '<radialGradient id="nlMui" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff1f2"/><stop offset=".35" stop-color="#ef4444"/><stop offset="1" stop-color="#ef4444" stop-opacity="0"/></radialGradient>' +
    '<filter id="nlBong" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#000" flood-opacity=".28"/></filter>' +
    '</defs>';

  function tuanLoc(x, y, muiDo, tre) {
    var d = ' style="animation-delay:' + tre + 's"';
    return '<g transform="translate(' + x + ',' + y + ')" filter="url(#nlBong)">' +
      // chân sau (xa) + chân trước (xa) – màu tối hơn
      '<g class="chan sau"' + d + '><path d="M16 40 q-3 12 -1 22" stroke="#5b2a0c" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="12" y="60" width="6" height="4" rx="1.5" fill="#1f2937"/></g>' +
      '<g class="chan"' + d + '><path d="M50 40 q3 12 1 22" stroke="#5b2a0c" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="48" y="60" width="6" height="4" rx="1.5" fill="#1f2937"/></g>' +
      // đuôi
      '<path d="M8 30 q-8 -4 -6 4 q4 2 8 0" fill="#f5deb3"/>' +
      // thân
      '<path d="M8 32 C8 20 22 17 36 19 C50 20 60 22 60 32 C60 42 48 45 34 45 C20 45 8 43 8 32 Z" fill="url(#nlLong)"/>' +
      '<path d="M16 38 C24 44 46 44 54 37 C50 44 22 46 16 38 Z" fill="url(#nlBung)" opacity=".9"/>' +
      // chân gần
      '<g class="chan"' + d + '><path d="M20 40 q-2 12 1 22" stroke="#7c3a12" stroke-width="4.5" fill="none" stroke-linecap="round"/><rect x="18" y="60" width="7" height="4" rx="1.5" fill="#111827"/></g>' +
      '<g class="chan sau"' + d + '><path d="M54 40 q4 11 2 22" stroke="#7c3a12" stroke-width="4.5" fill="none" stroke-linecap="round"/><rect x="53" y="60" width="7" height="4" rx="1.5" fill="#111827"/></g>' +
      // cổ + đầu
      '<path d="M52 24 C56 16 60 10 66 8 L72 12 C68 16 64 22 60 30 Z" fill="url(#nlLong)"/>' +
      '<path d="M62 6 C66 1 76 1 80 6 C84 9 84 13 80 15 C76 17 70 17 66 14 C62 12 61 9 62 6 Z" fill="#a0522d"/>' +
      '<ellipse cx="79" cy="11" rx="5" ry="4" fill="#d6a26a"/>' +                                       // mõm
      '<path d="M64 3 q-5 -5 -9 -3 q3 4 8 5 Z" fill="#8b4513"/><path d="M64.5 3.5 q-4 -3 -6.5 -2" stroke="#f5deb3" stroke-width="1" fill="none"/>' + // tai
      '<circle cx="70" cy="7" r="1.6" fill="#111"/><circle cx="70.5" cy="6.4" r=".5" fill="#fff"/>' + // mắt
      // gạc
      '<path d="M66 2 C64 -6 60 -10 56 -12 M62 -5 C58 -6 56 -4 54 -2 M60 -9 C61 -13 60 -16 58 -18" stroke="#7c4a1e" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<path d="M70 2 C71 -6 75 -10 80 -12 M73 -5 C77 -7 80 -6 82 -4 M75 -9 C75 -13 77 -16 79 -17" stroke="#7c4a1e" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      // mũi
      (muiDo ? '<circle class="muiSang" cx="84" cy="10" r="7" fill="url(#nlMui)"/><circle cx="84" cy="10" r="2.6" fill="#ef4444"/>'
             : '<circle cx="84" cy="10" r="2.2" fill="#3f1d0b"/>') +
      // dây cương + chuông
      '<path d="M50 22 C46 30 40 34 30 34 C22 34 18 30 16 24" stroke="#b91c1c" stroke-width="3.2" fill="none"/>' +
      '<path d="M50 22 C46 30 40 34 30 34 C22 34 18 30 16 24" stroke="#fde68a" stroke-width="1" fill="none" stroke-dasharray="2 4"/>' +
      '<circle cx="30" cy="35.5" r="3" fill="url(#nlVang)" stroke="#b45309" stroke-width=".6"/>' +
      '<path d="M58 22 L66 12" stroke="#b91c1c" stroke-width="2.2"/>' +
      '</g>';
  }

  function xeNoel() {
    var w = document.createElement('div'); w.id = 'noel-xe';
    w.innerHTML = '<svg viewBox="0 -24 430 154" width="100%" height="100%" overflow="visible" style="overflow:visible" aria-hidden="true">' + DEFS +
      // vệt sao lấp lánh phía sau xe
      '<g class="vetSao">' +
      '<path d="M6 84 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" fill="#fde68a"/>' +
      '<path d="M26 70 l1.4 3.5 3.5 1.4 -3.5 1.4 -1.4 3.5 -1.4 -3.5 -3.5 -1.4 3.5 -1.4 Z" fill="#fff"/>' +
      '<circle cx="16" cy="100" r="1.8" fill="#fde68a"/><circle cx="38" cy="92" r="1.4" fill="#fff"/><circle cx="4" cy="66" r="1.2" fill="#fff"/>' +
      '</g>' +
      '<g class="nhun" filter="url(#nlBong)">' +
      // thanh trượt cong
      '<path d="M44 112 L150 112 C166 112 174 104 172 92" stroke="url(#nlVang)" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M44 112 C34 112 32 104 38 100" stroke="url(#nlVang)" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M64 98 L62 112 M136 98 L138 112" stroke="#d97706" stroke-width="4"/>' +
      // bao quà + hộp quà
      '<path d="M50 72 C40 52 56 34 74 40 C90 44 92 62 84 74 Z" fill="#7c2d12"/>' +
      '<path d="M60 44 C66 38 76 38 80 44" stroke="#fbbf24" stroke-width="3" fill="none"/>' +
      '<rect x="46" y="62" width="18" height="16" rx="2" fill="#16a34a"/><rect x="53" y="62" width="4" height="16" fill="#fde047"/>' +
      '<path d="M55 62 c-6 -6 -10 0 0 0 c6 -6 10 0 0 0" stroke="#fde047" stroke-width="2" fill="none"/>' +
      '<rect x="66" y="58" width="14" height="18" rx="2" fill="#2563eb"/><rect x="66" y="65" width="14" height="3.5" fill="#f43f5e"/>' +
      // thân xe
      '<path d="M40 74 C40 66 46 62 56 62 L150 62 C160 62 166 56 168 48 C176 52 178 62 172 76 C166 92 152 100 132 100 L60 100 C48 100 40 90 40 74 Z" fill="url(#nlXe)"/>' +
      '<path d="M46 70 C60 66 140 66 166 54" stroke="url(#nlVang)" stroke-width="3.5" fill="none"/>' +
      '<path d="M52 92 C80 96 130 96 160 84" stroke="#fde68a" stroke-width="1.6" fill="none" opacity=".8"/>' +
      '<path d="M168 48 c6 -6 12 -2 9 4 c-2 4 -7 2 -5 -1" stroke="url(#nlVang)" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      // ông già Noel
      '<path d="M94 64 C92 44 100 32 116 32 C132 32 140 44 138 64 Z" fill="url(#nlAo)"/>' +             // thân áo
      '<path d="M114 34 L116 64" stroke="#fff" stroke-width="4"/>' +                                    // viền lông giữa áo
      '<rect x="95" y="54" width="42" height="6" rx="2" fill="#1f2937"/><rect x="110" y="53" width="10" height="8" rx="1.5" fill="none" stroke="url(#nlVang)" stroke-width="2"/>' +
      '<circle cx="116" cy="20" r="11" fill="url(#nlMat)"/>' +                                           // mặt
      '<circle cx="110" cy="22" r="2.6" fill="#fca5a5" opacity=".8"/><circle cx="123" cy="22" r="2.6" fill="#fca5a5" opacity=".8"/>' + // má hồng
      '<path d="M112 17 q1.5 -1.5 3 0 M118 17 q1.5 -1.5 3 0" stroke="#3f3f46" stroke-width="1.3" fill="none" stroke-linecap="round"/>' + // mắt cười
      '<circle cx="116.5" cy="21" r="2" fill="#f4a582"/>' +                                             // mũi
      '<path d="M104 22 C102 36 110 46 116.5 47 C123 46 131 36 129 22 C126 28 121 27 116.5 30 C112 27 107 28 104 22 Z" fill="#fff"/>' + // râu
      '<path d="M108 26 C112 24 114 27 116.5 26 C119 27 121 24 125 26" stroke="#e5e7eb" stroke-width="2.2" fill="none" stroke-linecap="round"/>' + // ria
      '<path d="M104 10 C104 -2 120 -8 132 0 C138 4 142 10 146 8" stroke="url(#nlAo)" stroke-width="10" fill="none" stroke-linecap="round"/>' + // mũ
      '<rect x="102" y="6" width="29" height="6.5" rx="3.2" fill="#fff"/><circle cx="148" cy="8" r="4.6" fill="#fff"/>' +
      // tay cầm cương + găng
      '<path d="M134 44 C146 46 154 44 162 38" stroke="url(#nlAo)" stroke-width="8" fill="none" stroke-linecap="round"/>' +
      '<path d="M134 44 C146 46 154 44 162 38" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="0 22 6 100"/>' +
      '<circle cx="164" cy="37" r="4.8" fill="#15803d"/>' +
      // dây cương nối tuần lộc
      '<path d="M166 37 C210 44 236 40 262 36 M262 36 C300 40 320 36 350 30" stroke="#7c2d12" stroke-width="1.6" fill="none"/>' +
      '</g>' +
      '<g class="nhun" style="animation-delay:.25s">' + tuanLoc(214, 46, false, .15) + '</g>' +
      '<g class="nhun" style="animation-delay:.5s">' + tuanLoc(318, 40, true, 0) + '</g>' +
      '</svg>';
    return w;
  }

  // ---------- Trang trí giao diện chính (màu xanh chủ đạo + điểm nhấn đỏ, vàng rực rỡ) ----------
  var cssGiaoDien = '' +
    // dây đèn trên cùng
    '#noel-day{position:fixed;top:0;left:0;width:100%;height:24px;pointer-events:none;z-index:9989}' +
    '#noel-day .bd{animation:noelNhay 1.4s infinite ease-in-out}' +
    // màn hình đăng nhập: nền xanh ngọc chuyển sắc + vầng sáng
    '#login-screen,#boot-screen{background:radial-gradient(900px 500px at 50% -5%,rgba(45,212,191,.35),transparent 70%),' +
    'radial-gradient(600px 400px at 0% 100%,rgba(225,29,72,.18),transparent 70%),radial-gradient(600px 400px at 100% 100%,rgba(251,191,36,.16),transparent 70%),' +
    'linear-gradient(160deg,#064e3b 0%,#0f766e 55%,#115e59 100%)!important}' +
    '#login-screen>div{position:relative;overflow:visible}' +
    '.noel-ruybang{position:absolute;top:-16px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:6px 16px;border-radius:999px;' +
    'font:600 13px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;letter-spacing:.2px;' +
    'background:linear-gradient(90deg,#be123c,#e11d48 40%,#f43f5e);border:2px solid #fbbf24;box-shadow:0 6px 16px rgba(190,18,60,.35);z-index:2}' +
    // thanh tiêu đề: nền chuyển sắc nhẹ + viền kẹo gậy đỏ-trắng-xanh
    'body>div header,main header,header.shadow-sm{background:linear-gradient(90deg,#ecfdf5 0%,#ffffff 45%,#fff7ed 100%)!important;position:relative}' +
    'header.shadow-sm::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:4px;' +
    'background:repeating-linear-gradient(-45deg,#e11d48 0 8px,#ffffff 8px 14px,#16a34a 14px 22px,#ffffff 22px 28px)}' +
    // đầu thanh menu bên trái: xanh ngọc rực, chữ trắng
    '#sidebar>div:first-child{background:linear-gradient(135deg,#0f766e 0%,#14b8a6 60%,#2dd4bf 100%)!important;border-bottom:3px solid #fbbf24!important}' +
    '#sidebar>div:first-child h1,#sidebar>div:first-child h2,#sidebar>div:first-child p,#sidebar>div:first-child span,#sidebar>div:first-child div{color:#fff!important}' +
    // mũ Noel trên logo
    '.noel-boc-logo{position:relative;display:inline-block}' +
    '.noel-mu{position:absolute;pointer-events:none;transform:rotate(-18deg);z-index:3}';

  function dayDen() {
    var w = document.createElement('div'); w.id = 'noel-day';
    var mau = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#ec4899', '#f97316'];
    var rong = Math.max(screen.width, innerWidth, 1920), buoc = 46, n = Math.ceil(rong / buoc) + 1, g = '';
    var duong = 'M0 4';
    for (var i = 0; i < n; i++) duong += ' Q' + (i * buoc + buoc / 2) + ' 14 ' + ((i + 1) * buoc) + ' 4';
    for (var k = 0; k < n; k++) {
      var x = k * buoc + buoc / 2, c = mau[k % mau.length];
      g += '<rect x="' + (x - 2) + '" y="8" width="4" height="3" rx="1" fill="#334155"/>' +
        '<ellipse class="bd" style="animation-delay:' + ((k % 4) * .35) + 's" cx="' + x + '" cy="15" rx="3.6" ry="5" fill="' + c + '"/>' +
        '<ellipse cx="' + (x - 1.1) + '" cy="13.2" rx="1" ry="1.6" fill="#fff" opacity=".7"/>';
    }
    w.innerHTML = '<svg width="' + rong + '" height="24" aria-hidden="true"><path d="' + duong + '" stroke="#14532d" stroke-width="1.6" fill="none"/>' + g + '</svg>';
    return w;
  }
  function muNoel(rong) {
    var m = document.createElement('span'); m.className = 'noel-mu';
    m.innerHTML = '<svg viewBox="0 0 60 44" width="' + rong + '" aria-hidden="true">' +
      '<path d="M6 34 C10 14 24 2 40 4 C50 5 56 14 54 24 L50 22 C50 14 44 10 38 12 C30 14 26 24 24 34 Z" fill="#dc2626"/>' +
      '<path d="M14 30 C20 18 30 10 40 10" stroke="#ef4444" stroke-width="3" fill="none" opacity=".7"/>' +
      '<rect x="2" y="30" width="34" height="9" rx="4.5" fill="#fff"/><circle cx="53" cy="26" r="5.5" fill="#fff"/></svg>';
    return m;
  }
  var logoDaBoc = [], ruyBang = null, stGD = null;
  function trangTri() {
    stGD = document.createElement('style'); stGD.textContent = cssGiaoDien; document.head.appendChild(stGD);
    var card = document.querySelector('#login-screen > div');
    if (card) { ruyBang = document.createElement('div'); ruyBang.className = 'noel-ruybang'; ruyBang.textContent = '🎄 Giáng sinh an lành 🎁'; card.prepend(ruyBang); }
    document.querySelectorAll('img[src*="logo"]').forEach(function (img) {
      var lon = (img.offsetWidth || parseInt(getComputedStyle(img).width) || 40) > 60;
      var boc = document.createElement('span'); boc.className = 'noel-boc-logo';
      if (getComputedStyle(img).display === 'block') boc.style.display = 'table';   // giữ căn giữa như cũ
      if (lon) boc.style.margin = '0 auto';
      img.parentNode.insertBefore(boc, img); boc.appendChild(img);
      var mu = muNoel(lon ? 52 : 26);
      mu.style.top = lon ? '-20px' : '-11px'; mu.style.left = lon ? '-10px' : '-7px';
      boc.appendChild(mu); logoDaBoc.push(boc);
    });
    return dayDen();
  }
  function goTrangTri() {
    if (stGD) stGD.remove(); stGD = null;
    if (ruyBang) ruyBang.remove(); ruyBang = null;
    logoDaBoc.forEach(function (boc) { var img = boc.querySelector('img'); if (img) boc.parentNode.insertBefore(img, boc); boc.remove(); });
    logoDaBoc = [];
  }

  // ---------- Tuyết rơi: bông tuyết 6 cánh xanh nhạt viền xanh đậm (thấy rõ cả trên nền trắng) ----------
  var MAU_BONG = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100">' +
    '<defs><g id="c"><path d="M0 0 V-40 M0 -14 L-11 -24 M0 -14 L11 -24 M0 -27 L-9 -35 M0 -27 L9 -35"/></g>' +
    '<g id="s"><use href="#c"/><use href="#c" transform="rotate(60)"/><use href="#c" transform="rotate(120)"/>' +
    '<use href="#c" transform="rotate(180)"/><use href="#c" transform="rotate(240)"/><use href="#c" transform="rotate(300)"/></g></defs>' +
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    '<use href="#s" stroke="#1e6f8e" stroke-width="11"/><use href="#s" stroke="#7dd3fc" stroke-width="6"/></g>' +
    '<circle r="7" fill="#7dd3fc" stroke="#1e6f8e" stroke-width="2.5"/></svg>');
  var anhBong = new Image(); anhBong.src = 'data:image/svg+xml,' + MAU_BONG;
  var canvas, ctx, bong = [], raf = null, W = 0, H = 0;
  function taoTuyet() {
    canvas = document.createElement('canvas'); canvas.id = 'noel-tuyet';
    ctx = canvas.getContext('2d');
    var doiCo = function () {
      var r = window.devicePixelRatio || 1;
      W = innerWidth; H = innerHeight;
      canvas.width = W * r; canvas.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0);
      var n = Math.round(Math.min(60, Math.max(22, W * H / 26000)));
      bong = [];
      for (var i = 0; i < n; i++) bong.push(moiBong(true));
    };
    addEventListener('resize', doiCo); doiCo();
    return canvas;
  }
  function moiBong(ngauNhienY) {
    var lon = Math.random();
    return { x: Math.random() * W, y: ngauNhienY ? Math.random() * H : -24,
      s: 3.5 + lon * 5.5,                               // cỡ 3,5–9px
      vy: .35 + lon * .7 + Math.random() * .25,         // bông to rơi nhanh hơn chút
      lac: Math.random() * Math.PI * 2, vl: .006 + Math.random() * .015,
      g: Math.random() * Math.PI, vg: (Math.random() - .5) * .02,  // xoay chậm
      a: (.55 + Math.random() * .4) * .7 };            // mờ hơn ~30%
  }
  function ve() {
    ctx.clearRect(0, 0, W, H);
    var san = anhBong.complete && anhBong.naturalWidth;
    for (var i = 0; i < bong.length; i++) {
      var b = bong[i];
      b.y += b.vy; b.lac += b.vl; b.x += Math.sin(b.lac) * .5; b.g += b.vg;
      if (b.y > H + 26) { bong[i] = moiBong(false); continue; }
      ctx.globalAlpha = b.a;
      if (san) {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.g);
        ctx.drawImage(anhBong, -b.s / 2, -b.s / 2, b.s, b.s); ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(b.x, b.y, b.s / 6, 0, Math.PI * 2); ctx.fillStyle = '#7dd3fc'; ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(ve);
  }

  // ---------- Bật / tắt ----------
  var cacPhan = [], henGio = null, xe = null;
  function chayXe() {
    if (!xe || tat || document.hidden) return;
    xe.classList.remove('chay'); void xe.offsetWidth; xe.classList.add('chay');
  }
  function bat() {
    if (cacPhan.length) return;
    var tuyet = taoTuyet(), c1 = gocNoel('trai'), c2 = gocNoel('phai');
    xe = xeNoel();
    var day = trangTri();
    cacPhan = [tuyet, c1, c2, xe, day];
    cacPhan.forEach(function (e) { document.body.appendChild(e); });
    if (!itChuyenDong) { ve(); setTimeout(chayXe, 2500); henGio = setInterval(chayXe, 40000); }
  }
  function don() {
    if (raf) cancelAnimationFrame(raf); raf = null;
    if (henGio) clearInterval(henGio); henGio = null;
    cacPhan.forEach(function (e) { e.remove(); }); cacPhan = []; xe = null;
    goTrangTri();
  }
  document.addEventListener('visibilitychange', function () {
    if (!cacPhan.length || itChuyenDong) return;
    if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = null; }
    else if (!raf) ve();
  });

  function khoiDong() {
    var nut = document.createElement('button');
    nut.id = 'noel-nut'; nut.type = 'button';
    var capNhatNut = function () {
      nut.textContent = '❄'; nut.className = tat ? 'tat' : '';
      nut.title = tat ? 'Bật hiệu ứng Noel' : 'Tắt hiệu ứng Noel';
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
