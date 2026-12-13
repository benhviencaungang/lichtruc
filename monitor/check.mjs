import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import nodemailer from 'nodemailer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTIFACTS_DIR = path.join(__dirname, 'artifacts');

const CONFIG = {
  baseUrl: ensureTrailingSlash(process.env.BASE_URL || 'https://benhviencaungang.github.io/lichtruc/'),
  supabaseUrl: (process.env.SUPABASE_URL || 'https://api.benhviencaungang.com').replace(/\/+$/, ''),
  testUsername: (process.env.TEST_USERNAME || '').trim(),
  testPassword: process.env.TEST_PASSWORD || '',
  smtpHost: (process.env.SMTP_HOST || 'smtp.gmail.com').trim(),
  smtpPort: Number(process.env.SMTP_PORT || 465),
  smtpUser: (process.env.SMTP_USER || '').trim(),
  smtpPass: process.env.SMTP_PASS || '',
  mailTo: (process.env.MAIL_TO || 'tranquochuy.c@gmail.com').trim(),
  dryRun: String(process.env.DRY_RUN || '').toLowerCase() === 'true',
  githubRunUrl:
    process.env.GITHUB_SERVER_URL && process.env.GITHUB_REPOSITORY && process.env.GITHUB_RUN_ID
      ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
      : '',
};

const SUBPAGES = [
  { path: 'index.html', name: 'Trang chủ (Sau đăng nhập)', waitMs: 2500 },
  { path: 'chamcong.html', name: 'Bảng Chấm Công', waitMs: 2500 },
  { path: 'congtruc.html', name: 'Phiếu Bồi Dưỡng Trực Khoa', waitMs: 2500 },
  { path: 'chinhsua.html', name: 'Phiếu Yêu Cầu Hỗ Trợ', waitMs: 2000 },
  { path: 'dieukhien.html', name: 'AI Trợ Lý Dữ Liệu', waitMs: 2000 },
  { path: 'QuanLyNV.html', name: 'Quản lý Nhân viên', waitMs: 2500 },
  { path: 'TinhLuong.html', name: 'Tính Lương', waitMs: 2500 },
];

function ensureTrailingSlash(url) {
  return url.endsWith('/') ? url : `${url}/`;
}

function formatVnDate(date = new Date()) {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function formatVnDateTime(date = new Date()) {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'medium',
    hour12: false,
  }).format(date);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeFilePart(str) {
  return String(str).replace(/[^a-zA-Z0-9_-]+/g, '_');
}

async function checkSupabaseApi(supabaseUrl) {
  const start = Date.now();
  const target = `${supabaseUrl}/auth/v1/health`;
  try {
    const res = await fetch(target, { signal: AbortSignal.timeout(10000) });
    const ms = Date.now() - start;
    const body = await res.text().catch(() => '');
    const ok = res.status >= 200 && res.status < 500;
    return {
      name: 'Supabase API',
      target,
      status: ok ? 'PASS' : 'FAIL',
      httpStatus: res.status,
      durationMs: ms,
      note: ok
        ? res.status === 401
          ? 'Máy chủ Supabase đang hoạt động (HTTP 401 - cổng bảo vệ phản hồi)'
          : `Kết nối bình thường (${body.slice(0, 80) || 'OK'})`
        : `HTTP ${res.status}: ${body.slice(0, 120)}`,
    };
  } catch (err) {
    return {
      name: 'Supabase API',
      target,
      status: 'FAIL',
      httpStatus: 0,
      durationMs: Date.now() - start,
      note: `Không kết nối được: ${err.message}`,
    };
  }
}

