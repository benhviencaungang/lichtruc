/* =====================================================================
   NÚT CON MẮT XEM / ẨN MẬT KHẨU
   Tự gắn vào mọi ô <input type="password"> trên trang, kể cả ô tạo ra sau khi trang tải
   (hộp đổi mật khẩu bắt buộc, khung hồ sơ cá nhân...). Bấm để hiện chữ, bấm lần nữa để ẩn.
   Mật khẩu tự ẩn lại khi gửi form đăng nhập / đổi mật khẩu.
   Dùng ở: index.html, chamcong.html, congtruc.html, chinhsua.html
   ===================================================================== */
(function () {
  'use strict';
  const MAT = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const MAT_GACH = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.9 4.24A9.1 9.1 0 0 1 12 4c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.16 3.19"/><path d="M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';

  function capNhat(o, nut) {
    const dangHien = o.type === 'text';
    nut.innerHTML = dangHien ? MAT_GACH : MAT;
    nut.title = dangHien ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';
    nut.setAttribute('aria-label', nut.title);
    nut.setAttribute('aria-pressed', dangHien ? 'true' : 'false');
  }

  function gan(o) {
    if (!o || o.dataset.ltMat || !o.parentNode) return;
    o.dataset.ltMat = '1';
    const khung = document.createElement('div');
    khung.style.cssText = 'position:relative;width:100%';
    o.parentNode.insertBefore(khung, o);
    khung.appendChild(o);
    // Khoảng cách trên/dưới của ô chuyển ra khung bọc, để nút con mắt nằm đúng giữa ô
    [...o.classList].filter(c => /^-?m[tby]?-/.test(c) && !/^m[lrx]-/.test(c)).forEach(c => { o.classList.remove(c); khung.classList.add(c); });
    const cs = getComputedStyle(o);
    if (parseFloat(cs.marginTop) || parseFloat(cs.marginBottom)) {
      khung.style.marginTop = cs.marginTop; khung.style.marginBottom = cs.marginBottom;
      o.style.marginTop = '0'; o.style.marginBottom = '0';
    }
    o.style.paddingRight = '2.5rem';
    const nut = document.createElement('button');
    nut.type = 'button';
    nut.tabIndex = -1;                    // không chen vào thứ tự phím Tab giữa các ô
    nut.style.cssText = 'position:absolute;right:.5rem;top:50%;transform:translateY(-50%);display:flex;align-items:center;justify-content:center;' +
      'width:28px;height:28px;padding:0;border:0;background:transparent;color:#64748b;cursor:pointer;border-radius:6px';
    nut.addEventListener('mouseenter', () => { nut.style.color = '#0f766e'; });
    nut.addEventListener('mouseleave', () => { nut.style.color = '#64748b'; });
    nut.addEventListener('mousedown', e => e.preventDefault());   // giữ con trỏ trong ô mật khẩu
    nut.addEventListener('click', () => {
      const s = o.selectionStart, e = o.selectionEnd;
      o.type = o.type === 'password' ? 'text' : 'password';
      capNhat(o, nut);
      o.focus();
      try { if (s !== null) o.setSelectionRange(s, e); } catch (_) { }
    });
    capNhat(o, nut);
    khung.appendChild(nut);
    // Gửi form thì ẩn lại (tránh để lộ mật khẩu trên màn hình sau khi đăng nhập)
    const f = o.form;
    if (f && !f.dataset.ltMat) {
      f.dataset.ltMat = '1';
      f.addEventListener('submit', () => {
        f.querySelectorAll('input[data-lt-mat]').forEach(x => {
          if (x.type === 'text') { x.type = 'password'; const b = x.parentNode.querySelector('button'); if (b) capNhat(x, b); }
        });
      }, true);
    }
  }

  function quet(goc) { (goc || document).querySelectorAll('input[type="password"]:not([data-lt-mat])').forEach(gan); }

  function batDau() {
    quet();
    new MutationObserver(ds => {
      for (const d of ds) for (const n of d.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches && n.matches('input[type="password"]')) gan(n); else if (n.querySelectorAll) quet(n);
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', batDau); else batDau();
})();
