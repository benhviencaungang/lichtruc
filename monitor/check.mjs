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
  slowPageMs: Number(process.env.SLOW_PAGE_MS || 10000),
  slowApiMs: Number(process.env.SLOW_API_MS || 3000),
  githubRunUrl:
    process.env.GITHUB_SERVER_URL && process.env.GITHUB_REPOSITORY && process.env.GITHUB_RUN_ID
      ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
      : '',
};

const CORE_TABLES = [
  { table: 'KhoaPhong', requireNonEmpty: true },
  { table: 'NhanVien', requireNonEmpty: true },
  { table: 'LichTruc', requireNonEmpty: false },
  { table: 'ChiTietLichTruc', requireNonEmpty: false },
  { table: 'ThongBao', requireNonEmpty: false },
  { table: 'profiles', requireNonEmpty: false },
];

const SUBPAGES = [
  { path: 'index.html', name: 'Trang chủ (Sau đăng nhập)', waitMs: 2500 },
  { path: 'chamcong.html', name: 'Bảng Chấm Công', waitMs: 3000, tbodyId: 'report-tbody', loadingId: 'loading-screen' },
  { path: 'congtruc.html', name: 'Phiếu Bồi Dưỡng Trực Khoa', waitMs: 3000, tbodyId: 'report-tbody', loadingId: 'loading-screen' },
  { path: 'chinhsua.html', name: 'Phiếu Yêu Cầu Hỗ Trợ', waitMs: 2500, tbodyId: 'ticket-table-body' },
  { path: 'dieukhien.html', name: 'AI Trợ Lý Dữ Liệu', waitMs: 2500 },
  { path: 'QuanLyNV.html', name: 'Quản lý Nhân viên', waitMs: 3000, tbodyId: 'hsnv-tbody', searchInputId: 'hsnv-f-q' },
  { path: 'TinhLuong.html', name: 'Tính Lương', waitMs: 3000, tbodyId: 'luong-tbody', checkInfinity: true },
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
    const status = !ok ? 'FAIL' : ms > CONFIG.slowApiMs ? 'WARN' : 'PASS';
    const baseMsg = ok
      ? res.status === 401
        ? 'Máy chủ Supabase đang hoạt động (HTTP 401 - cổng bảo vệ phản hồi)'
        : `Kết nối bình thường (${body.slice(0, 80) || 'OK'})`
      : `HTTP ${res.status}: ${body.slice(0, 120)}`;
    return {
      name: 'Supabase API',
      target,
      status,
      httpStatus: res.status,
      durationMs: ms,
      note: ms > CONFIG.slowApiMs ? `${baseMsg} | Phản hồi chậm (${ms} ms)` : baseMsg,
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

async function inspectDomQuality(page, opts = {}) {
  return page.evaluate(({ tbodyId, loadingId, checkInfinity, checkOverflow }) => {
    const visibleText = (document.body?.innerText || '').trim();
    const brokenImages = Array.from(document.querySelectorAll('img'))
      .filter((img) => img.offsetParent !== null && (!img.complete || img.naturalWidth === 0))
      .map((img) => img.getAttribute('src') || img.getAttribute('alt') || 'img');

    const leakedTokens = [];
    if (/\bNaN\b/.test(visibleText)) leakedTokens.push('NaN');
    if (/\bundefined\b/.test(visibleText)) leakedTokens.push('undefined');
    if (/\[object Object\]/.test(visibleText)) leakedTokens.push('[object Object]');
    if (/\b(TypeError|ReferenceError|SyntaxError):/.test(visibleText)) leakedTokens.push('JS Error Text');
    if (checkInfinity && /\bInfinity\b/.test(visibleText)) leakedTokens.push('Infinity');

    let stuckLoading = false;
    if (loadingId) {
      const loadingEl = document.getElementById(loadingId);
      if (loadingEl && !loadingEl.classList.contains('hidden') && loadingEl.offsetParent !== null) {
        stuckLoading = true;
      }
    }

    let rowCount = null;
    if (tbodyId) {
      const tbody = document.getElementById(tbodyId);
      rowCount = tbody ? tbody.querySelectorAll('tr').length : -1;
    }

    const overflowPx = checkOverflow
      ? Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
      : 0;

    return {
      title: document.title,
      textLen: visibleText.length,
      brokenImages,
      leakedTokens,
      stuckLoading,
      rowCount,
      overflowPx,
    };
  }, opts).catch(() => ({
    title: '',
    textLen: 0,
    brokenImages: [],
    leakedTokens: [],
    stuckLoading: false,
    rowCount: null,
    overflowPx: 0,
  }));
}

function classifyPageResult({ name, path: pagePath, nav, errs, extraNote = '', forceStatus = null }) {
  const internalHttpErrs = errs.httpErrors.filter((e) => e.isInternal);
  const externalHttpErrs = errs.httpErrors.filter((e) => !e.isInternal);
  const internalNetFails = errs.networkFailures.filter((e) => e.isInternal);
  const externalNetFails = errs.networkFailures.filter((e) => !e.isInternal);

  const isSlow = nav.durationMs > CONFIG.slowPageMs;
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
    isSlow ||
    errs.consoleErrors.length > 0 ||
    externalHttpErrs.length > 0 ||
    externalNetFails.length > 0;

  const status = hasCritical ? 'FAIL' : hasWarning ? 'WARN' : 'PASS';
  const slowNote = isSlow ? ` | Tải chậm (${nav.durationMs} ms)` : '';
  const combinedNote = nav.navError
    ? `Lỗi điều hướng: ${nav.navError}${extraNote ? ` | ${extraNote}` : ''}`
    : `${extraNote}${slowNote}`;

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

async function checkPublicAndResponsive(browser) {
  const results = [];

  // 1. Desktop - Trang chủ chưa đăng nhập
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  const collector = createCollector(page, CONFIG.baseUrl, CONFIG.supabaseUrl);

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
      hasTailwind: Boolean(document.querySelector('script[src*="tailwindcss"]')),
      hasLucide: typeof window.lucide !== 'undefined',
      isHttps: window.location.protocol === 'https:',
    };
  }).catch(() => ({}));
  const dom = await inspectDomQuality(page);

  let landingNote = `Title: ${dom.title}`;
  let landingForce = null;
  if (!loginCheck.hasLoginScreen || !loginCheck.hasInputs) {
    landingForce = 'FAIL';
    landingNote += ' | Không thấy form đăng nhập (#login-screen / #username / #password)';
  } else if (!loginCheck.hasSupabase) {
    landingForce = 'FAIL';
    landingNote += ' | Không khởi tạo được _supabase client';
  } else if (dom.brokenImages.length > 0) {
    landingForce = 'WARN';
    landingNote += ` | Ảnh lỗi: ${dom.brokenImages.join(', ')}`;
  } else if (dom.leakedTokens.length > 0) {
    landingForce = 'FAIL';
    landingNote += ` | Hiển thị chuỗi lỗi trên UI: ${dom.leakedTokens.join(', ')}`;
  } else {
    landingNote += ` | Form đăng nhập, Supabase, Lucide${loginCheck.isHttps ? ', HTTPS' : ''} sẵn sàng`;
  }

  const landingRes = classifyPageResult({
    name: 'Trang chủ Desktop (Chưa đăng nhập)',
    path: 'index.html',
    nav,
    errs: collector.snapshot(),
    extraNote: landingNote,
    forceStatus: landingForce,
  });
  if (landingRes.status === 'FAIL') landingRes.screenshot = await saveScreenshot(page, 'landing_desktop_fail');
  results.push(landingRes);

  // 2. Auth Guard trên chamcong.html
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
      ? redirectedToLogin
        ? 'Chuyển hướng về trang đăng nhập đúng thiết kế'
        : 'Hiển thị màn hình yêu cầu đăng nhập đúng thiết kế'
      : `Không thấy chặn truy cập khi chưa đăng nhập (URL: ${nav.finalUrl})`,
    forceStatus: guardProtected ? null : 'WARN',
  });
  if (guardRes.status === 'FAIL') guardRes.screenshot = await saveScreenshot(page, 'auth_guard_fail');
  results.push(guardRes);
  await context.close();

  // 3. Mobile Responsive (390x844)
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobileCtx.newPage();
  const mobileCollector = createCollector(mobilePage, CONFIG.baseUrl, CONFIG.supabaseUrl);
  mobileCollector.reset();
  const mobileNav = await navigateAndWait(mobilePage, CONFIG.baseUrl, 2000);
  const mobileDom = await inspectDomQuality(mobilePage, { checkOverflow: true });
  const mobileForce = mobileDom.overflowPx > 16 ? 'WARN' : null;
  const mobileNote =
    mobileDom.overflowPx > 16
      ? `Tràn chiều ngang mobile ${mobileDom.overflowPx}px`
      : 'Hiển thị mobile (390x844) cân đối, không tràn ngang';
  const mobileRes = classifyPageResult({
    name: 'Giao diện Mobile (390x844)',
    path: 'index.html (mobile)',
    nav: mobileNav,
    errs: mobileCollector.snapshot(),
    extraNote: mobileNote,
    forceStatus: mobileForce,
  });
  if (mobileRes.status === 'FAIL') mobileRes.screenshot = await saveScreenshot(mobilePage, 'mobile_fail');
  results.push(mobileRes);
  await mobileCtx.close();

  return results;
}