function createCollector(page, baseUrl, supabaseUrl) {
  const baseOrigin = new URL(baseUrl).origin;
  const supabaseOrigin = new URL(supabaseUrl).origin;

  const state = {
    pageErrors: [],
    consoleErrors: [],
    networkFailures: [],
    httpErrors: [],
  };

  page.on('pageerror', (err) => {
    state.pageErrors.push(err?.stack || err?.message || String(err));
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Bỏ qua thông báo lỗi resource chung đã được bắt chi tiết ở listener response
      if (!text.startsWith('Failed to load resource:')) {
        state.consoleErrors.push(text);
      }
    }
  });

  page.on('requestfailed', (req) => {
    const errText = req.failure()?.errorText || 'FAILED';
    if (errText === 'net::ERR_ABORTED') return;
    state.networkFailures.push({
      url: req.url(),
      method: req.method(),
      type: req.resourceType(),
      reason: errText,
      isInternal: req.url().startsWith(baseOrigin) || req.url().startsWith(supabaseOrigin),
    });
  });

  page.on('response', (res) => {
    const status = res.status();
    if (status < 400) return;
    const url = res.url();
    if (url.endsWith('/favicon.ico') && status === 404) return;
    state.httpErrors.push({
      url,
      status,
      type: res.request().resourceType(),
      isInternal: url.startsWith(baseOrigin) || url.startsWith(supabaseOrigin),
    });
  });

  return {
    reset() {
      state.pageErrors = [];
      state.consoleErrors = [];
      state.networkFailures = [];
      state.httpErrors = [];
    },
    snapshot() {
      return {
        pageErrors: [...state.pageErrors],
        consoleErrors: [...state.consoleErrors],
        networkFailures: [...state.networkFailures],
        httpErrors: [...state.httpErrors],
      };
    },
  };
}

async function saveScreenshot(page, name) {
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
  const filePath = path.join(ARTIFACTS_DIR, `${sanitizeFilePart(name)}.png`);
  await page.screenshot({ path: filePath, fullPage: true }).catch(() => {});
  return filePath;
}

async function navigateAndWait(page, url, waitMs = 2000) {
  const start = Date.now();
  try {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    if (waitMs > 0) await page.waitForTimeout(waitMs);
    return {
      httpStatus: response ? response.status() : 0,
      durationMs: Date.now() - start,
      finalUrl: page.url(),
      navError: '',
    };
  } catch (err) {
    return {
      httpStatus: 0,
      durationMs: Date.now() - start,
      finalUrl: page.url() || url,
      navError: err?.message || String(err),
    };
  }
}

function classifyPageResult({ name, path: pagePath, nav, errs, extraNote = '', forceStatus = null }) {
  const internalHttpErrs = errs.httpErrors.filter((e) => e.isInternal);
  const externalHttpErrs = errs.httpErrors.filter((e) => !e.isInternal);
  const internalNetFails = errs.networkFailures.filter((e) => e.isInternal);
  const externalNetFails = errs.networkFailures.filter((e) => !e.isInternal);

  const hasCritical =
    forceStatus === 'FAIL' ||
    Boolean(nav.navError) ||
    nav.httpStatus >= 400 ||
    nav.httpStatus === 0 ||
    errs.pageErrors.length > 0 ||
    internalHttpErrs.length > 0 ||
    internalNetFails.length > 0;

  const hasWarning =
    forceStatus === 'WARN' ||
    errs.consoleErrors.length > 0 ||
    externalHttpErrs.length > 0 ||
    externalNetFails.length > 0;

  const status = hasCritical ? 'FAIL' : hasWarning ? 'WARN' : 'PASS';
  const combinedNote = nav.navError ? `Lỗi điều hướng: ${nav.navError}${extraNote ? ` | ${extraNote}` : ''}` : extraNote;
  return {
    name,
    path: pagePath,
    status,
    httpStatus: nav.httpStatus,
    durationMs: nav.durationMs,
    finalUrl: nav.finalUrl,
    pageErrors: errs.pageErrors,
    consoleErrors: errs.consoleErrors,
    httpErrors: errs.httpErrors,
    networkFailures: errs.networkFailures,
    note: combinedNote,
    screenshot: null,
  };
}

