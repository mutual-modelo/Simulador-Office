/**
 * AMMER — Agente Silencioso Multi-PC para Sidecreer Pagos (v1.3.0)
 *
 * Corre oculto en segundo plano en una o varias PCs de la oficina (IP Argentina).
 * - Envía heartbeat y consulta cola de trabajos cada 10 s (HTTPS saliente, sin abrir puertos).
 * - El servidor garantiza exclusión mutua (lease 120 s): solo 1 PC opera a la vez.
 * - Si esta PC se apaga, otra PC encendida toma las sincronizaciones automáticamente.
 * - Soporta Oracle APEX Universal Theme (tablas estándar, Sticky Header t-fht y Interactive Grid a-GV).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '1.3.2';
const POLL_MS = 10000;
const PORTAL_URL = 'https://pagos.sidecreer.com.ar/ords/r/inth1150/sidecreerpagos/login';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CONFIG_PATH = process.env.AMMER_AGENT_CONFIG || path.join(__dirname, 'config.json');
const LOG_PATH = path.join(__dirname, 'agent.log');
const DEBUG_SHOT_PATH = path.join(__dirname, 'last_debug.png');

const NEXT_BTN_SELECTOR = [
  'button[title*="Siguiente"]',
  'a[title*="Siguiente"]',
  'button[aria-label*="Siguiente"]',
  'a[aria-label*="Siguiente"]',
  'button[title*="Next"]',
  'a[title*="Next"]',
  'button[aria-label*="Next"]',
  'a[aria-label*="Next"]',
  'li.a-IRR-pagination-item--next button',
  'li.a-IRR-pagination-item--next a',
  '.a-GV-pageButton--next',
  'a.t-Report-paginationLink--next',
  'button.a-IRR-button--pagination[title*="Siguiente"]',
  'button.a-IRR-button--pagination[title*="Next"]',
  'button:has-text(">")',
].join(', ');

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try {
    if (fs.existsSync(LOG_PATH) && fs.statSync(LOG_PATH).size > 2 * 1024 * 1024) {
      fs.writeFileSync(LOG_PATH, '');
    }
    fs.appendFileSync(LOG_PATH, line, 'utf8');
  } catch (_) {}
  if (process.stdout.isTTY) process.stdout.write(line);
}

function cargarConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`No se encontró ${CONFIG_PATH}. Ejecutá INSTALAR_AGENTE.bat primero.`);
  }
  const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  if (!cfg.api_base || !cfg.agent_token) {
    throw new Error('config.json incompleto: requiere api_base y agent_token.');
  }
  cfg.api_base = String(cfg.api_base).replace(/\/+$/, '');
  return cfg;
}

async function apiPost(cfg, route, body) {
  const resp = await fetch(`${cfg.api_base}${route}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Sidecreer-Agent-Token': cfg.agent_token,
    },
    body: JSON.stringify(body || {}),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(data.detail || `HTTP ${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  return data;
}

async function extraerTablasEnFrames(page, tipoObjetivo) {
  const frames = page.frames();
  for (const frame of frames) {
    try {
      const res = await frame.evaluate((tipo) => {
        const norm = (s) =>
          String(s || '')
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ');

        const coincideTipo = (headers) => {
          const joined = norm(headers.join(' | '));
          if (!joined) return false;
          if (tipo === 'operaciones') {
            if (joined.includes('transaccion') && joined.includes('resultado')) return true;
            if ((joined.includes('transaccion') || joined.includes('autorizacion') || joined.includes('tarjeta')) && (joined.includes('importe') || joined.includes('resultado'))) {
              return true;
            }
            return false;
          }
          if (tipo === 'links') {
            if (joined.includes('referencia') && (joined.includes('fecha de venc') || joined.includes('e-mail') || joined.includes('email'))) return true;
            if (joined.includes('link') && (joined.includes('referencia') || joined.includes('producto') || joined.includes('venc'))) return true;
            return false;
          }
          return false;
        };

        const extraerDePar = (hdrTable, bodyTable) => {
          if (!hdrTable || !bodyTable) return [];
          let ths = Array.from(hdrTable.querySelectorAll('thead th'));
          if (!ths.length) {
            const firstRow = hdrTable.querySelector('tr');
            if (firstRow) ths = Array.from(firstRow.querySelectorAll('th'));
          }
          const headers = ths.map((th) => String(th.textContent || '').trim()).filter((h, idx, arr) => h !== '' || arr.length > 1);
          if (!headers.length || !coincideTipo(headers)) return [];

          const bodyRows = Array.from(bodyTable.querySelectorAll('tbody tr'));
          const rows = [];
          for (const tr of bodyRows) {
            // Saltar fila de encabezado si está dentro de tbody (Oracle APEX IRR)
            if (tr.querySelector('th') && !tr.querySelector('td')) continue;
            const tds = Array.from(tr.querySelectorAll('td'));
            if (!tds.length) continue;
            const obj = {};
            headers.forEach((h, i) => {
              const key = h || `col_${i + 1}`;
              const td = tds[i];
              if (!td) return;
              const a = td.querySelector('a[href]');
              const btnUrl = td.querySelector('[data-link-url]');
              if (/link/i.test(key) && (a || btnUrl)) {
                obj[key] = (a && a.href) || (btnUrl && btnUrl.getAttribute('data-link-url')) || String(td.textContent || '').trim();
              } else {
                obj[key] = String(td.textContent || '').trim();
              }
            });
            if (Object.values(obj).some((v) => String(v || '').trim() !== '')) rows.push(obj);
          }
          return rows;
        };

        // 1) Tablas divididas Oracle APEX Sticky Header (.t-fht-wrapper)
        for (const wrap of Array.from(document.querySelectorAll('.t-fht-wrapper'))) {
          const hdr = wrap.querySelector('.t-fht-thead table');
          const bdy = wrap.querySelector('.t-fht-tbody table');
          const rows = extraerDePar(hdr, bdy);
          if (rows.length) return rows;
        }

        // 2) Tablas divididas Oracle APEX Interactive Grid (.a-GV)
        for (const gv of Array.from(document.querySelectorAll('.a-GV'))) {
          const hdr = gv.querySelector('.a-GV-hdr table');
          const bdy = gv.querySelector('.a-GV-bdy table');
          const rows = extraerDePar(hdr, bdy);
          if (rows.length) return rows;
        }

        // 3) Tablas estándar (incluye APEX IRR sin sticky header y Classic Reports)
        for (const tbl of Array.from(document.querySelectorAll('table'))) {
          const rows = extraerDePar(tbl, tbl);
          if (rows.length) return rows;
        }

        return [];
      }, tipoObjetivo);
      if (Array.isArray(res) && res.length) return res;
    } catch (_) {}
  }
  return [];
}

async function diagnosticarPagina(page) {
  const info = {
    url: page.url(),
    title: await page.title().catch(() => ''),
    frames: page.frames().length,
    tables: [],
    menus: [],
  };
  for (const fr of page.frames()) {
    try {
      const fInfo = await fr.evaluate(() => {
        const hdrs = Array.from(document.querySelectorAll('table'))
          .map((t) => Array.from(t.querySelectorAll('th')).map((th) => String(th.textContent || '').trim()).filter(Boolean).slice(0, 8))
          .filter((arr) => arr.length > 0);
        const clicks = Array.from(document.querySelectorAll('a, button, .t-Card-title, .a-TreeView-label'))
          .map((el) => String(el.textContent || '').trim().replace(/\s+/g, ' '))
          .filter((t) => t.length >= 3 && t.length <= 45)
          .slice(0, 15);
        return { hdrs, clicks };
      });
      if (fInfo.hdrs.length) info.tables.push(...fInfo.hdrs.slice(0, 3));
      if (fInfo.clicks.length) info.menus.push(...fInfo.clicks.slice(0, 8));
    } catch (_) {}
  }
  info.menus = Array.from(new Set(info.menus)).slice(0, 12);
  return info;
}

async function intentarMaximizarFilasPorPagina(page) {
  for (const fr of page.frames()) {
    try {
      const changed = await fr.evaluate(() => {
        const selects = Array.from(document.querySelectorAll('select[id*="row"], select[name*="row"], select.a-IRR-selectList'));
        for (const sel of selects) {
          const opts = Array.from(sel.options || []);
          let bestVal = null;
          let bestNum = 0;
          for (const o of opts) {
            const txt = String(o.textContent || o.value || '').trim().toLowerCase();
            if (txt === 'all' || txt === 'todos' || txt === 'todas') {
              bestVal = o.value;
              bestNum = 999999;
              break;
            }
            const n = parseInt(txt.replace(/\D/g, ''), 10);
            if (Number.isFinite(n) && n > bestNum) {
              bestNum = n;
              bestVal = o.value;
            }
          }
          if (bestVal && sel.value !== bestVal && bestNum >= 50) {
            sel.value = bestVal;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          }
        }
        return false;
      });
      if (changed) {
        await page.waitForTimeout(1800);
        return true;
      }
    } catch (_) {}
  }
  return false;
}

async function esperarTablaEnFrames(page, tipoObjetivo, timeoutMs = 12000) {
  const fin = Date.now() + timeoutMs;
  while (Date.now() < fin) {
    const filas = await extraerTablasEnFrames(page, tipoObjetivo);
    if (filas.length) return filas;
    await page.waitForTimeout(500);
  }
  return [];
}

async function clickearMenuPorTexto(page, regexTextos, timeoutMs = 8000) {
  const intentarEnFrames = async () => {
    for (const fr of page.frames()) {
      for (const rx of regexTextos) {
        const candidates = [
          fr.locator('a, button, .t-Card, .t-Card-wrap, .a-TreeView-label, [role="treeitem"], [role="menuitem"], [role="button"], li').filter({ hasText: rx }),
          fr.getByText(rx),
        ];
        for (const loc of candidates) {
          const count = await loc.count().catch(() => 0);
          for (let i = 0; i < Math.min(count, 6); i++) {
            const item = loc.nth(i);
            if (await item.isVisible().catch(() => false)) {
              await item.click({ timeout: 5000 }).catch(() => {});
              return true;
            }
          }
        }
      }
    }
    return false;
  };

  const fin = Date.now() + timeoutMs;
  let intentoNav = false;
  while (Date.now() < fin) {
    if (await intentarEnFrames()) return true;
    if (!intentoNav) {
      intentoNav = true;
      const navBtn = page.locator('#t_Button_navControl, button.t-Button--headerTree, button[aria-label*="Menu"], button[title*="Menu"]').first();
      if ((await navBtn.count().catch(() => 0)) && (await navBtn.isVisible().catch(() => false))) {
        await navBtn.click().catch(() => {});
        await page.waitForTimeout(700);
        if (await intentarEnFrames()) return true;
      }
    }
    await page.waitForTimeout(500);
  }
  return false;
}

async function esperarHomeRenderizado(page, timeoutMs = 15000) {
  await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
  await page.waitForLoadState('load', { timeout: 10000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  const fin = Date.now() + timeoutMs;
  while (Date.now() < fin) {
    const listo = await page
      .evaluate(() => {
        const txt = (document.body && document.body.innerText ? document.body.innerText : '').trim();
        const clicks = document.querySelectorAll('a, button, .t-Card, .a-TreeView-label').length;
        return txt.length > 30 && clicks > 0;
      })
      .catch(() => false);
    if (listo) return true;
    await page.waitForTimeout(500);
  }
  return false;
}

async function extraerTodasLasPaginas(page, tipoObjetivo, maxPaginas, deadlineMs) {
  await intentarMaximizarFilasPorPagina(page);
  const acum = [];
  const vistas = new Set();
  let ultimaFirma = '';

  for (let pag = 0; pag < maxPaginas; pag++) {
    if (Date.now() > deadlineMs) {
      log(`Límite de tiempo preventivo alcanzado en ${tipoObjetivo} (pág ${pag + 1}, ${acum.length} filas).`);
      break;
    }
    const filas = await extraerTablasEnFrames(page, tipoObjetivo);
    const firmaActual = filas.length ? JSON.stringify(filas[0]) + '|' + filas.length : '';
    let nuevas = 0;
    for (const f of filas) {
      const k = JSON.stringify(f);
      if (!vistas.has(k)) {
        vistas.add(k);
        acum.push(f);
        nuevas += 1;
      }
    }
    if (!nuevas && pag > 0) break;
    ultimaFirma = firmaActual;

    let avanzo = false;
    for (const fr of page.frames()) {
      const nextBtn = fr.locator(NEXT_BTN_SELECTOR).first();
      if ((await nextBtn.count()) && (await nextBtn.isVisible().catch(() => false)) && (await nextBtn.isEnabled().catch(() => false))) {
        const disabledAttr = await nextBtn.getAttribute('disabled').catch(() => null);
        const ariaDisabled = await nextBtn.getAttribute('aria-disabled').catch(() => null);
        if (disabledAttr !== null || ariaDisabled === 'true') continue;

        await nextBtn.click().catch(() => {});
        for (let w = 0; w < 10; w++) {
          await page.waitForTimeout(400);
          const check = await extraerTablasEnFrames(page, tipoObjetivo);
          const firmaNueva = check.length ? JSON.stringify(check[0]) + '|' + check.length : '';
          if (firmaNueva && firmaNueva !== ultimaFirma) break;
        }
        avanzo = true;
        break;
      }
    }
    if (!avanzo) break;
  }
  return acum;
}

async function hacerLoginApex(page, cfg) {
  await page.waitForSelector('input[type="password"]', { state: 'visible', timeout: 20000 }).catch(() => {});
  const passInp = page.locator('input[type="password"]:visible').first();
  if (!(await passInp.count())) {
    return;
  }

  // Buscar campo usuario priorizando el mismo <form> que el input password
  const formScope = passInp.locator('xpath=ancestor::form[1]');
  const hasForm = (await formScope.count().catch(() => 0)) > 0;
  const scope = hasForm ? formScope : page;

  const userSelectors = [
    'input[id*="USERNAME" i]:visible',
    'input[name*="USERNAME" i]:visible',
    'input[id*="USUARIO" i]:visible',
    'input[placeholder*="usuario" i]:visible',
    'input[type="text"]:visible',
    'input[type="email"]:visible',
    'input:not([type]):visible',
  ];
  let userInp = null;
  for (const sel of userSelectors) {
    const loc = scope.locator(sel).first();
    if (await loc.count().catch(() => 0)) {
      userInp = loc;
      break;
    }
  }
  if (!userInp) {
    throw new Error('No se encontró el campo de usuario visible en el login de Sidecreer Pagos.');
  }

  const userMeta = await userInp.evaluate((el) => el.id || el.name || el.placeholder || 'text').catch(() => 'text');
  const passMeta = await passInp.evaluate((el) => el.id || el.name || 'password').catch(() => 'password');
  await userInp.click().catch(() => {});
  await userInp.fill('');
  await userInp.fill(cfg.sidecreer_user);
  await passInp.click().catch(() => {});
  await passInp.fill('');
  await passInp.fill(cfg.sidecreer_password);
  log(`Login APEX: campos completados (user=${userMeta}, pass=${passMeta})`);

  // Buscar botón de login dentro del mismo form/contenedor primero
  const loginBtnSelectors = [
    '.t-Login-buttons button:visible',
    'button:visible:has-text("Ingresar")',
    'button:visible:has-text("Iniciar")',
    'button:visible:has-text("Acceder")',
    'button:visible:has-text("Entrar")',
    'button:visible:has-text("Aceptar")',
    'button:visible:has-text("Login")',
    'button:visible:has-text("Sign In")',
    'button.t-Button--hot:visible',
    'button[type="submit"]:visible',
    'input[type="submit"]:visible',
    'a.t-Button--hot:visible',
  ];
  let clickedLabel = '';
  for (const sel of loginBtnSelectors) {
    const btn = scope.locator(sel).first();
    if (await btn.count().catch(() => 0)) {
      clickedLabel = ((await btn.textContent().catch(() => '')) || sel).trim();
      await btn.click().catch(() => {});
      break;
    }
  }
  if (!clickedLabel) {
    clickedLabel = 'Enter';
    await passInp.press('Enter').catch(() => {});
  }
  log(`Login APEX: enviado con "${clickedLabel}"`);

  // Esperar hasta 6s; si no salió del login, reintentar con Enter
  let salio = false;
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(500);
    if ((await page.locator('input[type="password"]:visible').count().catch(() => 0)) === 0) {
      salio = true;
      break;
    }
  }
  if (!salio && clickedLabel !== 'Enter') {
    await passInp.press('Enter').catch(() => {});
    for (let i = 0; i < 14; i++) {
      await page.waitForTimeout(500);
      if ((await page.locator('input[type="password"]:visible').count().catch(() => 0)) === 0) {
        salio = true;
        break;
      }
    }
  }

  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1000);

  const sigueEnLogin = (await page.locator('input[type="password"]:visible').count().catch(() => 0)) > 0;
  if (sigueEnLogin) {
    await page.screenshot({ path: DEBUG_SHOT_PATH, fullPage: true }).catch(() => {});
    // Leer SOLO contenedores de error de APEX (evitar falsos positivos por texto estático del login)
    const alertTxt = await page
      .evaluate(() => {
        const sels = [
          '.a-Notification--error',
          '.t-Alert--danger',
          '.u-Notification--error',
          '#APEX_ERROR_MESSAGE',
          '.t-Form-error',
          '[role="alert"]',
        ];
        const parts = [];
        for (const s of sels) {
          for (const el of Array.from(document.querySelectorAll(s))) {
            const t = String(el.textContent || '').replace(/\s+/g, ' ').trim();
            if (t) parts.push(t);
          }
        }
        return Array.from(new Set(parts)).join(' | ').slice(0, 260);
      })
      .catch(() => '');

    const esErrorCred =
      Boolean(alertTxt) &&
      /incorrect|inv[aá]lid|bloquead|err[oó]ne|no\s+v[aá]lid|authentication\s+failed|credenciales\s+inv/i.test(alertTxt);

    const err = new Error(
      alertTxt
        ? `Sidecreer Pagos respondió en login: "${alertTxt}" (btn=${clickedLabel})`
        : `No se pudo salir del login de Sidecreer Pagos (URL=${page.url()}, user=${userMeta}, btn=${clickedLabel}). Ver last_debug.png.`
    );
    if (esErrorCred) err.esAuth = true;
    throw err;
  }
}

async function sincronizarPortalReal(cfg, tipoJob) {
  if (!cfg.sidecreer_user || !cfg.sidecreer_password) {
    const err = new Error('Faltan usuario/clave de Sidecreer Pagos en config.json local.');
    err.esAuth = true;
    throw err;
  }

  const { chromium } = await import('playwright-core');
  let browser = null;
  try {
    try {
      browser = await chromium.launch({ channel: 'chrome', headless: true });
    } catch (_) {
      try {
        browser = await chromium.launch({ channel: 'msedge', headless: true });
      } catch (__) {
        browser = await chromium.launch({ headless: true });
      }
    }
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      locale: 'es-AR',
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(25000);

    await page.goto(PORTAL_URL, { waitUntil: 'networkidle' });

    const bodyText = await page.textContent('body').catch(() => '');
    if (/zona no autorizada/i.test(bodyText || '')) {
      throw new Error('Sidecreer Pagos respondió Zona no autorizada desde esta conexión.');
    }

    await hacerLoginApex(page, cfg);
    await esperarHomeRenderizado(page, 15000);
    const homeUrl = page.url();
    log(`Login OK y Home renderizado -> ${homeUrl}`);

    let operaciones = [];
    let links = [];
    const deadlineMs = Date.now() + 100000;

    // 1) Mis Operaciones (todas las páginas disponibles, hasta 150)
    if (tipoJob === 'SYNC_TODO' || tipoJob === 'AUTO_SYNC' || tipoJob === 'SYNC_OPERACIONES') {
      let yaVisible = await extraerTablasEnFrames(page, 'operaciones');
      if (!yaVisible.length) {
        const abrio = await clickearMenuPorTexto(page, [/mis\s+operaciones/i, /^operaciones$/i], 8000);
        log(`Click Mis Operaciones: ${abrio ? 'OK' : 'NO ENCONTRADO'} -> ${page.url()}`);
        if (abrio) {
          await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
          await esperarTablaEnFrames(page, 'operaciones', 14000);
        }
      }
      operaciones = await extraerTodasLasPaginas(page, 'operaciones', 150, deadlineMs);
      log(`Mis Operaciones extraídas: ${operaciones.length}`);
      if (operaciones.length === 0) {
        const diagOps = await diagnosticarPagina(page);
        log(`DIAGNÓSTICO 0 OPS: ${JSON.stringify(diagOps)}`);
        await page.screenshot({ path: DEBUG_SHOT_PATH, fullPage: true }).catch(() => {});
      }

      // Cerrar modal APEX si está abierto
      const btnCerrar = page.locator('button.ui-dialog-titlebar-close:visible, button:visible:has-text("Cerrar")').first();
      if (await btnCerrar.count().catch(() => 0)) {
        await btnCerrar.click().catch(() => {});
        await page.waitForTimeout(700);
      }
    }

    // 2) Links Enviados (todas las páginas disponibles, hasta 50)
    if (tipoJob === 'SYNC_TODO' || tipoJob === 'AUTO_SYNC' || tipoJob === 'SYNC_LINKS') {
      let yaVisible = await extraerTablasEnFrames(page, 'links');
      if (!yaVisible.length) {
        let abrio = await clickearMenuPorTexto(page, [/links?\s+enviados?/i, /ver\s+links?/i], 5000);
        if (!abrio && page.url() !== homeUrl) {
          await page.goto(homeUrl, { waitUntil: 'networkidle' }).catch(() => {});
          await esperarHomeRenderizado(page, 10000);
          abrio = await clickearMenuPorTexto(page, [/links?\s+enviados?/i, /ver\s+links?/i], 6000);
        }
        log(`Click Links Enviados: ${abrio ? 'OK' : 'NO ENCONTRADO'} -> ${page.url()}`);
        if (abrio) {
          await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
          await esperarTablaEnFrames(page, 'links', 14000);
        }
      }
      links = await extraerTodasLasPaginas(page, 'links', 50, deadlineMs);
      log(`Links Enviados extraídos: ${links.length}`);
    }

    if (operaciones.length === 0 && links.length === 0) {
      await page.screenshot({ path: DEBUG_SHOT_PATH, fullPage: true }).catch(() => {});
      const diag = await diagnosticarPagina(page);
      log(`DIAGNÓSTICO 0 FILAS: ${JSON.stringify(diag)}`);
      return {
        operaciones,
        links,
        mensaje: `0 ops y 0 links en ${os.hostname()} (URL: ${diag.url} · menús: ${diag.menus.slice(0, 5).join(', ') || 'ninguno'}). Ver agent.log / last_debug.png.`,
      };
    }

    return {
      operaciones,
      links,
      mensaje: `Sincronización headless OK (${operaciones.length} ops, ${links.length} links) desde ${os.hostname()}`,
    };
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

function datosSandboxPrueba() {
  return {
    operaciones: [
      {
        Fecha: '10/06/2025',
        Importe: '$846000',
        'Origen de pago': 'Link de pago',
        'Código Plan': '3',
        Cuotas: '12',
        Tarjeta: '5049620061443153',
        'N° Transacción': '13604',
        'N° de Autorización': '6104990',
        'Com. Asociado': '',
        Resultado: 'Autorizado',
      },
      {
        Fecha: '21/05/2025',
        Importe: '$854400',
        'Origen de pago': 'Link de pago',
        'Código Plan': '3',
        Cuotas: '24',
        Tarjeta: '5049621201177198',
        'N° Transacción': '11573',
        'N° de Autorización': '-1507',
        'Com. Asociado': '',
        Resultado: 'Rechazado',
      },
    ],
    links: [
      {
        'Nro. de referencia': 'AYUDA ECONOMICA',
        Producto: 'SIDECREER 12 CUOTAS',
        Importe: '$183,210.00',
        Fecha: '21/12/2026',
        'Fecha de Venc': '22/12/2026',
        'SMS?': 'NO',
        'MAIL?': 'SI',
        'E-mail': 'comercial@ammer.com.ar',
        Link: 'https://pagos.sidecreer.com.ar/sandbox-link',
      },
    ],
    mensaje: `[SANDBOX] Sincronización de prueba ejecutada por ${os.hostname()}`,
  };
}

async function ejecutarJob(cfg, job) {
  log(`Tomado job ${job.id} (${job.tipo} · prueba=${Boolean(job.es_prueba)})`);
  try {
    if (job.tipo === 'PING_TEST') {
      await apiPost(cfg, `/api/sidecreer/agent/jobs/${job.id}/completar`, {
        operaciones: [],
        links: [],
        mensaje: `Pong OK desde ${os.hostname()} (v${VERSION})`,
      });
      log(`Job PING_TEST ${job.id} completado.`);
      return;
    }

    const res = job.es_prueba ? datosSandboxPrueba() : await sincronizarPortalReal(cfg, job.tipo);
    await apiPost(cfg, `/api/sidecreer/agent/jobs/${job.id}/completar`, res);
    log(`Job ${job.id} completado: ${res.mensaje}`);
  } catch (err) {
    log(`Error en job ${job.id}: ${err.message}`);
    await apiPost(cfg, `/api/sidecreer/agent/jobs/${job.id}/fallar`, {
      error_mensaje: String(err.message || 'Error desconocido en agente'),
      es_error_auth: Boolean(err.esAuth),
    }).catch((e) => log(`No se pudo reportar fallo: ${e.message}`));
  }
}

async function main() {
  const cfg = cargarConfig();
  log(`AMMER Agente Silencioso Sidecreer v${VERSION} iniciado en ${os.hostname()} -> ${cfg.api_base}`);

  while (true) {
    try {
      const poll = await apiPost(cfg, '/api/sidecreer/agent/poll', {
        hostname: os.hostname(),
        version_agente: VERSION,
        habilitar_auto_sync: cfg.auto_sync !== false,
      });
      if (poll && poll.job) {
        await ejecutarJob(cfg, poll.job);
      }
    } catch (err) {
      if (err.status === 401) {
        log('Token revocado o inválido (HTTP 401). Deteniendo agente hasta reinstalación.');
        process.exit(1);
      }
      log(`Error en ciclo poll: ${err.message}`);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

main().catch((err) => {
  log(`Error fatal: ${err.message}`);
  process.exit(1);
});