async function checkSupabaseTablesReadOnly(page) {
  const start = Date.now();
  const tableResults = await page.evaluate(async (tables) => {
    if (!window._supabase) return { error: 'Thiếu _supabase client', rows: [] };
    const rows = [];
    for (const item of tables) {
      const t0 = performance.now();
      try {
        const { count, error } = await window._supabase
          .from(item.table)
          .select('*', { count: 'exact', head: true });
        rows.push({
          table: item.table,
          requireNonEmpty: item.requireNonEmpty,
          count: count ?? 0,
          error: error ? error.message : '',
          ms: Math.round(performance.now() - t0),
        });
      } catch (e) {
        rows.push({
          table: item.table,
          requireNonEmpty: item.requireNonEmpty,
          count: 0,
          error: e?.message || String(e),
          ms: Math.round(performance.now() - t0),
        });
      }
    }
    return { error: '', rows };
  }, CORE_TABLES);

  const durationMs = Date.now() - start;
  if (tableResults.error) {
    return {
      name: 'Kiểm tra dữ liệu các bảng Supabase (Chỉ đọc)',
      path: 'Supabase Tables',
      status: 'FAIL',
      httpStatus: 0,
      durationMs,
      pageErrors: [],
      consoleErrors: [],
      httpErrors: [],
      networkFailures: [],
      note: tableResults.error,
      screenshot: null,
    };
  }

  const failedTables = tableResults.rows.filter((r) => r.error || (r.requireNonEmpty && r.count === 0));
  const summaryParts = tableResults.rows.map(
    (r) => `${r.table}: ${r.error ? `LỖI (${r.error})` : `${r.count} dòng`}`
  );
  return {
    name: 'Dữ liệu & Quyền đọc bảng Supabase (6 bảng lõi)',
    path: 'Supabase SELECT',
    status: failedTables.length > 0 ? 'FAIL' : durationMs > CONFIG.slowApiMs * 2 ? 'WARN' : 'PASS',
    httpStatus: failedTables.length > 0 ? 500 : 200,
    durationMs,
    pageErrors: [],
    consoleErrors: [],
    httpErrors: [],
    networkFailures: [],
    note: summaryParts.join(' | '),
    screenshot: null,
  };
}