async function checkPublicAndAuthGuard(browser, collectorRef) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  const collector = createCollector(page, CONFIG.baseUrl, CONFIG.supabaseUrl);
  collectorRef.current = collector;

  const results = [];

  // 1. Trang chủ công khai (chưa đăng nhập)
  collector.reset();
  let nav = await navigateAndWait(page, CONFIG.baseUrl, 2000);
  const loginCheck = await page.evaluate(() => {
    const loginScreen = document.getElementById('login-screen');
    const username = document.getElementById('username');
    const password = document.getElementById('password');
    const btnLogin = document.getElementById('btn-login');
    return {
      hasLoginScreen: Boolean(loginScreen && !loginScreen.classList.contains('hidden')),
      hasInputs: Boolean(username && password && btnLogin),
      hasSupabase: typeof window._supabase !== 'undefined' && window._supabase !== null,
      title: document.title,
    };
  });

  let landingNote = `Title: ${loginCheck.title}`;
  let landingForce = null;
  if (!loginCheck.hasLoginScreen || !loginCheck.hasInputs) {
    landingForce = 'FAIL';
    landingNote += ' | Không thấy form đăng nhập (#login-screen / #username / #password)';
  } else if (!loginCheck.hasSupabase) {
    landingForce = 'FAIL';
    landingNote += ' | Không khởi tạo được _supabase client';
  } else {
    landingNote += ' | Form đăng nhập & Supabase client sẵn sàng';
  }

  const landingRes = classifyPageResult({
    name: 'Trang chủ (Chưa đăng nhập)',
    path: 'index.html',
    nav,
    errs: collector.snapshot(),
    extraNote: landingNote,
    forceStatus: landingForce,
  });
  if (landingRes.status === 'FAIL') {
    landingRes.screenshot = await saveScreenshot(page, 'landing_fail');
  }
  results.push(landingRes);

  // 2. Kiểm tra bảo vệ trang con khi chưa đăng nhập
  collector.reset();
  nav = await navigateAndWait(page, `${CONFIG.baseUrl}chamcong.html`, 2000);
  const guardCheck = await page.evaluate(() => {
    const loginScreen = document.getElementById('login-screen');
    return Boolean(loginScreen && !loginScreen.classList.contains('hidden'));
  }).catch(() => false);
  const redirectedToLogin = nav.finalUrl.includes('index.html') || nav.finalUrl === CONFIG.baseUrl;
  const guardProtected = redirectedToLogin || guardCheck;
  const guardRes = classifyPageResult({
    name: 'Bảo vệ Auth (Truy cập chamcong.html khi chưa đăng nhập)',
    path: 'chamcong.html (guest)',
    nav,
    errs: collector.snapshot(),
    extraNote: guardProtected
      ? (redirectedToLogin ? 'Chuyển hướng về trang đăng nhập đúng thiết kế' : 'Hiển thị màn hình yêu cầu đăng nhập đúng thiết kế')
      : `Không thấy chặn truy cập khi chưa đăng nhập (URL hiện tại: ${nav.finalUrl})`,
    forceStatus: guardProtected ? null : 'WARN',
  });
  if (guardRes.status === 'FAIL') {
    guardRes.screenshot = await saveScreenshot(page, 'auth_guard_fail');
  }
  results.push(guardRes);

  await context.close();
  return results;
}

