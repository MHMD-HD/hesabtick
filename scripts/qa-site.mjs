import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const ARTIFACTS_DIR = path.join(ROOT, 'qa-artifacts');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

// 1. Auto-discover every index.html in the repo (works automatically when new pages are added)
function discoverRoutes(dir = ROOT, rel = '') {
  const routes = [];
  const skip = new Set(['.git', '.github', 'node_modules', 'scripts', 'qa-artifacts']);
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    const nextRel = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      routes.push(...discoverRoutes(full, nextRel));
    } else if (ent.name === 'index.html') {
      routes.push(rel ? `/${rel}/` : '/');
    }
  }
  return routes.sort();
}

// 2. Built-in zero-dependency static server
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(ROOT, urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

async function saveShot(page, tag) {
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
  const safe = tag.replace(/[^a-z0-9_-]/gi, '_');
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, `${safe}.png`), fullPage: false }).catch(() => {});
}

// 3. Audit all pages across Desktop & Mobile viewports
async function auditViewport(browser, routes, label, viewport) {
  const context = await browser.newContext({ viewport, locale: 'fa-IR' });
  const page = await context.newPage();
  const failures = [];

  for (const route of routes) {
    const errs = [];
    const onPageError = (e) => errs.push(`JS exception: ${e.message}`);
    const onConsole = (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        if (!/cdn\.jsdelivr|clarity\.ms|google-analytics/i.test(txt)) errs.push(`Console error: ${txt}`);
      }
    };
    const onResponse = (res) => {
      const u = res.url();
      if (u.startsWith(BASE_URL) && res.status() >= 400 && !u.includes('/assets/vendor/')) {
        errs.push(`Broken local asset (${res.status()}): ${u.replace(BASE_URL, '')}`);
      }
    };

    page.on('pageerror', onPageError);
    page.on('console', onConsole);
    page.on('response', onResponse);

    try {
      const resp = await page.goto(BASE_URL + route, { waitUntil: 'networkidle', timeout: 25000 });
      if (!resp || resp.status() !== 200) {
        errs.push(`HTTP status ${resp ? resp.status() : 'none'}`);
      }
      await page.waitForTimeout(150);

      const domCheck = await page.evaluate((rt) => {
        const issues = [];
        if (!document.title || !document.title.trim()) issues.push('Missing <title>');
        const isEmbedWidget = /^\/embed\/.+/.test(rt);
        if (!isEmbedWidget && !document.querySelector('link[rel="canonical"]')) {
          issues.push('Missing rel=canonical');
        }
        document.querySelectorAll('script[type="application/ld+json"]').forEach((s, i) => {
          try { JSON.parse(s.textContent || ''); } catch { issues.push(`Invalid JSON-LD #${i + 1}`); }
        });
        const overflow = document.documentElement.scrollWidth - window.innerWidth;
        if (overflow > 2) issues.push(`Horizontal overflow: +${Math.round(overflow)}px`);

        const imgs = Array.from(document.querySelectorAll('img')).filter((im) => im.offsetParent !== null);
        for (const im of imgs) {
          if (!im.complete || im.naturalWidth === 0) {
            issues.push(`Broken image: ${im.getAttribute('src') || 'inline'}`);
          }
        }
        return issues;
      }, route);

      errs.push(...domCheck);
    } catch (e) {
      errs.push(`Navigation failed: ${e.message}`);
    } finally {
      page.off('pageerror', onPageError);
      page.off('console', onConsole);
      page.off('response', onResponse);
    }

    if (errs.length) {
      await saveShot(page, `${label}${route}`);
      failures.push({ scope: `${label} ${route}`, errors: errs });
    }
  }

  await context.close();
  return failures;
}

// 4. Interactive Smoke Tests on the 4 Flagship Tools
async function runSmokeTests(browser) {
  const failures = [];
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'fa-IR' });
  const page = await context.newPage();

  const runCase = async (name, fn) => {
    const errs = [];
    const onErr = (e) => errs.push(`JS exception: ${e.message}`);
    page.on('pageerror', onErr);
    try {
      await fn();
    } catch (e) {
      errs.push(e.message);
    } finally {
      page.off('pageerror', onErr);
    }
    if (errs.length) {
      await saveShot(page, `smoke_${name}`);
      failures.push({ scope: `Smoke: ${name}`, errors: errs });
    }
  };

  await runCase('health_egfr', async () => {
    await page.goto(`${BASE_URL}/health/`, { waitUntil: 'networkidle' });
    await page.selectOption('#labSex', 'male');
    await page.fill('#labAge', '32');
    await page.fill('#entIn-fbs', '110');
    await page.fill('#entIn-cr', '1.0');
    await page.evaluate(() => submitLabReport());
    const report = await page.locator('#reportExecutiveBox').innerText();
    if (!report.includes('eGFR')) throw new Error('eGFR did not render in health report');
  });

  await runCase('resume_6_templates', async () => {
    await page.goto(`${BASE_URL}/resume/`, { waitUntil: 'networkidle' });
    for (const tpl of ['modern', 'classic', 'minimal', 'ats', 'timeline', 'academic']) {
      await page.click(`[data-tpl="${tpl}"]`);
      const text = await page.locator('#cvSheet').innerText();
      if (text.trim().length < 20) throw new Error(`Resume template "${tpl}" rendered empty`);
    }
    const bar = await page.locator('#atsHealthBar').innerText();
    if (!bar.includes('ATS')) throw new Error('ATS health bar missing');
  });

  await runCase('kar_salary', async () => {
    await page.goto(`${BASE_URL}/kar/`, { waitUntil: 'networkidle' });
    await page.fill('#slBase30', '20000000');
    await page.waitForTimeout(200);
    const out = await page.locator('#slNetOut').innerText();
    if (!out || out.includes('---')) throw new Error(`Unexpected salary output: ${out}`);
  });

  await runCase('gold_invoice', async () => {
    await page.goto(`${BASE_URL}/gold/`, { waitUntil: 'networkidle' });
    await page.fill('#buyPrice18', '8000000');
    await page.fill('#buyWeight', '3.5');
    await page.waitForTimeout(200);
    const out = await page.locator('#buyTotalOut').innerText();
    if (!out.includes('تومان')) throw new Error(`Unexpected gold output: ${out}`);
  });

  await context.close();
  return failures;
}

async function main() {
  const routes = discoverRoutes();
  console.log(`Discovered ${routes.length} routes.`);
  const server = await startServer();
  const browser = await chromium.launch({ headless: true });

  let allFailures = [];
  try {
    const desktopFails = await auditViewport(browser, routes, 'desktop', { width: 1366, height: 900 });
    const mobileFails = await auditViewport(browser, routes, 'mobile', { width: 390, height: 844 });
    const smokeFails = await runSmokeTests(browser);
    allFailures = [...desktopFails, ...mobileFails, ...smokeFails];
  } finally {
    await browser.close();
    server.close();
  }

  const lines = [
    `## HesabTick Automated QA Report`,
    `- **Pages checked:** ${routes.length} pages × 2 viewports (Desktop 1366px + Mobile 390px) + 4 interactive smoke tests`,
    `- **Result:** ${allFailures.length === 0 ? '✅ ALL PASSED (Zero Errors)' : `❌ ${allFailures.length} issue(s) found`}`,
    ''
  ];

  if (allFailures.length > 0) {
    lines.push('| Scope | Errors |', '|---|---|');
    for (const f of allFailures) {
      lines.push(`| \`${f.scope}\` | ${f.errors.join('<br>')} |`);
    }
  }

  const summary = lines.join('\n');
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n', 'utf8');
  }
  process.exit(allFailures.length === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