async function checkIndexViews(page, collector) {
  const buttons = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('#sidebar button[onclick*="switchView("]'));
    const seen = new Set();
    const out = [];
    for (const b of btns) {
      if (b.offsetParent === null) continue;
      const onclick = b.getAttribute('onclick') || '';
      const m = onclick.match(/switchView\(['"]([^'"]+)['"]\)/);
      if (!m || seen.has(m[1])) continue;
      seen.add(m[1]);
      out.push({ viewId: m[1], label: b.innerText.trim().replace(/\s+/g, ' ') });
    }
    return out;
  });

  if (buttons.length === 0) {
    return [
      {
        name: 'Kiểm tra các tab trong Sidebar',
        path: 'index.html#views',
        status: 'WARN',
        httpStatus: 200,
        durationMs: 0,
        pageErrors: [],
        consoleErrors: [],
        httpErrors: [],
        networkFailures: [],
        note: 'Không tìm thấy nút switchView hiển thị trong sidebar',
        screenshot: null,
      },
    ];
  }

  const results = [];
  for (const btn of buttons) {
    collector.reset();
    const t0 = Date.now();
    await page.evaluate((viewId) => {
      if (typeof window.switchView === 'function') window.switchView(viewId);
    }, btn.viewId);
    await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(1000);

    const viewCheck = await page.evaluate((viewId) => {
      const el = document.getElementById(viewId);
      const visible = Boolean(el && !el.classList.contains('hidden'));
      const canvases = el ? Array.from(el.querySelectorAll('canvas')) : [];
      const badCanvases = canvases.filter((c) => c.offsetParent !== null && (c.width === 0 || c.height === 0)).length;
      const text = (el?.innerText || '').trim();
      const leaked = [];
      if (/\bNaN\b/.test(text)) leaked.push('NaN');
      if (/\bundefined\b/.test(text)) leaked.push('undefined');
      if (/\[object Object\]/.test(text)) leaked.push('[object Object]');
      return { visible, textLen: text.length, canvasCount: canvases.length, badCanvases, leaked };
    }, btn.viewId);

    let forceStatus = null;
    let note = `Tab ${btn.viewId}`;
    if (!viewCheck.visible) {
      forceStatus = 'FAIL';
      note += ' | Không mở được khung nội dung';
    } else if (viewCheck.leaked.length > 0) {
      forceStatus = 'FAIL';
      note += ` | Lỗi hiển thị chuỗi: ${viewCheck.leaked.join(', ')}`;
    } else if (viewCheck.badCanvases > 0) {
      forceStatus = 'WARN';
      note += ` | ${viewCheck.badCanvases} biểu đồ chưa vẽ kích thước`;
    } else {
      note += ` | Hiển thị tốt${viewCheck.canvasCount > 0 ? ` (${viewCheck.canvasCount} biểu đồ)` : ''}`;
    }

    const res = classifyPageResult({
      name: `Tab Menu: ${btn.label || btn.viewId}`,
      path: `index.html#${btn.viewId}`,
      nav: { httpStatus: 200, durationMs: Date.now() - t0, finalUrl: page.url(), navError: '' },
      errs: collector.snapshot(),
      extraNote: note,
      forceStatus,
    });
    if (res.status === 'FAIL') res.screenshot = await saveScreenshot(page, `view_${btn.viewId}`);
    results.push(res);
  }
  return results;
}