async function checkAuthenticatedFlows(browser) {
  const results = [];
  if (!CONFIG.testUsername || !CONFIG.testPassword) {
    results.push({
      name: 'Đăng nhập & Kiểm tra trang con',
      path: 'ALL_SUBPAGES',
      status: 'WARN',
      httpStatus: 0,
      durationMs: 0,
      finalUrl: CONFIG.baseUrl,
      pageErrors: [],
      consoleErrors: [],
      httpErrors: [],
      networkFailures: [],
      note: 'Chưa cấu hình GitHub Secrets TEST_USERNAME / TEST_PASSWORD nên bỏ qua bước kiểm tra sau đăng nhập.',
      screenshot: null,
    });
    return { results, userInfo: null };
  }

  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  const collector = createCollector(page, CONFIG.baseUrl, CONFIG.supabaseUrl);

  // Bước đăng nhập tại index.html
  collector.reset();
  const loginNav = await navigateAndWait(page, CONFIG.baseUrl, 1500);
  await page.fill('#username', CONFIG.testUsername);
  await page.fill('#password', CONFIG.testPassword);

  const loginStart = Date.now();
  await page.click('#btn-login');

  let loginOk = false;
  let loginFailReason = '';
  try {
    await page.waitForFunction(
      () => {
        const main = document.getElementById('main-content');
        return main && !main.classList.contains('hidden');
      },
      { timeout: 15000 }
    );
    loginOk = true;
  } catch {
    loginFailReason = await page.evaluate(() => {
      const toasts = Array.from(document.querySelectorAll('#toast-container > div, .toast, [role="alert"]'));
      return toasts.map((el) => el.textContent.trim()).filter(Boolean).join(' | ');
    });
  }

  await page.waitForTimeout(2000);
  const userInfo = await page.evaluate(() => ({
    fullname: document.getElementById('user-fullname')?.textContent?.trim() || '',
    role: document.getElementById('user-role')?.textContent?.trim() || '',
  }));

  const loginRes = classifyPageResult({
    name: 'Đăng nhập hệ thống',
    path: 'index.html (login)',
    nav: { ...loginNav, durationMs: Date.now() - loginStart },
    errs: collector.snapshot(),
    extraNote: loginOk
      ? `Đăng nhập thành công (${userInfo.fullname || CONFIG.testUsername} - ${userInfo.role || 'N/A'})`
      : `Đăng nhập thất bại${loginFailReason ? `: ${loginFailReason}` : ' (hết thời gian chờ #main-content)'}`,
    forceStatus: loginOk ? null : 'FAIL',
  });
  if (loginRes.status === 'FAIL') {
    loginRes.screenshot = await saveScreenshot(page, 'login_fail');
    results.push(loginRes);
    await context.close();
    return { results, userInfo };
  }
  results.push(loginRes);

  // Kiểm tra lần lượt từng trang con
  for (const sub of SUBPAGES) {
    collector.reset();
    const targetUrl = `${CONFIG.baseUrl}${sub.path}`;
    const nav = await navigateAndWait(page, targetUrl, sub.waitMs);

    const domState = await page.evaluate(() => {
      const bodyText = (document.body?.innerText || '').trim();
      const loginScreen = document.getElementById('login-screen');
      const isLoginVisible = Boolean(loginScreen && !loginScreen.classList.contains('hidden'));
      const noAccess =
        bodyText.includes('Không có quyền truy cập') ||
        bodyText.includes('Bạn chưa đăng nhập');
      return {
        isLoginVisible,
        noAccess,
        textLen: bodyText.length,
        title: document.title,
      };
    });

    let forceStatus = null;
    let note = `Title: ${domState.title}`;

    if (domState.isLoginVisible || (!sub.path.startsWith('index') && nav.finalUrl.includes('index.html'))) {
      forceStatus = 'FAIL';
      note += ' | Bị mất phiên đăng nhập / chuyển về trang login';
    } else if (domState.noAccess) {
      forceStatus = 'WARN';
      note += ' | Tài khoản test không có quyền vào mục này (hiển thị thông báo phân quyền)';
    } else if (domState.textLen < 30) {
      forceStatus = 'FAIL';
      note += ' | Nội dung trang trống bất thường';
    } else {
      note += ' | Tải trang & hiển thị giao diện bình thường';
    }

    const res = classifyPageResult({
      name: sub.name,
      path: sub.path,
      nav,
      errs: collector.snapshot(),
      extraNote: note,
      forceStatus,
    });
    if (res.status === 'FAIL') {
      res.screenshot = await saveScreenshot(page, `sub_${sub.path}`);
    }
    results.push(res);
  }

  await context.close();
  return { results, userInfo };
}

function summarizeReport(apiResult, pageResults, userInfo, startedAt) {
  const all = [apiResult, ...pageResults];
  const counts = {
    total: all.length,
    pass: all.filter((r) => r.status === 'PASS').length,
    warn: all.filter((r) => r.status === 'WARN').length,
    fail: all.filter((r) => r.status === 'FAIL').length,
  };
  const overall = counts.fail > 0 ? 'FAIL' : counts.warn > 0 ? 'WARN' : 'PASS';
  return {
    overall,
    counts,
    startedAtVn: formatVnDateTime(startedAt),
    dateVn: formatVnDate(startedAt),
    baseUrl: CONFIG.baseUrl,
    supabaseUrl: CONFIG.supabaseUrl,
    userInfo,
    githubRunUrl: CONFIG.githubRunUrl,
    items: all,
  };
}

function statusBadgeHtml(status) {
  const map = {
    PASS: { bg: '#dcfce7', fg: '#166534', label: 'OK' },
    WARN: { bg: '#fef9c3', fg: '#854d0e', label: 'CẢNH BÁO' },
    FAIL: { bg: '#fee2e2', fg: '#991b1b', label: 'LỖI' },
  };
  const s = map[status] || map.WARN;
  return `<span style="display:inline-block;padding:2px 8px;border-radius:12px;font-weight:600;font-size:12px;background:${s.bg};color:${s.fg};">${s.label}</span>`;
}

function formatItemErrorsHtml(item) {
  const lines = [];
  for (const e of item.pageErrors || []) lines.push(`[JS Exception] ${e}`);
  for (const e of item.consoleErrors || []) lines.push(`[Console Error] ${e}`);
  for (const e of item.httpErrors || []) lines.push(`[HTTP ${e.status}] (${e.type}) ${e.url}`);
  for (const e of item.networkFailures || []) lines.push(`[Network Fail: ${e.reason}] ${e.method} ${e.url}`);
  if (lines.length === 0) return '<span style="color:#64748b;">Không có</span>';
  return `<ul style="margin:0;padding-left:16px;color:#991b1b;font-size:12px;">${lines
    .slice(0, 10)
    .map((l) => `<li>${escapeHtml(l)}</li>`)
    .join('')}${lines.length > 10 ? `<li>... và ${lines.length - 10} lỗi khác</li>` : ''}</ul>`;
}

function buildHtmlReport(summary) {
  const bannerColor =
    summary.overall === 'PASS' ? '#0d9488' : summary.overall === 'WARN' ? '#d97706' : '#dc2626';
  const bannerTitle =
    summary.overall === 'PASS'
      ? 'HỆ THỐNG HOẠT ĐỘNG BÌNH THƯỜNG'
      : summary.overall === 'WARN'
        ? 'HOẠT ĐỘNG CÓ CẢNH BÁO'
        : 'PHÁT HIỆN LỖI CẦN KIỂM TRA';

  const rows = summary.items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;vertical-align:top;">
          <strong>${escapeHtml(item.name)}</strong><br>
          <span style="color:#64748b;font-size:12px;">${escapeHtml(item.path || item.target || '')}</span>
        </td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;text-align:center;vertical-align:top;">
          ${statusBadgeHtml(item.status)}
        </td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;text-align:center;vertical-align:top;font-size:13px;">
          ${item.httpStatus || '-'}<br>
          <span style="color:#64748b;font-size:11px;">${item.durationMs ?? 0} ms</span>
        </td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;vertical-align:top;font-size:13px;">
          ${escapeHtml(item.note || '')}
        </td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;vertical-align:top;">
          ${formatItemErrorsHtml(item)}
        </td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="vi">
<body style="font-family:Arial,Helvetica,sans-serif;color:#1e293b;background:#f8fafc;margin:0;padding:16px;">
  <div style="max-width:900px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
    <div style="background:${bannerColor};color:#ffffff;padding:16px 20px;">
      <h2 style="margin:0;font-size:18px;">Báo cáo kiểm tra tự động Lịch Trực — ${escapeHtml(summary.dateVn)}</h2>
      <p style="margin:6px 0 0 0;font-size:13px;opacity:0.95;">${bannerTitle}</p>
    </div>
    <div style="padding:18px 20px;">
      <p style="margin:0 0 8px 0;font-size:14px;"><strong>Thời gian chạy:</strong> ${escapeHtml(summary.startedAtVn)} (Asia/Ho_Chi_Minh)</p>
      <p style="margin:0 0 8px 0;font-size:14px;"><strong>URL kiểm tra:</strong> <a href="${escapeHtml(summary.baseUrl)}">${escapeHtml(summary.baseUrl)}</a></p>
      <p style="margin:0 0 8px 0;font-size:14px;"><strong>Kết quả tổng hợp:</strong> ${summary.counts.pass}/${summary.counts.total} OK | ${summary.counts.warn} Cảnh báo | ${summary.counts.fail} Lỗi</p>
      ${
        summary.userInfo?.fullname
          ? `<p style="margin:0 0 8px 0;font-size:14px;"><strong>Tài khoản test:</strong> ${escapeHtml(summary.userInfo.fullname)} (${escapeHtml(summary.userInfo.role)})</p>`
          : ''
      }
      ${
        summary.githubRunUrl
          ? `<p style="margin:0 0 14px 0;font-size:14px;"><strong>Log &amp; Ảnh chụp lỗi trên GitHub Actions:</strong> <a href="${escapeHtml(summary.githubRunUrl)}">Xem chi tiết lần chạy</a></p>`
          : ''
      }
      <table style="width:100%;border-collapse:collapse;margin-top:12px;">
        <thead>
          <tr style="background:#f1f5f9;text-align:left;font-size:13px;">
            <th style="padding:8px 10px;border:1px solid #e2e8f0;">Hạng mục / Trang</th>
            <th style="padding:8px 10px;border:1px solid #e2e8f0;text-align:center;">Trạng thái</th>
            <th style="padding:8px 10px;border:1px solid #e2e8f0;text-align:center;">HTTP / Tải</th>
            <th style="padding:8px 10px;border:1px solid #e2e8f0;">Ghi chú</th>
            <th style="padding:8px 10px;border:1px solid #e2e8f0;">Chi tiết lỗi</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>`;
}

function buildTextReport(summary) {
  const lines = [
    `BAO CAO KIEM TRA TU DONG LICH TRUC (${summary.startedAtVn})`,
    `URL: ${summary.baseUrl}`,
    `Tong hop: ${summary.counts.pass}/${summary.counts.total} OK | ${summary.counts.warn} Canh bao | ${summary.counts.fail} Loi`,
    summary.githubRunUrl ? `GitHub Run: ${summary.githubRunUrl}` : '',
    '',
  ];
  for (const item of summary.items) {
    lines.push(`[${item.status}] ${item.name} (${item.httpStatus || '-'}, ${item.durationMs ?? 0}ms) -> ${item.note}`);
    for (const e of item.pageErrors || []) lines.push(`   - JS: ${e}`);
    for (const e of item.consoleErrors || []) lines.push(`   - Console: ${e}`);
    for (const e of item.httpErrors || []) lines.push(`   - HTTP ${e.status}: ${e.url}`);
    for (const e of item.networkFailures || []) lines.push(`   - Net ${e.reason}: ${e.url}`);
  }
  return lines.filter((l) => l !== undefined).join('\n');
}

async function sendEmailReport(summary, html, text) {
  const prefix =
    summary.overall === 'PASS' ? '[OK]' : summary.overall === 'WARN' ? '[CẢNH BÁO]' : '[LỖI]';
  const subject = `${prefix} Kiểm tra Lịch Trực (${summary.dateVn}) - ${summary.counts.pass}/${summary.counts.total} OK, ${summary.counts.fail} lỗi`;

  if (CONFIG.dryRun) {
    console.log(`[DRY_RUN] Bỏ qua gửi email. Subject dự kiến: ${subject}`);
    return;
  }

  if (!CONFIG.smtpUser || !CONFIG.smtpPass) {
    throw new Error(
      'Thiếu SMTP_USER hoặc SMTP_PASS trong biến môi trường / GitHub Secrets nên không thể gửi email.'
    );
  }

  const attachments = summary.items
    .filter((i) => i.screenshot && fs.existsSync(i.screenshot))
    .slice(0, 5)
    .map((i) => ({
      filename: path.basename(i.screenshot),
      path: i.screenshot,
    }));

  const transporter = nodemailer.createTransport({
    host: CONFIG.smtpHost,
    port: CONFIG.smtpPort,
    secure: CONFIG.smtpPort === 465,
    auth: {
      user: CONFIG.smtpUser,
      pass: CONFIG.smtpPass,
    },
  });

  const info = await transporter.sendMail({
    from: `"Lịch Trực Monitor" <${CONFIG.smtpUser}>`,
    to: CONFIG.mailTo,
    subject,
    text,
    html,
    attachments,
  });

  console.log(`Đã gửi email báo cáo tới ${CONFIG.mailTo} (messageId=${info.messageId})`);
}

async function main() {
  const startedAt = new Date();
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });

  console.log(`Bắt đầu kiểm tra: ${CONFIG.baseUrl} lúc ${formatVnDateTime(startedAt)}`);
  const apiResult = await checkSupabaseApi(CONFIG.supabaseUrl);

  const browser = await chromium.launch({
    headless: true,
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
      : {}),
  });
  let pageResults = [];
  let userInfo = null;
  try {
    const collectorRef = { current: null };
    const publicResults = await checkPublicAndAuthGuard(browser, collectorRef);
    const authOutcome = await checkAuthenticatedFlows(browser);
    pageResults = [...publicResults, ...authOutcome.results];
    userInfo = authOutcome.userInfo;
  } finally {
    await browser.close();
  }

  const summary = summarizeReport(apiResult, pageResults, userInfo, startedAt);
  const html = buildHtmlReport(summary);
  const text = buildTextReport(summary);

  fs.writeFileSync(path.join(ARTIFACTS_DIR, 'report.json'), JSON.stringify(summary, null, 2), 'utf8');
  fs.writeFileSync(path.join(ARTIFACTS_DIR, 'report.html'), html, 'utf8');
  console.log('\n' + text + '\n');

  await sendEmailReport(summary, html, text);

  if (summary.counts.fail > 0) {
    console.error(`Phát hiện ${summary.counts.fail} mục FAIL.`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Lỗi khi chạy health check:', err);
  process.exit(1);
});