async function checkAuthenticatedFlows(browser) {
  const results = [];
  if (!CONFIG.testUsername || !CONFIG.testPassword) {
    results.push({
      name: 'Đăng nhập & Kiểm tra chuyên sâu sau đăng nhập',
      path: 'ALL_SUBPAGES',
      status: 'WARN',
      httpStatus: 0,
      durationMs: 0,
      finalUrl: CONFIG.baseUrl,
      pageErrors: [],
      consoleErrors: [],
      httpErrors: [],
      networkFailures: [],
      note: 'Chưa cấu hình GitHub Secrets TEST_USERNAME / TEST_PASSWORD nên bỏ qua kiểm tra dữ liệu, tab menu và 7 trang con.',
      screenshot: null,
    });
    return { results, userInfo: null };
  }

  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  const collector = createCollector(page, CONFIG.baseUrl, CONFIG.supabaseUrl);

  // 1. Đăng nhập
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
    }).catch(() => '');
  }

  await page.waitForTimeout(2000);
  const userInfo = await page.evaluate(() => ({
    fullname: document.getElementById('user-fullname')?.textContent?.trim() || '',
    role: document.getElementById('user-role')?.textContent?.trim() || '',
  })).catch(() => ({ fullname: '', role: '' }));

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

  // 2. Kiểm tra đọc dữ liệu các bảng Supabase lõi
  results.push(await checkSupabaseTablesReadOnly(page));

  // 3. Kiểm tra toàn bộ tab menu trong index.html
  const viewResults = await checkIndexViews(page, collector);
  results.push(...viewResults);

  // 4. Kiểm tra chuyên sâu từng trang con
  for (const sub of SUBPAGES) {
    collector.reset();
    const targetUrl = `${CONFIG.baseUrl}${sub.path}`;
    const nav = await navigateAndWait(page, targetUrl, sub.waitMs);

    const domState = await inspectDomQuality(page, {
      tbodyId: sub.tbodyId,
      loadingId: sub.loadingId,
      checkInfinity: Boolean(sub.checkInfinity),
    });

    const authChecks = await page.evaluate(() => {
      const bodyText = (document.body?.innerText || '').trim();
      const loginScreen = document.getElementById('login-screen');
      return {
        isLoginVisible: Boolean(loginScreen && !loginScreen.classList.contains('hidden')),
        noAccess:
          bodyText.includes('Không có quyền truy cập') ||
          bodyText.includes('Bạn chưa đăng nhập'),
      };
    }).catch(() => ({ isLoginVisible: false, noAccess: false }));

    let extraActionNote = '';
    let searchWorked = true;
    if (sub.searchInputId && !authChecks.noAccess && !authChecks.isLoginVisible) {
      try {
        const searchEl = page.locator(`#${sub.searchInputId}`);
        if ((await searchEl.count()) > 0 && (await searchEl.isVisible())) {
          await searchEl.fill('Nguyen');
          await page.waitForTimeout(400);
          const filteredRows = await page.locator(`#${sub.tbodyId} tr`).count();
          await searchEl.fill('');
          await page.waitForTimeout(400);
          extraActionNote = ` | Tìm kiếm thử 'Nguyen': ${filteredRows} dòng`;
        }
      } catch {
        searchWorked = false;
      }
    }

    let forceStatus = null;
    let note = `Title: ${domState.title}`;

    if (authChecks.isLoginVisible || (!sub.path.startsWith('index') && nav.finalUrl.includes('index.html'))) {
      forceStatus = 'FAIL';
      note += ' | Bị mất phiên đăng nhập / chuyển về trang login';
    } else if (authChecks.noAccess) {
      forceStatus = 'WARN';
      note += ' | Tài khoản test không có quyền vào mục này (hiển thị thông báo phân quyền)';
    } else if (domState.stuckLoading) {
      forceStatus = 'FAIL';
      note += ' | Trang bị treo ở màn hình đang tải (#loading-screen)';
    } else if (domState.leakedTokens.length > 0) {
      forceStatus = 'FAIL';
      note += ` | Lỗi dữ liệu trên giao diện: ${domState.leakedTokens.join(', ')}`;
    } else if (domState.textLen < 30) {
      forceStatus = 'FAIL';
      note += ' | Nội dung trang trống bất thường';
    } else if (!searchWorked) {
      forceStatus = 'WARN';
      note += ' | Không kiểm tra được ô tìm kiếm';
    } else if (domState.brokenImages.length > 0) {
      forceStatus = 'WARN';
      note += ` | Ảnh lỗi: ${domState.brokenImages.join(', ')}`;
    } else {
      const rowInfo = domState.rowCount !== null && domState.rowCount >= 0 ? ` | Bảng dữ liệu: ${domState.rowCount} dòng` : '';
      note += ` | Tải & render sạch${rowInfo}${extraActionNote}`;
    }

    const res = classifyPageResult({
      name: sub.name,
      path: sub.path,
      nav,
      errs: collector.snapshot(),
      extraNote: note,
      forceStatus,
    });
    if (res.status === 'FAIL') res.screenshot = await saveScreenshot(page, `sub_${sub.path}`);
    results.push(res);
  }

  // 5. Kiểm tra luồng Đăng xuất (quay về index.html và bấm logout)
  collector.reset();
  const logoutNav = await navigateAndWait(page, `${CONFIG.baseUrl}index.html`, 1500);
  const logoutStart = Date.now();
  let logoutOk = false;
  try {
    await page.evaluate(async () => {
      if (typeof window.logout === 'function') await window.logout();
      else if (window._supabase?.auth) await window._supabase.auth.signOut();
    });
    await page.waitForTimeout(1500);
    const afterLogout = await page.evaluate(() => ({
      hasCurrentUser: Boolean(localStorage.getItem('currentUser')),
      loginVisible: Boolean(
        document.getElementById('login-screen') &&
          !document.getElementById('login-screen').classList.contains('hidden')
      ),
    }));
    logoutOk = !afterLogout.hasCurrentUser && afterLogout.loginVisible;
  } catch {
    logoutOk = false;
  }
  results.push(
    classifyPageResult({
      name: 'Đăng xuất & Dọn phiên (Logout)',
      path: 'index.html (logout)',
      nav: { ...logoutNav, durationMs: Date.now() - logoutStart },
      errs: collector.snapshot(),
      extraNote: logoutOk
        ? 'Đăng xuất sạch localStorage.currentUser và quay về màn hình login'
        : 'Chưa xác nhận được trạng thái quay về màn hình login sau đăng xuất',
      forceStatus: logoutOk ? null : 'WARN',
    })
  );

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
      ? 'HỆ THỐNG HOẠT ĐỘNG BÌNH THƯỜNG (KIỂM TRA CHUYÊN SÂU)'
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
  <div style="max-width:960px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
    <div style="background:${bannerColor};color:#ffffff;padding:16px 20px;">
      <h2 style="margin:0;font-size:18px;">Báo cáo kiểm tra chuyên sâu Lịch Trực — ${escapeHtml(summary.dateVn)}</h2>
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
    `BAO CAO KIEM TRA CHUYEN SAU LICH TRUC (${summary.startedAtVn})`,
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
  const subject = `${prefix} Kiểm tra chuyên sâu Lịch Trực (${summary.dateVn}) - ${summary.counts.pass}/${summary.counts.total} OK, ${summary.counts.fail} lỗi`;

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

  console.log(`Bắt đầu kiểm tra chuyên sâu: ${CONFIG.baseUrl} lúc ${formatVnDateTime(startedAt)}`);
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
    const publicResults = await checkPublicAndResponsive(browser);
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
